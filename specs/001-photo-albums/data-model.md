# Data Model: Photo Album Organization

**Branch**: `001-photo-albums` | **Date**: 2025-11-17  
**Input**: Specification, Research

## Entities

### Album

Represents a collection of photos grouped by date or user-defined organization.

**Fields**:
- `id` (string, UUID or nanoid): Unique identifier
- `name` (string): Human-readable name (e.g., "November 2025" or custom user-provided name)
- `start_date` (ISO 8601 string, YYYY-MM-01): First day of the album date range
- `end_date` (ISO 8601 string, YYYY-MM-31): Last day of the album date range
- `created_at` (ISO 8601 string): When the album was created/indexed
- `photo_count` (integer): Cached count of photos in album (for display efficiency)
- `preview_photo_id` (string or null): ID of the photo to display as album thumbnail
- `custom_order` (integer or null): User-defined sort position. NULL = auto-sort by date; integer = rank in user's custom order
- `is_auto_generated` (boolean): true if auto-created from date grouping; false if user-created/renamed

**Validation Rules**:
- `start_date` ≤ `end_date`
- `name` is non-empty, max 255 characters
- `custom_order` is unique (if not NULL) and >= 0
- `preview_photo_id` must reference a valid photo in this album (or be NULL)

**Relationships**:
- One-to-many: Album → Photos (album.id = photos.album_id)

**State Transitions**:
- Created: User imports photos or app auto-generates from date grouping → album is created, `custom_order = NULL`
- User Reorders: User drags album; `custom_order` set to new rank
- User Deletes: Album is soft-deleted (mark deleted = true) or hard-deleted (remove from DB)
- User Renames: User changes `name` (still `is_auto_generated = false`)

---

### Photo

Represents a single image file within an album.

**Fields**:
- `id` (string, UUID or nanoid): Unique identifier
- `album_id` (string, foreign key → albums.id): Album this photo belongs to
- `file_path` (string): Absolute path to the image file on disk
- `filename` (string): Extracted filename (e.g., "IMG_1234.jpg")
- `date_taken` (ISO 8601 string or null): When the photo was taken (from EXIF or file mtime)
- `thumbnail_path` (string or null): Cached thumbnail file path (e.g., `{cache}/thumbnails/{id}.jpg`)
- `width` (integer): Original image width in pixels (from metadata or first load)
- `height` (integer): Original image height in pixels
- `checksum` (string): SHA256 or fast hash (first 1MB + file size) for cache invalidation
- `imported_at` (ISO 8601 string): When the photo was indexed
- `is_deleted` (boolean, default false): Soft-delete flag for external removals

**Validation Rules**:
- `file_path` must exist and be readable
- `width` > 0 and `height` > 0
- `album_id` must reference a valid album
- `checksum` is non-empty and unique (per file_path)

**Relationships**:
- Many-to-one: Photo → Album (photos.album_id = album.id)

**State Transitions**:
- Imported: Photo file scanned during import → photo record created, thumbnail generated, checksum computed
- Accessed: User views album → thumbnail loaded from cache (or regenerated if checksum differs)
- Deleted (External): File removed from disk → detected on next sync, `is_deleted = true` or hard-deleted
- Reordered (in Album): User reorders photos within an album (future feature, not in MVP)

---

### PhotoCollection

Root container representing the app's entire photo library and global settings.

**Fields** (stored in `preferences` table or as singleton in-memory):
- `total_photo_count` (integer): Cached total photos across all albums
- `last_import_time` (ISO 8601 string): When the last import/sync occurred
- `import_folders` (JSON array of strings): List of configured folders to scan for photos
- `thumbnail_cache_dir` (string): Path to the cache directory for thumbnails
- `db_version` (integer): Schema version for migrations

**Behavior**:
- Populated from the `albums` and `photos` tables.
- Updated incrementally on import or sync.

---

## SQLite Schema

