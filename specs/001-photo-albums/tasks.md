# Tasks: Photo Album Organization

**Input**: Plan: ../plan.md  
**Prerequisites**: plan.md (required), spec.md (required)

## Phase 0 — Scaffolding

- [ ] T000 Initialize repository skeleton for app/
  - Create `app/package.json`, add Vite dev scripts, add Electron start script
  - Add ESLint, Prettier, Husky pre-commit hooks (format + lint)
  - Estimate: 1 day

- [ ] T001 Setup Vite renderer (vanilla HTML/CSS/JS)
  - `renderer/index.html`, `renderer/src/main.js`, `vite.config.js`
  - Minimal dependencies only (no React). Use small helper libs only if necessary.
  - Estimate: 1 day

- [ ] T002 Setup Electron main process and IPC skeleton
  - `electron-main/main.js`, IPC channels for: import/index, album queries, reorder, thumbnail generation
  - Estimate: 1 day

- [ ] T003 SQLite schema and migration scripts
  - Create `db/schema.sql` and small migration runner (node script)
  - Tables: albums, photos, preferences
  - Estimate: 0.5 day

- [ ] T004 Test harness configuration
  - Configure Vitest/Jest for unit tests, Playwright for E2E
  - Add scripts to package.json
  - Estimate: 0.5 day

## Phase 1 — Core Features

- [ ] T010 Implement photo importer and metadata extraction
  - Walk configured folders, read EXIF via a small library (exiftool or exifreader), fallback to mtime
  - Insert photos into SQLite and generate thumbnails using `sharp`
  - Estimate: 4 days

- [ ] T011 Photo indexer and album grouping
  - Group photos by monthly date ranges by default; populate `albums` table and compute preview thumbnail
  - Support re-index operation
  - Estimate: 3 days

- [ ] T012 Album listing UI (main page)
  - Date-grouped headers, album cards with preview thumbnail, name, photo count
  - Empty state handling
  - Estimate: 4 days

- [ ] T013 Drag-and-drop reorder of album cards
  - Implement using a minimal drag helper or native Drag and Drop API with custom placeholder logic
  - Persist `custom_order` to SQLite
  - Visual feedback during drag
  - Estimate: 3 days

- [ ] T014 Album detail view (tile/grid)
  - Thumbnail grid, progressive loading, virtualization for large albums (react-window style but vanilla)
  - Click to open photo (lightbox) — basic viewer
  - Estimate: 5 days

- [ ] T015 Prevent nested albums
  - Enforce at UI (no drop targets inside album) and data model (no parent_id column)
  - Estimate: 1.5 days (includes UI constraints, model validation, test coverage)

- [ ] T016 Implement structured logging and observability
  - Add logging framework to Electron main process and renderer (winston or pino)
  - Include context propagation: request ID, user action, timestamp, source module
  - Add debug mode toggle for verbose logging
  - Estimate: 3 days

## Phase 2 — Optimization & Packaging

- [ ] T020 Thumbnail caching and generation optimization
  - Queue generation, limit parallel workers, store on disk cache
  - Implement performance metrics collection: measure generation time, cache hit rate
  - Estimate: 3 days

- [ ] T021 Virtualization and performance tuning
  - Ensure scrolling maintains target frame times, optimize DOM updates
  - Implement scroll frame-rate monitoring and metrics capture
  - Configure performance benchmarks in CI (album open time, scroll FPS)
  - Estimate: 3 days

- [ ] T022 CI & Packaging
  - GitHub Actions: lint, test, coverage, build artifact for Windows (electron-builder)
  - Configure test coverage thresholds: 85% core libs, 80% main process, 70% renderer
  - Setup performance regression detection in CI
  - Estimate: 4 days

- [ ] T023 Accessibility & Keyboard navigation
  - Ensure drag/drop has keyboard alternatives and ARIA roles
  - Estimate: 2 days

## Testing Tasks

- [ ] TT01 Unit tests for importer, indexing, DB helpers (Vitest/Jest)
  - Target: 85% code coverage for core libs (importer.js, db.js, indexer.js)

- [ ] TT02 Integration tests for importer → DB → UI flows
  - Test import → album creation → DB persistence → UI rendering
  - Validate album reorder persistence across app restarts

- [ ] TT03 Playwright E2E tests: import sample photos, view albums, reorder, open album
  - Benchmark primary user journey: import → view albums → open album → scroll grid
  - Target: complete flow in <10 seconds (SC-006)
  - Validate: drag-and-drop success rate (SC-007), nested album prevention (SC-008)

- [ ] TT04 Contract tests for IPC channels
  - Test all 7 IPC channels per `contracts/ipc-channels.md`: request/response validation
  - Validate error handling and edge cases for each channel

## Deliverables

- app/ skeleton with working dev scripts
- `specs/001-photo-albums` docs: spec.md, plan.md, tasks.md, checklists/requirements.md
- CI pipeline for lint/tests and build

## Notes & Dependencies

- Use `better-sqlite3` for synchronous DB access in Electron main process for simplicity and predictable behavior
- Use `sharp` for thumbnail generation
- Keep renderer as dependency-light as possible — avoid React. If a tiny helper is needed for drag-and-drop or virtualization, select one with minimal footprint.

## Estimates Summary

**Phase 0** (Scaffolding): 4 days
- T000–T004: Setup, Vite, Electron, SQLite, test harness

**Phase 1** (Core Features): 3–4 weeks
- T010–T016: Importer, indexer, UI, drag-and-drop, album detail, logging

**Phase 2** (Optimization & Packaging): 2–3 weeks
- T020–T023: Thumbnail optimization, virtualization, CI setup, accessibility

**Testing**: Ongoing
- TT01–TT04: Unit, integration, E2E, contract tests (distributed across phases)

**MVP development (Phases 0–2) total**: ~8–10 weeks for 1 developer, or 4–5 weeks for small team (2 devs) including testing and packaging.

Key additions in remediation:
- T016: Logging & observability (3 days, Phase 1)
- Enhanced T015: Nested album prevention (1.5 days, up from 0.5)
- Enhanced T020–T021: Performance metrics collection (1 day added per task)
- Enhanced T022: Coverage thresholds + perf regression detection (4 days, up from 3)
- TT04: Contract testing (2–3 days, distributed across phases)
