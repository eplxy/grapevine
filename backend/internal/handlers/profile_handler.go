package handlers

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	"io"
	"mime"
	"net/http"
	"strconv"

	"grapevine/internal/database"
	"grapevine/internal/models"
	"grapevine/internal/responses"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
)

const (
	maxProfileImageSize   = 5 << 20
	maxProfileUpdateBytes = 11 << 20
)

var errProfileImageTooLarge = errors.New("profile image exceeds 5 MB")

type ProfileHandler struct {
	profileRepo database.ProfileDomain
	mediaRepo   database.MediaDomain
}

func NewProfileHandler(profileRepo database.ProfileDomain, mediaRepo database.MediaDomain) *ProfileHandler {
	return &ProfileHandler{
		profileRepo: profileRepo,
		mediaRepo:   mediaRepo,
	}
}

// GetProfileHandler returns a user's profile.
// @Summary      Get a user profile
// @Description  Return the profile associated with a user ID.
// @Tags         users
// @Produce      json
// @Param        id path int true "User ID"
// @Success      200 {object} models.Profile
// @Failure      400 {object} responses.ErrorResponse
// @Failure      404 {object} responses.ErrorResponse
// @Failure      500 {object} responses.ErrorResponse
// @Router       /users/{id} [get]
func (h *ProfileHandler) GetProfileHandler(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id < 1 {
		responses.WriteBadRequest(c, "invalid_user_id", "User ID must be a positive integer")
		return
	}

	profile, err := h.profileRepo.GetProfileByID(c.Request.Context(), id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			responses.WriteError(c, http.StatusNotFound, "not_found", "Profile does not exist")
			return
		}
		fmt.Print(err)
		responses.WriteInternalError(c, "profile_fetch_failed", "Failed to load profile")
		return
	}

	c.JSON(http.StatusOK, profile)
}

// GetProfilePictureHandler returns a user's profile picture URL.
// @Summary      Get a user profile picture
// @Description  Return the profile picture URL associated with a user ID.
// @Tags         users
// @Produce      json
// @Param        id path int true "User ID"
// @Success      200 {object} models.ProfilePicture
// @Failure      400 {object} responses.ErrorResponse
// @Failure      404 {object} responses.ErrorResponse
// @Failure      500 {object} responses.ErrorResponse
// @Router       /users/{id}/profile-picture [get]
func (h *ProfileHandler) GetProfilePictureHandler(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id < 1 {
		responses.WriteBadRequest(c, "invalid_user_id", "User ID must be a positive integer")
		return
	}

	profile, err := h.profileRepo.GetProfileByID(c.Request.Context(), id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			responses.WriteError(c, http.StatusNotFound, "not_found", "Profile does not exist")
			return
		}
		fmt.Printf("profile picture fetch failed: %v\n", err)
		responses.WriteInternalError(c, "profile_picture_fetch_failed", "Failed to load profile picture")
		return
	}

	c.JSON(http.StatusOK, models.ProfilePicture{ProfileImageUrl: profile.ProfileImageUrl})
}

type profileChangesPart struct {
	Bio             json.RawMessage `json:"bio"`
	ProfileImageURL json.RawMessage `json:"profile_image_url"`
	BannerImageURL  json.RawMessage `json:"banner_image_url"`
}

