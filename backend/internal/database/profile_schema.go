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
	bio TEXT,
	profile_image_url TEXT,
	banner_image_url TEXT
);
UPDATE profiles SET updated_at = NOW() WHERE updated_at IS NULL;
ALTER TABLE profiles ALTER COLUMN updated_at SET DEFAULT NOW();
ALTER TABLE profiles ALTER COLUMN updated_at SET NOT NULL;
ALTER TABLE profiles ALTER COLUMN bio DROP DEFAULT;
ALTER TABLE profiles ALTER COLUMN bio DROP NOT NULL;
ALTER TABLE profiles ALTER COLUMN profile_image_url DROP DEFAULT;
ALTER TABLE profiles ALTER COLUMN profile_image_url DROP NOT NULL;
ALTER TABLE profiles ALTER COLUMN banner_image_url DROP DEFAULT;
ALTER TABLE profiles ALTER COLUMN banner_image_url DROP NOT NULL;
UPDATE profiles SET bio = NULL WHERE BTRIM(bio) = '';
UPDATE profiles SET profile_image_url = NULL WHERE BTRIM(profile_image_url) = '';
UPDATE profiles SET banner_image_url = NULL WHERE BTRIM(banner_image_url) = '';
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
