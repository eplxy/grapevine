package database

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

const profileSchema = `
CREATE TABLE IF NOT EXISTS profiles (
	id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	bio TEXT NOT NULL DEFAULT '',
	profile_image_url TEXT NOT NULL DEFAULT '',
	banner_image_url TEXT NOT NULL DEFAULT ''
);
UPDATE profiles SET updated_at = NOW() WHERE updated_at IS NULL;
UPDATE profiles SET bio = '' WHERE bio IS NULL;
UPDATE profiles SET profile_image_url = '' WHERE profile_image_url IS NULL;
UPDATE profiles SET banner_image_url = '' WHERE banner_image_url IS NULL;
ALTER TABLE profiles ALTER COLUMN updated_at SET DEFAULT NOW();
ALTER TABLE profiles ALTER COLUMN updated_at SET NOT NULL;
ALTER TABLE profiles ALTER COLUMN bio SET DEFAULT '';
ALTER TABLE profiles ALTER COLUMN bio SET NOT NULL;
ALTER TABLE profiles ALTER COLUMN profile_image_url SET DEFAULT '';
ALTER TABLE profiles ALTER COLUMN profile_image_url SET NOT NULL;
ALTER TABLE profiles ALTER COLUMN banner_image_url SET DEFAULT '';
ALTER TABLE profiles ALTER COLUMN banner_image_url SET NOT NULL;
INSERT INTO profiles (id)
SELECT id FROM users
ON CONFLICT (id) DO NOTHING;
`

func EnsureProfileSchema(ctx context.Context, db *pgxpool.Pool) error {
	if _, err := db.Exec(ctx, profileSchema); err != nil {
		return fmt.Errorf("failed to initialize profile schema: %w", err)
	}
	return nil
}
