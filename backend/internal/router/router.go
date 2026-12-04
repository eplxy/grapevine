package router

import (
	"grapevine/internal/constants"
	"grapevine/internal/handlers"
	"grapevine/internal/middleware"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"
)

func SetupRouter(
	env constants.Environment,
	authHandler *handlers.AuthHandler,
	postHandler *handlers.PostHandler,
	mediaHandler *handlers.MediaHandler,
	locationHandler *handlers.LocationHandler,
	profileHandler *handlers.ProfileHandler) *gin.Engine {

	router := gin.Default()
	router.SetTrustedProxies(nil)
	router.Use(cors.New(getCorsConfig(env)))

	autocompleteLimiter := middleware.NewIPRateLimiter(3, 5)

	authGroup := router.Group("/auth")

	authGroup.POST("/login", authHandler.LoginHandler)
	authGroup.POST("/register", authHandler.RegisterHandler)
	authGroup.POST("/refresh", authHandler.RefreshHandler)
	authGroup.POST("/logout", middleware.AuthMiddleware(), authHandler.LogoutHandler)
	authGroup.GET("/me", middleware.AuthMiddleware(), authHandler.MeHandler)

	postGroup := router.Group("/posts")

	postGroup.GET("", middleware.OptionalAuthMiddleware(), postHandler.GetHomeFeedHandler)
	postGroup.POST("/note", middleware.AuthMiddleware(), postHandler.CreateNoteHandler)
	postGroup.POST("/review", middleware.AuthMiddleware(), postHandler.CreateReviewHandler)
	postGroup.GET("/:id", middleware.OptionalAuthMiddleware(), postHandler.GetPostByIDHandler)
	postGroup.GET("/:id/comments", postHandler.GetCommentsHandler)
	postGroup.DELETE("/:id", middleware.AuthMiddleware(), postHandler.DeletePostHandler)
	postGroup.POST("/:id/comments", middleware.AuthMiddleware(), postHandler.CreateCommentHandler)
	postGroup.POST("/:id/like", middleware.AuthMiddleware(), postHandler.LikePostHandler)
	postGroup.POST("/:id/unlike", middleware.AuthMiddleware(), postHandler.UnlikePostHandler)
	postGroup.DELETE("/:id/comments/:comment_id", middleware.AuthMiddleware(), postHandler.DeleteCommentHandler)

	mediaGroup := router.Group("/media")

	mediaGroup.GET("/upload-url", middleware.AuthMiddleware(), mediaHandler.GetUploadURLHandler)

	locationGroup := router.Group("/location")

	locationGroup.POST("/autocomplete", middleware.RateLimitMiddleware(autocompleteLimiter), locationHandler.LocationAutocompleteHandler)
	locationGroup.POST("/details", middleware.RateLimitMiddleware(autocompleteLimiter), locationHandler.LocationDetailsHandler)

	userGroup := router.Group("/users")
	userGroup.PATCH("/me", middleware.AuthMiddleware(), profileHandler.PatchMyProfileHandler)
	userGroup.GET("/:id/posts", middleware.OptionalAuthMiddleware(), postHandler.GetUserPostsHandler)
	userGroup.GET("/:id/profile-picture", profileHandler.GetProfilePictureHandler)
	userGroup.GET("/:id", profileHandler.GetProfileHandler)

	router.GET("/swagger/*any", ginSwagger.WrapHandler(swaggerFiles.Handler))

	router.GET("/ping", pingHandler)
	return router
}

func getCorsConfig(env constants.Environment) cors.Config {
	corsConfig := cors.DefaultConfig()

	if env == constants.Production {
		corsConfig.AllowOrigins = []string{"https://grapevine-xi.vercel.app", "https://www.grapevine.food"}
	} else {
		corsConfig.AllowOrigins = []string{"http://localhost:5173"}
	}

	corsConfig.AllowHeaders = []string{
		"Origin",
		"Content-Length",
		"Content-Type",
		"Authorization",
	}
	corsConfig.AllowCredentials = true
	return corsConfig
}

// pingHandler handles ping requests
// @Summary      Ping endpoint
// @Description  Returns pong message
// @Tags         health
// @Accept       json
// @Produce      json
// @Success      200  {object}  PingResponse
// @Router       /ping [get]
func pingHandler(c *gin.Context) {
	c.JSON(200, PingResponse{
		Message: "pong",
	})
}

// PingResponse represents the ping response
type PingResponse struct {
	Message string `json:"message" example:"pong"`
}
