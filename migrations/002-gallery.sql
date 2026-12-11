CREATE TABLE photos (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  object_key text NOT NULL UNIQUE,
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0),
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX photos_gallery_idx ON photos (owner_id, created_at DESC, id DESC);

CREATE TABLE sign_in_limits (
  bucket text NOT NULL,
  window_id bigint NOT NULL,
  attempts integer NOT NULL,
  PRIMARY KEY (bucket, window_id)
);
CREATE INDEX sign_in_limits_window_idx ON sign_in_limits (window_id);
