# Research: Photo Album Organization

**Branch**: `001-photo-albums` | **Date**: 2025-11-17  
**Input**: Specification, Plan, Constitution

## Decisions & Rationale

This document resolves technical unknowns and documents best practices for the Photo Album Organization feature.

### 1. EXIF & Metadata Extraction

**Decision**: Use `exiftool` (binary) via child process or `piexifjs` (npm package) for EXIF parsing.

**Rationale**: 
- `exiftool` is powerful and widely available (can be shipped as binary in app); handles edge cases well.
- `piexifjs` is lightweight, pure JS, no native dependencies; good for MVP on local files.
- Fallback to file modification time (fs.stat) for photos without EXIF.

**Alternatives Considered**:
- `metadata-extractor` (npm) — supports EXIF but heavier; abandoned maintenance risk.
- Raw binary parsing — too complex for MVP; prefer library.

**Recommendation for MVP**: Use `piexifjs` + native `fs.stat` fallback. Simple, minimal dependencies, pure JS.

---

### 2. Thumbnail Generation & Caching

**Decision**: Use `sharp` (npm) to generate thumbnails synchronously in the Electron main process. Cache on disk (app cache directory).

**Rationale**:
- `sharp` is fast, small, and well-maintained; uses libvips underneath.
- Synchronous operations keep the DB and UI in sync (important for local-first apps).
- Disk cache prevents regeneration on every app start.
- Generate thumbnails on import; re-use existing thumbnails on app boot.

**Caching Strategy**:
- Store thumbnails at: `{app.getPath('cache')}/photo-albums/thumbnails/{photoId}.jpg` (150px, 85% quality).
- Checksum photos using first 1MB + file size to detect changes; invalidate cache if checksum differs.
- On import: generate + cache; on boot: validate cache vs. photo mtime, regenerate if stale.

**Alternatives Considered**:
- Browser-based thumbnail generation (in renderer) — slower, blocks UI; prefer main process.
- Pre-generate all thumbnails on app boot — slow for large libraries; prefer lazy generation.

**Recommendation**: Use `sharp` with disk cache and lazy generation on import.

---

### 3. Drag-and-Drop Implementation

**Decision**: Use native HTML5 Drag and Drop API (browser standard) + lightweight custom state manager.

**Rationale**:
- HTML5 DnD is built-in; no extra library required (keeps dependencies minimal per user constraint).
- Custom state manager (10–20 lines of JS) tracks drag source, hover state, and drop target.
- Update DOM with CSS classes for visual feedback (highlight, opacity change, placeholder).
- On drop: save new order to SQLite via IPC.

**Alternative Approach** (if needed for complexity):
- Use a tiny library like `dnd-kit` (~10KB) for more features (touch support, accessibility helpers).
- Deferred to post-MVP if users request mobile/touch support.

**Recommendation**: Native HTML5 DnD + custom JS state manager for MVP.

---

### 4. Virtualization for Large Albums

**Decision**: Use CSS `overflow-y: auto` + intersection observer for lazy loading; defer full virtualization (react-window-style) to Phase 2.

**Rationale**:
- Most albums are <500 photos (spec requirement SC-004); native scrolling + lazy load images handles this.
- Intersection Observer detects which photo tiles are visible; load only visible + buffer (1 screen ahead/behind).
- Simpler than full virtualization; meets performance targets (<16ms frame time).
- Deferred complexity: full virtualization library adds ~30KB to bundle.

**Phase 2 Upgrade**: If 10k+ photo albums become common, implement virtual scrolling (pure JS library or dnd-kit helpers).

**Recommendation**: Intersection Observer lazy loading for MVP; revisit Phase 2 if needed.

---

### 5. SQLite for Local Storage

**Decision**: Use `better-sqlite3` (npm) in Electron main process.

**Rationale**:
- Synchronous API simplifies code and ensures consistency (no promises/async mess for local DB).
- Well-maintained, native performance, small footprint.
- Works cross-platform (Windows, macOS, Linux).
- Expose DB queries via IPC so renderer never directly accesses DB.

