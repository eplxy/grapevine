package database

import (
	"context"
	"fmt"
	"grapevine/internal/models"
	"strconv"

	"github.com/jackc/pgx/v5/pgxpool"
)

type UserRepository struct {
	db *pgxpool.Pool
}

type UserDomain interface {
	CreateUser(ctx context.Context, name, passwordHash string) (string, error)
	GetUserByName(ctx context.Context, name string) (string, string, error) // returns id, password_hash, error
	GetUserNameByID(ctx context.Context, id int) (string, error)
}

type ProfileDomain interface {
	GetProfileByID(ctx context.Context, id int) (*models.Profile, error)
}

func NewUserRepository(db *pgxpool.Pool) *UserRepository {
	return &UserRepository{db: db}
}

func (r *UserRepository) CreateUser(ctx context.Context, name, passwordHash string) (string, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return "", fmt.Errorf("failed to begin user creation: %w", err)
	}
	defer tx.Rollback(ctx)

	query := `
		INSERT INTO users (name, password_hash)
		VALUES ($1, $2)
		RETURNING id`

	var id int
	if err := tx.QueryRow(ctx, query, name, passwordHash).Scan(&id); err != nil {
		return "", err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO profiles (id) VALUES ($1)`, id); err != nil {
		return "", fmt.Errorf("failed to create user profile: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return "", fmt.Errorf("failed to commit user creation: %w", err)
	}

	return strconv.Itoa(id), nil
}

func (r *UserRepository) GetUserByName(ctx context.Context, name string) (string, string, error) {
	query := `
		SELECT id, password_hash
		FROM users
		WHERE name = $1`

	var id, hash string
	err := r.db.QueryRow(ctx, query, name).Scan(&id, &hash)
	if err != nil {
		return "", "", err
	}

	return id, hash, nil
}

func (r *UserRepository) GetUserNameByID(ctx context.Context, id int) (string, error) {
	query := `
		SELECT name
		FROM users
		WHERE id = $1`

	var name string
	err := r.db.QueryRow(ctx, query, id).Scan(&name)
	if err != nil {
		return "", err
	}

	return name, nil
}

func (r *UserRepository) GetProfileByID(ctx context.Context, id int) (*models.Profile, error) {
	var profile models.Profile
	err := r.db.QueryRow(ctx, `
		SELECT u.id, u.name, p.updated_at, p.bio, p.profile_image_url, p.banner_image_url
		FROM users u
		JOIN profiles p ON p.id = u.id
		WHERE u.id = $1
	`, id).Scan(
		&profile.ID,
		&profile.Name,
		&profile.UpdatedAt,
		&profile.Bio,
		&profile.ProfileImageUrl,
		&profile.BannerImageUrl,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to get profile: %w", err)
	}
	return &profile, nil
}
