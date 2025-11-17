# IPC Contracts: Photo Album Organization

**Branch**: `001-photo-albums` | **Date**: 2025-11-17  
**Purpose**: Define the communication protocol between Electron main process and Vite renderer (vanilla JS).

---

## Overview

The renderer communicates with the main process via Electron IPC (Inter-Process Communication). The main process handles:
- Filesystem scanning and photo import
- SQLite database access
- Thumbnail generation
- File operations

The renderer (UI) sends requests to the main process and receives responses via callbacks or Promise-based APIs.

---

## IPC Channel Format

Each IPC channel follows this pattern:

```javascript
// Renderer (sender)
const result = await ipcRenderer.invoke('channel-name', payload);

// Main (listener)
ipcMain.handle('channel-name', async (event, payload) => {
  // Process, validate, perform action
  return result;
});
```

Errors are propagated as Promise rejections with structured error objects:
```javascript
{
  code: 'ERROR_CODE',
  message: 'Human-readable message',
  details: { /* optional debugging info */ }
}
```

---

## Channels

### 1. `import-photos`

**Purpose**: Scan import folders and index photos into SQLite, creating albums by date.

**Request**:
```javascript
{
  folders: ['/path/to/photos', '/path/to/gallery'],  // array of folder paths to scan
  recursive: true,                                    // scan subdirectories
  extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp']  // file extensions to include
}
```

**Response**:
```javascript
{
  success: true,
  imported_count: 42,           // total photos imported
  album_count: 3,               // total albums created/updated
  errors: [
    {
      file: '/path/to/photo.jpg',
      reason: 'Invalid EXIF data'
    }
  ],
  import_time_ms: 1234
}
```

**Errors**:
- `FOLDER_NOT_FOUND`: Provided folder path does not exist
- `IMPORT_IN_PROGRESS`: Another import is running; queue the request
- `INVALID_EXTENSION`: File extension not in allowed list
- `PERMISSION_DENIED`: No read access to folder

**Implementation Notes**:
- Main process reads files, extracts EXIF (via piexifjs), generates thumbnails (sharp).
- Groups photos by month (YYYY-MM).
- Avoids duplicate imports (check file checksum against existing photos).
- Returns progress updates via ipcRenderer.send('import-progress', { current, total }).

---

### 2. `get-albums`

**Purpose**: Retrieve all albums for the main page.

**Request**:
```javascript
{
  include_photo_count: true  // if true, include photo_count in response
}
```

**Response**:
```javascript
{
  albums: [
    {
      id: 'album-uuid-1',
      name: 'November 2025',
      start_date: '2025-11-01',
      end_date: '2025-11-30',
      photo_count: 15,
      preview_photo_id: 'photo-uuid-1',
      custom_order: 0              // null if in auto-sort
    },
    // ... more albums
  ],
  total_count: 3
}
```

**Errors**:
- `DB_ERROR`: Database query failed

**Implementation Notes**:
- Query all albums where `is_deleted = false`.
- Sort by `custom_order` (if not NULL), else `start_date DESC`.
- Include preview thumbnail URL in response (computed client-side from preview_photo_id).

---

### 3. `get-album-photos`

**Purpose**: Retrieve all photos in a specific album (for detail view).

**Request**:
```javascript
{
  album_id: 'album-uuid-1',
  limit: 50,          // pagination limit (optional, default 100)
  offset: 0           // pagination offset (optional)
}
```

**Response**:
```javascript
{
  album: {
    id: 'album-uuid-1',
    name: 'November 2025',
    photo_count: 15
  },
  photos: [
    {
      id: 'photo-uuid-1',
      filename: 'IMG_1234.jpg',
      width: 4000,
      height: 3000,
      thumbnail_url: 'app://cache/photo-uuid-1.jpg',  // app: protocol for cache
      date_taken: '2025-11-15T10:30:00Z'
    },
    // ... more photos
  ],
  total_count: 15,
  has_more: false
}
```

**Errors**:
- `ALBUM_NOT_FOUND`: Album ID does not exist
- `DB_ERROR`: Database query failed

**Implementation Notes**:
- Query photos where `album_id = ?` and `is_deleted = false`.
- Return `thumbnail_url` as a file:// URL or app:// custom protocol (configure in Electron).
- Use pagination to avoid loading all photos at once for large albums.

---

### 4. `reorder-albums`

**Purpose**: Persist custom album order after user drag-and-drops.

**Request**:
```javascript
{
  album_order: [
    { id: 'album-uuid-1', rank: 0 },
    { id: 'album-uuid-2', rank: 1 },
    { id: 'album-uuid-3', rank: 2 }
  ]
}
```

