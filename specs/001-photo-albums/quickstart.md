# Quickstart: Photo Album Organization

**Branch**: `001-photo-albums` | **Date**: 2025-11-17  
**Target Audience**: Developers contributing to the photo albums feature

## Prerequisites

- Node.js 18+ (LTS recommended)
- npm or yarn
- Git
- A code editor (VS Code recommended)

## Project Setup

### 1. Clone and Install Dependencies

```bash
cd c:\Code\speckit-workshop
git checkout 001-photo-albums
cd app
npm install
```

### 2. Environment Variables

Create `app/.env.local` (or `.env.development`):

```env
VITE_LOG_LEVEL=debug
NODE_ENV=development
```

### 3. Run Development Server

Start the Electron app with hot-reload (Vite in dev mode):

```bash
npm run dev
```

This will:
1. Start Vite dev server on `http://localhost:5173`
2. Launch Electron main process
3. Renderer connects to Vite dev server (hot reload on changes)

### 4. Build for Production

```bash
npm run build
npm run dist  # Creates installer/executable
```

---

## Project Structure

```
app/
├── package.json
├── electron-main/
│   ├── main.js               # Electron main entry point
│   ├── preload.js            # Preload script (exposes safe IPC APIs)
│   └── ipc-handlers/
│       ├── importer.js       # Photo import & indexing
│       ├── albums.js         # Album queries & reorder
│       ├── photos.js         # Photo queries & thumbnails
│       └── db.js             # Database initialization
├── renderer/
│   ├── index.html            # Entry HTML
│   ├── src/
│   │   ├── main.js           # Vite entry point
│   │   ├── pages/
│   │   │   ├── albums.html   # Album list page
│   │   │   └── album-detail.html  # Album detail page
│   │   ├── components/
│   │   │   ├── album-card.js # Album card component
│   │   │   ├── photo-grid.js # Photo grid component
│   │   │   └── drag-handler.js # Drag-and-drop logic
│   │   └── styles/
│   │       ├── global.css
│   │       └── components.css
│   └── vite.config.js
├── shared/
│   └── types.js              # Shared constants & type hints (optional)
├── db/
│   ├── schema.sql            # Database schema
│   └── init.js               # Database initialization
└── tests/
    ├── unit/
    │   ├── importer.test.js
    │   └── db.test.js
    ├── integration/
    │   └── import-flow.test.js
    └── e2e/
        └── albums.spec.js    # Playwright tests
```

---

## Development Workflow

### 1. Feature Development

1. Create a task branch: `git checkout -b task/T001-init-project`
2. Implement feature according to `tasks.md`
3. Write unit tests alongside code (TDD preferred)
4. Test locally with `npm run dev`
5. Run linting and tests: `npm run lint` and `npm run test`
6. Commit: `git commit -m "feat: description"`

### 2. Testing

**Unit Tests**:
```bash
npm run test:unit          # Run Vitest
npm run test:unit -- --watch
npm run test:unit -- --coverage
```

**E2E Tests**:
```bash
npm run test:e2e          # Run Playwright in headed mode
npm run test:e2e:ui       # Run Playwright UI
```

**Full Test Suite**:
```bash
npm run test              # All tests
```

### 3. Linting & Formatting

```bash
npm run lint              # Check for lint errors
npm run lint:fix          # Auto-fix lint errors
npm run format            # Format with Prettier
npm run format:check      # Check formatting without changing files
```

### 4. Performance Testing

```bash
npm run bench             # Run Vitest benchmarks for data-layer
```

Benchmarks measure:
- Import time for 100 sample photos
- Album open time (querying 500 photos from DB)
- Thumbnail generation time

---

## IPC Communication (Renderer → Main)

### Example: Import Photos

**Renderer code** (vanilla JS):

