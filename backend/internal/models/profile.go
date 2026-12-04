package models

import "time"

type Profile struct {
	ID              int       `json:"id"`
	Name            string    `json:"name"`
	UpdatedAt       time.Time `json:"updated_at"`
	Bio             *string   `json:"bio"`
	ProfileImageUrl *string   `json:"profile_image_url"`
	BannerImageUrl  *string   `json:"banner_image_url"`
}

type ProfilePicture struct {
	ProfileImageUrl *string `json:"profile_image_url"`
}

type ProfileFieldUpdate struct {
	Set   bool
	Value *string
}

type ProfileUpdate struct {
	Bio             ProfileFieldUpdate
	ProfileImageUrl ProfileFieldUpdate
	BannerImageUrl  ProfileFieldUpdate
}
