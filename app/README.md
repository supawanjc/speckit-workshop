# Photo Albums Desktop Application

A modern desktop application for organizing photos in albums with drag-and-drop reordering.

**Tech Stack**: Electron + Vite + Vanilla JavaScript + SQLite

## Project Structure

```
app/
├── electron/              # Electron main process
│   ├── main.js           # App lifecycle and IPC handlers
│   └── preload.js        # Secure context bridge
├── src/                  # Renderer (UI) code
│   ├── index.html        # Main HTML
│   ├── main.js           # Renderer entry point
│   └── main.css          # Styles
├── db/                   # Database layer
│   ├── db.js            # SQLite initialization and helpers
│   └── schema.sql       # Database schema reference
├── shared/              # Shared utilities
├── tests/               # Test files
│   ├── e2e/            # Playwright E2E tests
│   ├── test-utils.js   # Test helpers
│   └── sample.test.js  # Example unit test
├── package.json         # Dependencies and scripts
├── vite.config.js      # Vite configuration
├── vitest.config.js    # Vitest configuration
├── playwright.config.js # Playwright configuration
├── .eslintrc.js        # ESLint rules
└── .prettierrc.json    # Prettier rules
```

## Getting Started

### Prerequisites

- Node.js 18+
- npm 9+

### Installation

```bash
cd app
npm install
```

### Development

Start the dev server with Electron:

```bash
npm run dev
```

This will:
1. Start Vite dev server on `http://localhost:5173`
2. Launch Electron app pointing to dev server
3. Open DevTools for debugging

### Building

Build for distribution:

```bash
npm run build
```

This will:
1. Build renderer with Vite
2. Package with electron-builder (creates Windows NSIS installer)

### Testing

**Unit tests** (Vitest):

```bash
npm run test:unit          # Run once
npm run test:unit:watch    # Watch mode
```

**E2E tests** (Playwright):

```bash
npm run test:e2e
```

**All tests**:

```bash
npm run test
```

### Code Quality

**Linting**:

```bash
npm run lint        # Check for issues
npm run lint:fix    # Auto-fix issues
```

**Formatting**:

```bash
npm run format      # Format all files
```

## Key Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server with Electron |
| `npm run build` | Build for distribution |
| `npm run test:unit` | Run unit tests |
| `npm run test:e2e` | Run E2E tests |
| `npm run lint` | Lint code |
| `npm run format` | Format code |

## IPC Communication

The renderer communicates with the main process via IPC:

```javascript
// In renderer:
const albums = await window.photoAlbumAPI.getAlbums();

// In main (electron/main.js):
ipcMain.handle('get-albums', async (event) => {
  // Return albums from database
});
```

See `specs/001-photo-albums/contracts/ipc-channels.md` for full IPC specification.

## Database

SQLite database with three main tables:
- `albums` - Album metadata with date ranges and custom ordering
- `photos` - Individual photo metadata with file paths
- `preferences` - Application settings

Database schema: `db/schema.sql`

## Configuration

Create `.env.local` from `.env.local.example`:

```bash
cp .env.local.example .env.local
```

## Troubleshooting

**Port already in use**:
```bash
# Kill process on port 5173
# Windows:
netstat -ano | findstr :5173
taskkill /PID <pid> /F
```

**Electron won't start**:
- Ensure Vite dev server started first
- Check DevTools console for errors
- Verify Node.js version: `node --version` (need 18+)

**Database errors**:
- Check database file path in .env.local
- Ensure write permissions to data directory
- Try deleting .sqlite-wal files if corrupted

## Documentation

- **Feature Spec**: `../specs/001-photo-albums/spec.md`
- **Technical Plan**: `../specs/001-photo-albums/plan.md`
- **Data Model**: `../specs/001-photo-albums/data-model.md`
- **IPC Contracts**: `../specs/001-photo-albums/contracts/ipc-channels.md`
- **Quickstart**: `../specs/001-photo-albums/quickstart.md`
- **Research**: `../specs/001-photo-albums/research.md`

## Performance Targets

- **App startup**: < 2 seconds
- **Drag feedback**: < 100ms
- **Album open**: < 500ms (p95)
- **Grid scroll (500 photos)**: < 16ms per frame
- **Primary flow (import → view → open → scroll)**: < 10 seconds

See `../specs/001-photo-albums/spec.md` for full success criteria.

## License

Internal use only