// PatchMyProfileHandler updates the authenticated user's profile.
// @Summary      Update the current user's profile
// @Description  Applies nullable profile changes and optional cropped JPEG uploads in one request. In the changes JSON part, omitted fields are unchanged and null clears a field.
// @Tags         users
// @Accept       multipart/form-data
// @Produce      json
// @Security     BearerAuth
// @Param        changes formData string true "JSON profile changes; null clears bio or an image URL"
// @Param        profile_image formData file false "Cropped profile picture (JPEG, max 5 MB)"
// @Param        banner_image formData file false "Cropped banner (JPEG, max 5 MB)"
// @Success      200 {object} models.Profile
// @Failure      400 {object} responses.ErrorResponse
// @Failure      401 {object} responses.ErrorResponse
// @Failure      404 {object} responses.ErrorResponse
// @Failure      413 {object} responses.ErrorResponse
// @Failure      500 {object} responses.ErrorResponse
// @Router       /users/me [patch]
func (h *ProfileHandler) PatchMyProfileHandler(c *gin.Context) {
	userID, err := GetUserIDAsInt(c)
	if err != nil || userID < 1 {
		responses.WriteUnauthorized(c, "unauthorized", "Authentication is required")
		return
	}

	mediaType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || mediaType != "multipart/form-data" {
		responses.WriteBadRequest(c, "invalid_content_type", "Request must use multipart/form-data")
		return
	}

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxProfileUpdateBytes)
	if err := c.Request.ParseMultipartForm(1 << 20); err != nil {
		if c.Request.MultipartForm != nil {
			_ = c.Request.MultipartForm.RemoveAll()
		}
		var maxBytesError *http.MaxBytesError
		if errors.As(err, &maxBytesError) {
			responses.WriteError(c, http.StatusRequestEntityTooLarge, "request_too_large", "Profile update request exceeds the maximum size")
			return
		}
		responses.WriteBadRequest(c, "invalid_multipart_request", "Could not read profile update request")
		return
	}
	if c.Request.MultipartForm != nil {
		defer c.Request.MultipartForm.RemoveAll()
	}

	changesValues := c.Request.MultipartForm.Value["changes"]
	if len(changesValues) != 1 {
		responses.WriteBadRequest(c, "invalid_profile_changes", "Exactly one JSON changes part is required")
		return
	}
	for key := range c.Request.MultipartForm.Value {
		if key != "changes" {
			responses.WriteBadRequest(c, "invalid_profile_changes", "Unexpected form field")
			return
		}
	}
	for key := range c.Request.MultipartForm.File {
		if key != "profile_image" && key != "banner_image" {
			responses.WriteBadRequest(c, "invalid_profile_changes", "Unexpected file field")
			return
		}
	}

	changes, err := decodeProfileChanges(changesValues[0])
	if err != nil {
		responses.WriteBadRequest(c, "invalid_profile_changes", err.Error())
		return
	}

	bioUpdate, err := parseNullableProfileField(changes.Bio)
	if err != nil {
		responses.WriteBadRequest(c, "invalid_bio", "Bio must be a string or null")
		return
	}
	profileURLUpdate, err := parseNullableProfileField(changes.ProfileImageURL)
	if err != nil || (profileURLUpdate.Set && profileURLUpdate.Value != nil) {
		responses.WriteBadRequest(c, "invalid_profile_image", "profile_image_url may only be null; upload a cropped image to replace it")
		return
	}
	bannerURLUpdate, err := parseNullableProfileField(changes.BannerImageURL)
	if err != nil || (bannerURLUpdate.Set && bannerURLUpdate.Value != nil) {
		responses.WriteBadRequest(c, "invalid_banner_image", "banner_image_url may only be null; upload a cropped image to replace it")
		return
	}

	profileImage, hasProfileImage, err := readCroppedProfileImage(c, "profile_image")
	if err != nil {
		writeProfileImageError(c, err)
		return
	}
	bannerImage, hasBannerImage, err := readCroppedProfileImage(c, "banner_image")
	if err != nil {
		writeProfileImageError(c, err)
		return
	}
	if (hasProfileImage && profileURLUpdate.Set) || (hasBannerImage && bannerURLUpdate.Set) {
		responses.WriteBadRequest(c, "conflicting_profile_image_change", "An image cannot be cleared and replaced in the same request")
		return
	}
	if !bioUpdate.Set && !profileURLUpdate.Set && !bannerURLUpdate.Set && !hasProfileImage && !hasBannerImage {
		responses.WriteBadRequest(c, "empty_profile_update", "At least one profile change is required")
		return
	}

	update := models.ProfileUpdate{
		Bio:             bioUpdate,
		ProfileImageUrl: profileURLUpdate,
		BannerImageUrl:  bannerURLUpdate,
	}
	if hasProfileImage {
		publicURL, err := h.mediaRepo.UploadProfileImage(c.Request.Context(), userID, database.ProfilePicture, profileImage)
		if err != nil {
			fmt.Printf("profile image upload failed: %v\n", err)
			responses.WriteInternalError(c, "profile_image_upload_failed", "Failed to upload profile image")
			return
		}
		update.ProfileImageUrl = models.ProfileFieldUpdate{Set: true, Value: &publicURL}
	}
	if hasBannerImage {
		publicURL, err := h.mediaRepo.UploadProfileImage(c.Request.Context(), userID, database.ProfileBanner, bannerImage)
		if err != nil {
			fmt.Printf("banner image upload failed: %v\n", err)
			responses.WriteInternalError(c, "banner_image_upload_failed", "Failed to upload banner image")
			return
		}
		update.BannerImageUrl = models.ProfileFieldUpdate{Set: true, Value: &publicURL}
	}

	profile, err := h.profileRepo.UpdateProfile(c.Request.Context(), userID, update)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			responses.WriteError(c, http.StatusNotFound, "not_found", "Profile does not exist")
			return
		}
		fmt.Printf("profile update failed: %v\n", err)
		responses.WriteInternalError(c, "profile_update_failed", "Failed to update profile")
		return
	}

	c.JSON(http.StatusOK, profile)
}

