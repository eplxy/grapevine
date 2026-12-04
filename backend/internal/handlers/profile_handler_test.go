package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"grapevine/internal/database"
	"grapevine/internal/models"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
)

type profileRepoStub struct {
	profile      *models.Profile
	err          error
	update       *models.ProfileUpdate
	updateResult *models.Profile
	updateErr    error
}

func (r *profileRepoStub) GetProfileByID(context.Context, int) (*models.Profile, error) {
	return r.profile, r.err
}

func (r *profileRepoStub) UpdateProfile(_ context.Context, _ int, update models.ProfileUpdate) (*models.Profile, error) {
	*r.update = update
	return r.updateResult, r.updateErr
}

type profileImageUpload struct {
	userID int
	kind   database.ProfileImageKind
	image  []byte
}

type profileMediaStub struct {
	url         string
	err         error
	uploadCalls *[]profileImageUpload
}

func (r *profileMediaStub) GenerateUploadURL(string, string) (string, string, error) {
	return "", "", nil
}

func (r *profileMediaStub) MoveMediaFromTmpToPosts(context.Context, string) error {
	return nil
}

func (r *profileMediaStub) DeleteMedia(context.Context, string) error {
	return nil
}

func (r *profileMediaStub) UploadProfileImage(_ context.Context, userID int, kind database.ProfileImageKind, image []byte) (string, error) {
	*r.uploadCalls = append(*r.uploadCalls, profileImageUpload{
		userID: userID,
		kind:   kind,
		image:  image,
	})
	return r.url, r.err
}

func TestGetProfileHandler(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.GET("/users/:id", NewProfileHandler(&profileRepoStub{
		profile: &models.Profile{
			ID:        12,
			Name:      "grape",
			UpdatedAt: time.Date(2026, 12, 3, 0, 0, 0, 0, time.UTC),
		},
	}, nil).GetProfileHandler)

	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/users/12", nil))

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, recorder.Code)
	}

	var profile map[string]interface{}
	if err := json.Unmarshal(recorder.Body.Bytes(), &profile); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}
	if profile["id"] != float64(12) || profile["name"] != "grape" || profile["bio"] != nil {
		t.Fatalf("unexpected profile response: %#v", profile)
	}
}

func TestGetProfileHandlerRejectsInvalidID(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.GET("/users/:id", NewProfileHandler(&profileRepoStub{}, nil).GetProfileHandler)

	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/users/0", nil))

	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected status %d, got %d", http.StatusBadRequest, recorder.Code)
	}
}

func TestGetProfileHandlerReturnsNotFound(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.GET("/users/:id", NewProfileHandler(&profileRepoStub{err: pgx.ErrNoRows}, nil).GetProfileHandler)

	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/users/12", nil))

	if recorder.Code != http.StatusNotFound {
		t.Fatalf("expected status %d, got %d", http.StatusNotFound, recorder.Code)
	}
}

func TestGetProfileHandlerReturnsInternalError(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.GET("/users/:id", NewProfileHandler(&profileRepoStub{err: errors.New("db down")}, nil).GetProfileHandler)

	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/users/12", nil))

	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("expected status %d, got %d", http.StatusInternalServerError, recorder.Code)
	}
}

func TestGetProfilePictureHandlerReturnsPictureURL(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	pictureURL := "https://storage.example/profile/12.jpg"
	router.GET("/users/:id/profile-picture", NewProfileHandler(&profileRepoStub{
		profile: &models.Profile{
			ID:              12,
			ProfileImageUrl: &pictureURL,
		},
	}, nil).GetProfilePictureHandler)

	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/users/12/profile-picture", nil))

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d: %s", http.StatusOK, recorder.Code, recorder.Body.String())
	}
	var picture models.ProfilePicture
	if err := json.Unmarshal(recorder.Body.Bytes(), &picture); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}
	if picture.ProfileImageUrl == nil || *picture.ProfileImageUrl != pictureURL {
		t.Fatalf("unexpected profile picture response: %#v", picture)
	}
}

func TestGetProfilePictureHandlerReturnsNullWhenUnset(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.GET("/users/:id/profile-picture", NewProfileHandler(&profileRepoStub{
		profile: &models.Profile{ID: 12},
	}, nil).GetProfilePictureHandler)

	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/users/12/profile-picture", nil))

	var response map[string]interface{}
	if err := json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}
	imageURL, found := response["profile_image_url"]
	if recorder.Code != http.StatusOK || !found || imageURL != nil {
		t.Fatalf("expected a null profile image response, got %d: %s", recorder.Code, recorder.Body.String())
	}
}

