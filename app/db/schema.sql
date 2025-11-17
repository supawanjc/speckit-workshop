-- Photo Albums SQLite Schema
-- Version: 1

-- Albums table
-- Stores photo album metadata
CREATE TABLE IF NOT EXISTS albums (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  created_at TEXT NOT NULL,
  photo_count INTEGER DEFAULT 0,
  preview_photo_id TEXT,
  custom_order REAL,  -- NULL means use auto-sort by date
  is_auto_generated INTEGER DEFAULT 0,  -- 1 if created automatically by date grouping
  is_deleted INTEGER DEFAULT 0,  -- Soft delete flag
  deleted_at TEXT,  -- Timestamp of deletion
  CONSTRAINT start_end_order CHECK (start_date <= end_date)
);

-- Photos table
-- Stores individual photo metadata
CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  album_id TEXT NOT NULL,
  file_path TEXT NOT NULL UNIQUE,  -- Full path to original file
  filename TEXT NOT NULL,  -- Original filename
  date_taken TEXT,  -- EXIF or file mtime
  thumbnail_path TEXT,  -- Path to cached thumbnail
  width INTEGER,  -- Original image width
  height INTEGER,  -- Original image height
  checksum TEXT,  -- SHA-256 checksum for cache invalidation
  imported_at TEXT NOT NULL,  -- When photo was imported
  is_deleted INTEGER DEFAULT 0,  -- Soft delete flag
  deleted_at TEXT,  -- Timestamp of deletion
  FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE CASCADE
);

-- Preferences table
-- Stores application-wide settings
CREATE TABLE IF NOT EXISTS preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Indexes for optimized queries

-- Photos by album (for album detail view)
CREATE INDEX IF NOT EXISTS idx_photos_album_id ON photos(album_id);

-- Photos by date (for sorting/grouping)
CREATE INDEX IF NOT EXISTS idx_photos_date_taken ON photos(date_taken);

-- Albums by date (for auto-grouping)
CREATE INDEX IF NOT EXISTS idx_albums_start_date ON albums(start_date);

-- Albums by custom order (for reordering)
CREATE INDEX IF NOT EXISTS idx_albums_custom_order ON albums(custom_order);

-- Soft delete queries
CREATE INDEX IF NOT EXISTS idx_albums_is_deleted ON albums(is_deleted);
CREATE INDEX IF NOT EXISTS idx_photos_is_deleted ON photos(is_deleted);

-- Sample data for development
-- INSERT INTO albums (id, name, start_date, end_date, created_at, photo_count, is_auto_generated)
-- VALUES ('album-202501', 'January 2025', '2025-01-01', '2025-01-31', '2025-01-01T00:00:00Z', 0, 1);

-- INSERT INTO preferences (key, value, updated_at)
-- VALUES ('date_grouping', 'monthly', '2025-01-01T00:00:00Z');