func decodeProfileChanges(value string) (profileChangesPart, error) {
	var changes profileChangesPart
	decoder := json.NewDecoder(bytes.NewBufferString(value))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&changes); err != nil {
		return changes, errors.New("changes must be a JSON object")
	}
	if err := decoder.Decode(new(any)); !errors.Is(err, io.EOF) {
		return changes, errors.New("changes must contain exactly one JSON object")
	}
	if len(bytes.TrimSpace([]byte(value))) == 0 || bytes.TrimSpace([]byte(value))[0] != '{' {
		return changes, errors.New("changes must be a JSON object")
	}
	return changes, nil
}

func parseNullableProfileField(value json.RawMessage) (models.ProfileFieldUpdate, error) {
	if value == nil {
		return models.ProfileFieldUpdate{}, nil
	}
	value = bytes.TrimSpace(value)
	if bytes.Equal(value, []byte("null")) {
		return models.ProfileFieldUpdate{Set: true}, nil
	}

	var parsed string
	if err := json.Unmarshal(value, &parsed); err != nil {
		return models.ProfileFieldUpdate{}, err
	}
	return models.ProfileFieldUpdate{Set: true, Value: &parsed}, nil
}

func readCroppedProfileImage(c *gin.Context, field string) ([]byte, bool, error) {
	files := c.Request.MultipartForm.File[field]
	if len(files) == 0 {
		return nil, false, nil
	}
	if len(files) != 1 {
		return nil, false, fmt.Errorf("%s must contain exactly one image", field)
	}
	header := files[0]
	if header.Size > maxProfileImageSize {
		return nil, false, errProfileImageTooLarge
	}

	file, err := header.Open()
	if err != nil {
		return nil, false, fmt.Errorf("could not read %s", field)
	}
	defer file.Close()

	imageBytes, err := io.ReadAll(io.LimitReader(file, maxProfileImageSize+1))
	if err != nil {
		return nil, false, fmt.Errorf("could not read %s", field)
	}
	if len(imageBytes) > maxProfileImageSize {
		return nil, false, errProfileImageTooLarge
	}

	config, format, err := image.DecodeConfig(bytes.NewReader(imageBytes))
	if err != nil || format != "jpeg" || config.Width < 1 || config.Height < 1 || config.Width > 4096 || config.Height > 4096 || int64(config.Width)*int64(config.Height) > 16_000_000 {
		return nil, false, fmt.Errorf("%s must be a valid cropped JPEG image", field)
	}
	if _, err := jpeg.Decode(bytes.NewReader(imageBytes)); err != nil {
		return nil, false, fmt.Errorf("%s must be a valid cropped JPEG image", field)
	}
	return imageBytes, true, nil
}

func writeProfileImageError(c *gin.Context, err error) {
	if errors.Is(err, errProfileImageTooLarge) {
		responses.WriteError(c, http.StatusRequestEntityTooLarge, "profile_image_too_large", "Each cropped image must be no larger than 5 MB")
		return
	}
	responses.WriteBadRequest(c, "invalid_profile_image", err.Error())
}