func TestPatchMyProfileHandlerUpdatesCroppedImagesAndBio(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var update models.ProfileUpdate
	var uploads []profileImageUpload
	repo := &profileRepoStub{
		update: &update,
		updateResult: &models.Profile{
			ID:   12,
			Name: "grape",
		},
	}
	media := &profileMediaStub{
		url:         "https://storage.example/profile/12.jpg",
		uploadCalls: &uploads,
	}
	router := newAuthenticatedProfileRouter(NewProfileHandler(repo, media))

	body, contentType := buildProfileMultipart(t, `{"bio":"Updated bio"}`, map[string][]byte{
		"profile_image": validJPEG(t),
		"banner_image":  validJPEG(t),
	})
	request := httptest.NewRequest(http.MethodPatch, "/users/me", body)
	request.Header.Set("Content-Type", contentType)
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d: %s", http.StatusOK, recorder.Code, recorder.Body.String())
	}
	if !update.Bio.Set || update.Bio.Value == nil || *update.Bio.Value != "Updated bio" {
		t.Fatalf("unexpected bio patch: %#v", update.Bio)
	}
	if !update.ProfileImageUrl.Set || update.ProfileImageUrl.Value == nil || *update.ProfileImageUrl.Value != media.url {
		t.Fatalf("unexpected profile image patch: %#v", update.ProfileImageUrl)
	}
	if !update.BannerImageUrl.Set || update.BannerImageUrl.Value == nil || *update.BannerImageUrl.Value != media.url {
		t.Fatalf("unexpected banner image patch: %#v", update.BannerImageUrl)
	}
	if len(uploads) != 2 || uploads[0].userID != 12 || uploads[0].kind != database.ProfilePicture || uploads[1].kind != database.ProfileBanner {
		t.Fatalf("unexpected image uploads: %#v", uploads)
	}
}

func TestPatchMyProfileHandlerNullClearsEveryField(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var update models.ProfileUpdate
	repo := &profileRepoStub{
		update:       &update,
		updateResult: &models.Profile{ID: 12, Name: "grape"},
	}
	router := newAuthenticatedProfileRouter(NewProfileHandler(repo, &profileMediaStub{}))

	body, contentType := buildProfileMultipart(t, `{"bio":null,"profile_image_url":null,"banner_image_url":null}`, nil)
	request := httptest.NewRequest(http.MethodPatch, "/users/me", body)
	request.Header.Set("Content-Type", contentType)
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d: %s", http.StatusOK, recorder.Code, recorder.Body.String())
	}
	if !update.Bio.Set || update.Bio.Value != nil {
		t.Fatalf("expected bio to be cleared, got %#v", update.Bio)
	}
	if !update.ProfileImageUrl.Set || update.ProfileImageUrl.Value != nil {
		t.Fatalf("expected profile image to be cleared, got %#v", update.ProfileImageUrl)
	}
	if !update.BannerImageUrl.Set || update.BannerImageUrl.Value != nil {
		t.Fatalf("expected banner image to be cleared, got %#v", update.BannerImageUrl)
	}
}

func TestPatchMyProfileHandlerLeavesOmittedFieldsUnchanged(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var update models.ProfileUpdate
	repo := &profileRepoStub{
		update:       &update,
		updateResult: &models.Profile{ID: 12, Name: "grape"},
	}
	router := newAuthenticatedProfileRouter(NewProfileHandler(repo, &profileMediaStub{}))

	body, contentType := buildProfileMultipart(t, `{"bio":"Updated bio"}`, nil)
	request := httptest.NewRequest(http.MethodPatch, "/users/me", body)
	request.Header.Set("Content-Type", contentType)
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d: %s", http.StatusOK, recorder.Code, recorder.Body.String())
	}
	if !update.Bio.Set || update.Bio.Value == nil || *update.Bio.Value != "Updated bio" {
		t.Fatalf("unexpected bio patch: %#v", update.Bio)
	}
	if update.ProfileImageUrl.Set || update.BannerImageUrl.Set {
		t.Fatalf("omitted image fields should remain unchanged: profile=%#v banner=%#v", update.ProfileImageUrl, update.BannerImageUrl)
	}
}