**Response**:
```javascript
{
  success: true,
  updated_count: 3
}
```

**Errors**:
- `INVALID_ALBUM_ID`: One or more album IDs do not exist
- `INVALID_RANK`: Ranks are not sequential or not unique
- `DB_ERROR`: Database update failed

**Implementation Notes**:
- Validate that all album IDs exist and ranks are unique integers (0 to N-1).
- Update `albums` table: set `custom_order = rank` for each album.
- Wrap in a transaction to ensure atomicity.
- Emit 'albums-reordered' event to renderer so it re-renders immediately.

---

### 5. `get-thumbnail`

**Purpose**: Fetch or generate a cached thumbnail for a photo.

**Request**:
```javascript
{
  photo_id: 'photo-uuid-1',
  size: 150  // optional, thumbnail size in pixels (default 150)
}
```

**Response**:
```javascript
{
  url: 'app://cache/photo-uuid-1.jpg',  // file URL or base64 data URI (optional)
  width: 150,
  height: 112  // aspect ratio preserved
}
```

**Errors**:
- `PHOTO_NOT_FOUND`: Photo ID does not exist
- `THUMBNAIL_GENERATION_FAILED`: Could not generate thumbnail (file missing, unsupported format)
- `CACHE_ERROR`: Could not write to cache directory

**Implementation Notes**:
- Check if thumbnail exists and is fresh (compare file checksum).
- If missing or stale, regenerate using `sharp`; cache on disk.
- Return file:// or app:// URL so renderer can load via `<img src>`.
- Optional: Return base64 data URI for small thumbnails to avoid file I/O.

---

### 6. `delete-album`

**Purpose**: Delete an album and optionally its photos.

**Request**:
```javascript
{
  album_id: 'album-uuid-1',
  delete_photos: false  // if true, also delete photo files from disk; if false, only remove DB entries
}
```

**Response**:
```javascript
{
  success: true,
  deleted_album_count: 1,
  deleted_photo_count: 0
}
```

**Errors**:
- `ALBUM_NOT_FOUND`: Album ID does not exist
- `PERMISSION_DENIED`: No permission to delete photo files
- `DB_ERROR`: Database operation failed

**Implementation Notes**:
- Soft-delete by default: set `is_deleted = true` on album and photos.
- Hard-delete only if requested and user confirms (handle confirmation in renderer UI).
- If `delete_photos = true` and photos exist, delete from disk after DB update.
- Clean up cached thumbnails.

---

### 7. `sync-albums`

**Purpose**: Re-scan import folders and update album/photo index (handles external changes).

**Request**:
```javascript
{
  full_sync: false  // if true, rescan all folders; if false, only check for new/changed files
}
```

**Response**:
```javascript
{
  success: true,
  added_count: 5,
  removed_count: 2,
  updated_count: 0,
  sync_time_ms: 3456
}
```

**Errors**:
- `SYNC_IN_PROGRESS`: Another sync is running
- `PERMISSION_DENIED`: No read access to import folders
- `DB_ERROR`: Database operation failed

**Implementation Notes**:
- Scan import folders, compare against DB checksums.
- Add new photos, remove deleted photos (soft-delete), skip unchanged.
- Emit progress events: 'sync-progress', { scanned, added, removed }.
- Can run in background without blocking UI.

---

## Event Channels (Renderer ← Main)

### `import-progress`

Sent during import to notify renderer of progress.

**Payload**:
```javascript
{
  status: 'scanning' | 'importing' | 'generating-thumbnails' | 'complete',
  current: 10,
  total: 42,
  message: 'Processing IMG_1234.jpg...'
}
```

### `albums-reordered`

Sent after albums are reordered to signal UI to update.

**Payload**:
```javascript
{
  album_order: [ /* new order */ ]
}
```

### `album-deleted`

Sent when an album is deleted.

**Payload**:
```javascript
{
  album_id: 'album-uuid-1'
}
```

---

## Error Handling Convention

All IPC errors follow a structured format:

```javascript
{
  code: 'ERROR_CODE_IN_CAPS',
  message: 'Human-readable error message',
  details: {
    file_path: '/path/to/file',  // optional context
    reason: 'Additional details'
  }
}
```

Renderer should catch and display user-friendly error messages. Log full errors to console for debugging.

---

## Security Notes

- Validate all file paths to prevent directory traversal.
- Sanitize album/photo names before storing or displaying.
- Restrict file operations to configured import folders.
- No arbitrary code execution from renderer (eval, dynamic requires).