**Schema**:
```sql
CREATE TABLE albums (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,  -- YYYY-MM-01
  end_date TEXT NOT NULL,    -- YYYY-MM-last
  created_at TEXT NOT NULL,  -- ISO 8601
  custom_order INTEGER        -- NULL if in auto sort; else rank
);

CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  album_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  filename TEXT NOT NULL,
  date_taken TEXT NOT NULL,  -- ISO 8601 or estimated
  thumbnail_path TEXT,       -- cached path
  width INTEGER,
  height INTEGER,
  checksum TEXT               -- for cache invalidation
);

CREATE TABLE preferences (
  key TEXT PRIMARY KEY,
  value TEXT                  -- JSON serialized
);
```

**Recommendation**: `better-sqlite3` + IPC-based access.

---

### 6. Testing Strategy

**Decision**: Use Vitest (faster, ESM-native) for unit tests; Playwright for E2E.

**Rationale**:
- Vitest is modern, fast, and plays well with Vite (same config).
- Jest is heavier; Vitest is simpler for this project.
- Playwright supports desktop app testing via Electron launch in `headless` or `debug` mode.
- Avoid mocking the main process for integration tests; use a test SQLite in-memory DB.

**Test Pyramid**:
- Unit: Importer, indexer, DB helpers (80% coverage target).
- Integration: Importer → DB → UI flows.
- E2E: User journeys (import, view, drag, open album) via Playwright.

**Recommendation**: Vitest + Playwright + test SQLite DB.

---

### 7. CI/CD Pipeline (GitHub Actions)

**Decision**: Run lint (ESLint), format check (Prettier), unit tests (Vitest), and E2E tests (Playwright) on every PR.

**Rationale**:
- Enforce constitution gates: code quality, testing, performance checks.
- Fast feedback on lint/format (~30s); unit tests (~1min); E2E tests (~2–3min, can run in parallel).
- Build artifacts only on merge-to-main.

**Pre-commit Hooks** (Husky):
- Format with Prettier (auto-fix).
- Lint with ESLint (warn; don't block — full check runs in CI).
- Run quick unit tests if time permits.

**Recommendation**: GitHub Actions CI + Husky pre-commit hooks.

---

### 8. Build & Packaging (Electron-Builder)

**Decision**: Use `electron-builder` for packaging Windows / macOS / Linux executables.

**Rationale**:
- Industry standard; handles code signing, auto-updates, installer creation.
- Works with Vite; can point to `dist/` folder as renderer output.
- Simple config in `package.json`.

**Build Strategy**:
- Vite builds renderer to `dist/renderer/` (SPA bundle).
- Electron main copied to `dist/main/`.
- electron-builder creates NSIS installer (Windows), DMG (macOS), AppImage (Linux).

**Recommendation**: electron-builder with Vite.

---

### 9. Code Style & Linting

**Decision**: ESLint (standard rules) + Prettier (opinionated formatter).

**Rationale**:
- ESLint catches bugs (unused vars, type errors with TS plugin).
- Prettier enforces consistent style automatically (no debates).
- Both play well with Vite.

**Config**:
- ESLint: recommended rules + no-console (warn in dev, error in prod).
- Prettier: 2-space indent, single quotes, semicolons.
- TypeScript: optional; use `.js` for renderer (vanilla), `.js` for main (simpler), add types only if complexity grows.

**Recommendation**: ESLint + Prettier, minimal TypeScript usage.

---

### 10. Performance Benchmarking

**Decision**: Create synthetic benchmarks for critical paths (import time, album open, scroll frame time).

**Rationale**:
- Album open p95 < 500ms and scroll frame time <16ms (spec SC-004) are non-negotiable.
- Synthetic tests (100 to 500 photo samples) run in CI to detect regressions.
- Local profiling (DevTools, Chrome Inspector) during dev.

**Tools**:
- Vitest benchmarks (built-in with `vi.bench`) for data-layer.
- Playwright with performance metrics capture for UI operations.
- Node.js built-in `perf_hooks` for importer/thumbnail timing.

**Recommendation**: Vitest benchmarks + Playwright metrics + Node.js timers.

---

## Summary

All unknowns resolved. Recommendations are conservative, minimal-dependency choices aligned with the spec's "vanilla HTML/CSS/JS + Vite" constraint. Stack is now fully specified and ready for implementation (Phase 0 tasks: T000–T004).

**No blockers identified.** Proceed to data-model.md and contracts/.

