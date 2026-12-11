ALTER TABLE photos ADD CONSTRAINT photos_owner_and_id_unique UNIQUE (owner_id, id);

ALTER TABLE "user"
  ADD COLUMN gallery_title text NOT NULL DEFAULT 'My gallery'
    CHECK (char_length(btrim(gallery_title)) BETWEEN 1 AND 60),
  ADD COLUMN upload_allowed boolean NOT NULL DEFAULT true,
  ADD COLUMN avatar_photo_id uuid,
  ADD CONSTRAINT user_owned_avatar_fk
    FOREIGN KEY (id, avatar_photo_id)
    REFERENCES photos (owner_id, id)
    ON DELETE SET NULL (avatar_photo_id);

CREATE TABLE photo_deletions (
  object_key text PRIMARY KEY,
  queued_at timestamptz NOT NULL DEFAULT now()
);