```sql
-- Albums table
CREATE TABLE albums (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,           -- YYYY-MM-01, ISO 8601
  end_date TEXT NOT NULL,             -- YYYY-MM-31, ISO 8601
  created_at TEXT NOT NULL,           -- ISO 8601
  photo_count INTEGER DEFAULT 0,      -- cached, updated on import
  preview_photo_id TEXT,              -- FK to photos(id), nullable
  custom_order INTEGER,               -- NULL or unique rank >= 0
  is_auto_generated INTEGER DEFAULT 1, -- boolean (1=true, 0=false)
  is_deleted INTEGER DEFAULT 0        -- soft-delete flag
);

-- Photos table
CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  album_id TEXT NOT NULL,
  file_path TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  date_taken TEXT,                   -- ISO 8601, nullable
  thumbnail_path TEXT,               -- nullable, cached
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  checksum TEXT NOT NULL UNIQUE,
  imported_at TEXT NOT NULL,         -- ISO 8601
  is_deleted INTEGER DEFAULT 0,      -- soft-delete flag
  FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE CASCADE
);

-- Preferences table (for global settings)
CREATE TABLE preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL                -- JSON-encoded value
);

-- Indexes for performance
CREATE INDEX idx_photos_album_id ON photos(album_id);
CREATE INDEX idx_albums_custom_order ON albums(custom_order) WHERE custom_order IS NOT NULL;
CREATE INDEX idx_albums_start_date ON albums(start_date);
CREATE INDEX idx_photos_date_taken ON photos(date_taken);
```

---

## Relationships & Constraints

**Album ← → Photos**:
- One album has zero or more photos.
- Photos cannot exist without an album; deleting an album cascades to its photos (or soft-deletes both).
- `album.preview_photo_id` is optional but must reference a photo in that album (add constraint in code).

**Album Sort Order**:
- `custom_order` is either NULL (auto-sort by date) or a unique integer (user-defined rank).
- When user drags album, update `custom_order` for affected albums; sort by `custom_order` then `start_date`.

**Cache Invalidation**:
- Photo `checksum` is compared against current file's checksum on album open.
- If mismatched, regenerate and re-cache thumbnail; update `checksum`.
- If photo file is missing, mark `is_deleted = true` (soft-delete).

---

## Data Access Patterns

**Import Photos**:
1. Scan import folders for image files.
2. Extract EXIF date (or file mtime).
3. Group by month → compute album `start_date`, `end_date`, `name`.
4. For each album: insert into `albums` table (if new) or skip (if exists).
5. For each photo: compute checksum, insert into `photos`, generate thumbnail.
6. Update album `photo_count`.

**View Albums (Main Page)**:
1. Query all albums with `is_deleted = false`.
2. Sort by `custom_order` (if not NULL), then `start_date` DESC.
3. For each album: fetch `photo_count` and `preview_photo_id` for display.
4. Render UI with date group headers.

**Open Album (Detail View)**:
1. Query photos where `album_id = ?` and `is_deleted = false`.
2. For each photo: check if thumbnail cache exists and is fresh (compare checksum).
3. Load visible tiles (lazy load via Intersection Observer).
4. As user scrolls, fetch and display thumbnails for below-viewport photos.

**Reorder Albums**:
1. User drags album A from position i to position j.
2. Fetch all albums with `custom_order IS NOT NULL`.
3. Recompute ranks: shift affected albums; set album A to new rank.
4. Bulk update `albums` table with new `custom_order` values.
5. Emit IPC event to renderer; re-render album list.

---

## Migration & Initialization

On app boot:
1. Check if DB exists; if not, create schema (run SQL above).
2. Check `preferences.db_version`; if schema is outdated, run migration scripts (future-proofing).
3. If `albums` table is empty, set up import task (first-run UX).

---

## Transactions & Consistency

**Critical Operations**:
- Import photos: wrap album creation + photo insertion in a transaction.
- Reorder albums: wrap all UPDATE queries in a single transaction.
- Delete album: wrap soft-delete of album + photos in a transaction.

Use `better-sqlite3` transaction APIs (begin/exec/commit/rollback) for atomicity.

