package handlers

import (
	"errors"
	"fmt"
	"net/http"
	"strconv"

	"grapevine/internal/database"
	"grapevine/internal/responses"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
)

type ProfileHandler struct {
	profileRepo database.ProfileDomain
}

func NewProfileHandler(profileRepo database.ProfileDomain) *ProfileHandler {
	return &ProfileHandler{profileRepo: profileRepo}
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