func TestPatchMyProfileHandlerRejectsImageAndClearConflict(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var update models.ProfileUpdate
	repo := &profileRepoStub{update: &update}
	router := newAuthenticatedProfileRouter(NewProfileHandler(repo, &profileMediaStub{}))

	body, contentType := buildProfileMultipart(t, `{"profile_image_url":null}`, map[string][]byte{
		"profile_image": validJPEG(t),
	})
	request := httptest.NewRequest(http.MethodPatch, "/users/me", body)
	request.Header.Set("Content-Type", contentType)
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected status %d, got %d", http.StatusBadRequest, recorder.Code)
	}
}

func TestPatchMyProfileHandlerRejectsOversizedImages(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var update models.ProfileUpdate
	repo := &profileRepoStub{update: &update}
	router := newAuthenticatedProfileRouter(NewProfileHandler(repo, &profileMediaStub{}))

	body, contentType := buildProfileMultipart(t, `{}`, map[string][]byte{
		"profile_image": bytes.Repeat([]byte{0}, maxProfileImageSize+1),
	})
	request := httptest.NewRequest(http.MethodPatch, "/users/me", body)
	request.Header.Set("Content-Type", contentType)
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected status %d, got %d", http.StatusRequestEntityTooLarge, recorder.Code)
	}
}

func TestPatchMyProfileHandlerRejectsInvalidJPEG(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var update models.ProfileUpdate
	repo := &profileRepoStub{update: &update}
	router := newAuthenticatedProfileRouter(NewProfileHandler(repo, &profileMediaStub{}))

	body, contentType := buildProfileMultipart(t, `{}`, map[string][]byte{
		"profile_image": []byte("not an image"),
	})
	request := httptest.NewRequest(http.MethodPatch, "/users/me", body)
	request.Header.Set("Content-Type", contentType)
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected status %d, got %d", http.StatusBadRequest, recorder.Code)
	}
}

func TestPatchMyProfileHandlerDoesNotUpdateWhenImageUploadFails(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var update models.ProfileUpdate
	var uploads []profileImageUpload
	repo := &profileRepoStub{update: &update}
	media := &profileMediaStub{
		err:         errors.New("storage unavailable"),
		uploadCalls: &uploads,
	}
	router := newAuthenticatedProfileRouter(NewProfileHandler(repo, media))

	body, contentType := buildProfileMultipart(t, `{"bio":"Updated bio"}`, map[string][]byte{
		"profile_image": validJPEG(t),
	})
	request := httptest.NewRequest(http.MethodPatch, "/users/me", body)
	request.Header.Set("Content-Type", contentType)
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("expected status %d, got %d", http.StatusInternalServerError, recorder.Code)
	}
	if update.Bio.Set || len(uploads) != 1 {
		t.Fatalf("profile update should not run after upload failure: update=%#v uploads=%#v", update, uploads)
	}
}

func TestPatchMyProfileHandlerRequiresAuthentication(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.PATCH("/users/me", NewProfileHandler(&profileRepoStub{}, &profileMediaStub{}).PatchMyProfileHandler)

	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodPatch, "/users/me", nil))

	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("expected status %d, got %d", http.StatusUnauthorized, recorder.Code)
	}
}

func newAuthenticatedProfileRouter(handler *ProfileHandler) *gin.Engine {
	router := gin.New()
	router.PATCH("/users/me", func(c *gin.Context) {
		c.Set("userID", "12")
		c.Next()
	}, handler.PatchMyProfileHandler)
	return router
}

func buildProfileMultipart(t *testing.T, changes string, files map[string][]byte) (*bytes.Buffer, string) {
	t.Helper()
	body := &bytes.Buffer{}
	writer := multipart.NewWriter(body)
	if err := writer.WriteField("changes", changes); err != nil {
		t.Fatalf("failed to write changes part: %v", err)
	}
	for name, contents := range files {
		part, err := writer.CreateFormFile(name, name+".jpg")
		if err != nil {
			t.Fatalf("failed to create %s part: %v", name, err)
		}
		if _, err := part.Write(contents); err != nil {
			t.Fatalf("failed to write %s part: %v", name, err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("failed to close multipart body: %v", err)
	}
	return body, writer.FormDataContentType()
}

func validJPEG(t *testing.T) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, 2, 2))
	img.Set(0, 0, color.RGBA{R: 255, A: 255})
	var output bytes.Buffer
	if err := jpeg.Encode(&output, img, nil); err != nil {
		t.Fatalf("failed to encode test image: %v", err)
	}
	return output.Bytes()
}