```javascript
// renderer/src/components/import-button.js
async function importPhotos() {
  try {
    const result = await window.photoAlbumAPI.importPhotos({
      folders: ['/Users/user/Pictures'],
      recursive: true,
      extensions: ['jpg', 'jpeg', 'png']
    });
    console.log(`Imported ${result.imported_count} photos`);
  } catch (error) {
    console.error('Import failed:', error);
    alert(`Error: ${error.message}`);
  }
}
```

**Main process** (electron-main/ipc-handlers/importer.js):

```javascript
const { ipcMain } = require('electron');
const { importPhotos } = require('./importer');

ipcMain.handle('import-photos', async (event, payload) => {
  try {
    return await importPhotos(payload);
  } catch (error) {
    return {
      success: false,
      error: {
        code: error.code || 'IMPORT_FAILED',
        message: error.message
      }
    };
  }
});
```

See `contracts/ipc-channels.md` for full API documentation.

---

## Common Tasks

### Add a New Page

1. Create `renderer/src/pages/new-page.html`
2. Create `renderer/src/pages/new-page.js` (page logic)
3. Register in `renderer/src/router.js` (if using router; otherwise link directly)
4. Add tests in `tests/e2e/new-page.spec.js`

### Add a New IPC Channel

1. Define the channel in `contracts/ipc-channels.md`
2. Implement handler in `electron-main/ipc-handlers/`
3. Create a wrapper function in `renderer/src/api.js` for renderer use
4. Add unit tests for the handler
5. Add integration test for the full flow

### Debug the App

**Renderer Debugging**:
- Use DevTools in Electron window (Ctrl+Shift+I or Cmd+Option+I)
- Inspect elements, debug JS, check console
- Hot reload works: edit `renderer/` files and see changes instantly

**Main Process Debugging**:
- Run with: `npm run dev:main` (separate terminal, slower but shows logs)
- Add `console.log()` statements and check terminal output
- Use Node.js debugger: `node --inspect electron-main/main.js`

**Database Debugging**:
- SQLite file stored at: `{app.getPath('userData')}/photos.db`
- Open with SQLite viewer (e.g., DBeaver, sqlite3 CLI)
- Example: `sqlite3 ~/Library/Application\ Support/photo-albums/photos.db`

---

## Troubleshooting

### Vite Dev Server Not Starting

Check if port 5173 is in use:
```bash
# Windows
netstat -ano | findstr :5173

# macOS/Linux
lsof -i :5173
```

Change port in `vite.config.js`:
```javascript
export default {
  server: {
    port: 5174  // Use different port
  }
}
```

### Electron Won't Launch

- Check that Vite dev server is running: `http://localhost:5173` should be accessible
- Ensure no other Electron instance is running
- Kill process: `npm run dev` and restart

### Database Errors

- Check that `db/schema.sql` has been run (first app boot)
- Verify database file permissions
- Reset database (development): delete the DB file and restart app

### Import Not Working

- Verify folder path exists and is readable
- Check that image files have supported extensions (jpg, jpeg, png, gif, webp)
- Check `electron` console for EXIF parsing errors
- Sample photos: use test images in `tests/fixtures/sample-photos/`

---

## CI & Deployment

See root repo for CI pipeline (GitHub Actions). The pipeline runs on every PR:

1. Lint & format check
2. Unit tests (with coverage report)
3. E2E tests (Playwright)
4. Build artifact generation

For local CI simulation:
```bash
npm run ci  # Runs lint, tests, and build
```

---

## Resources

- [Electron Docs](https://www.electronjs.org/docs)
- [Vite Docs](https://vitejs.dev/)
- [SQLite Docs](https://www.sqlite.org/docs.html)
- [Playwright Docs](https://playwright.dev/)
- Feature Spec: `specs/001-photo-albums/spec.md`
- Implementation Plan: `specs/001-photo-albums/plan.md`
- IPC Contracts: `specs/001-photo-albums/contracts/ipc-channels.md`
- Data Model: `specs/001-photo-albums/data-model.md`

