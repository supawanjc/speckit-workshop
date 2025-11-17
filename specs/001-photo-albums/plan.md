# Implementation Plan: Photo Album Organization

**Branch**: `001-photo-albums` | **Date**: 2025-11-17 | **Spec**: ../spec.md
**Input**: Feature specification from `/specs/001-photo-albums/spec.md`

## Summary

Build a desktop-first application that helps users organize photos into top-level albums grouped by date and
supports drag-and-drop reordering on the main page. Albums remain flat (no nesting). Within each album, photos are
shown in a responsive tile/grid UI with progressive loading and thumbnails. The MVP targets local-first storage and
offline operation with a strict constraint: use Vite for the renderer build and prefer vanilla HTML, CSS, and JavaScript
with a minimal number of helper libraries. The renderer will be bundled with Vite and served in an Electron shell so the
app can access the local filesystem and a local SQLite database for metadata.

## Technical Context

**Language/Version**: Node.js 18+ (Electron main). Renderer uses Vite with vanilla ES modules (plain JS + small utilities as needed). TypeScript is optional for shared types; plan assumes minimal TypeScript usage for core data-layer code only where it helps maintainability.
**Primary Dependencies**: Electron, Vite, SQLite (better-sqlite3 recommended), sharp (thumbnail generation), a lightweight drag-and-drop helper if needed (e.g., dnd-kit or a tiny custom implementation), Jest (or vitest) for unit tests, Playwright for E2E. Avoid React/large UI frameworks; prefer small focused utilities.
**Storage**: Local filesystem for photos; metadata and user preferences stored in a local SQLite database (albums, photo index, custom order). Thumbnails cached on disk (app cache folder).
**Testing**: Unit tests with Jest or Vitest (main + renderer), integration tests for data layer, Playwright for E2E and drag-and-drop UI flows.
**Target Platform**: Desktop (Windows, macOS, Linux) — initial target: Windows (user environment), but plan is cross-platform via Electron.
**Performance Goals**: Responsive UI for album listing and tile grid; open album p95 < 500ms for up to 500 photos, scroll frame time <16ms for visible area; drag feedback latency <100ms.
**Constraints**: Must use local filesystem only for MVP; no cloud sync in initial scope; must prevent nested albums; memory footprint for main window <200MB under normal usage.
**Scale/Scope**: Designed for thousand(s) of photos per user (10k+ requires progressive indexing and pagination/virtualization).

## Constitution Check

GATE: Must pass before Phase 0 research and prior to first implementation sprint.

Constitution gates this plan must satisfy (from `.specify/memory/constitution.md`):
- Code Quality: automated linting, formatting, and complexity checks configured
- Testing: TDD encouraged; unit + integration + contract tests required; CI must run tests on each PR
- UX Consistency: error messages, request IDs (where applicable), and consistent UI patterns documented
- Performance: measurable targets must be included and validated by benchmarks

This plan enforces these gates by including test, lint, and perf tasks in Phase 0/1.

## Project Structure

### Proposed layout (Electron + Vite + vanilla renderer)

```
specs/001-photo-albums/
├── plan.md
├── spec.md
├── research.md
├── tasks.md
├── checklists/
│   └── requirements.md

app/                      # application source (root of app code)
├── package.json
├── electron-main/         # main process entry (filesystem access, DB access)
│   ├── main.js
│   └── ipc-handlers/
├── renderer/              # Vite-built renderer (vanilla JS)
│   ├── index.html
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   └── styles/
│   └── vite.config.js
├── shared/                # shared types and utilities (optional TypeScript for data models)
├── db/                    # SQLite schema and migrations
└── tests/
  ├── unit/
  ├── integration/
  └── e2e/               # Playwright scenarios
```

**Structure Decision**: Electron + Vite is chosen so the renderer can be authored with vanilla HTML/CSS/JS, bundled by Vite, and run inside an Electron shell that provides safe local filesystem access and direct SQLite interaction from the main process. This satisfies the "images are not uploaded" constraint while keeping the renderer lightweight. SQLite is chosen as the local ACID metadata store with cross-platform behavior.

## Implementation Roadmap (Phases & Milestones)

Phase 0 — Research & Scaffolding (1 week)
- Create repo layout, tooling (ESLint, Prettier, Husky pre-commit hooks)
- Prototype app shell (Electron + Vite renderer) with a placeholder album list using vanilla JS
- Design SQLite schema for albums/photos and migration plan
- Create initial tests harness (Vitest or Jest + Playwright config)

Phase 1 — Core Features (2–3 sprints)
- Importer: Scan configured folders for photos, extract date metadata (EXIF fallback to file mtime)
- Indexer: Build/maintain photo index and populate albums grouped by date (monthly default)
- Album listing UI: Date grouping headers, album previews, placeholder empty-state using vanilla JS and CSS
- Drag-and-drop: Implement reorder of albums with a minimal helper (custom or a small library) and persist custom order to DB
- Album detail: Tile/grid view with thumbnail caching and progressive loading (use virtualization techniques)
- Prevent nested albums: UI and data model constraints
- Unit & integration tests covering data layer and core flows

Phase 2 — Polish, Performance & Packaging (1–2 sprints)
- Optimize thumbnail generation and caching (sharp, parallelization)
- Implement virtualization for large albums (react-window or similar)
- UX: visual affordances, animation polish, keyboard accessibility
- CI: set up workflows to run lint, tests, coverage checks, and build artifacts
- Packaging: Electron-builder configuration for Windows/macOS/Linux

Phase 3 — Optional Extensions (post-MVP)
- Cloud import connectors (Google Photos/Dropbox) — separate RFC and security review
- Deduplication tools and photo operations (bulk delete, merge)
- Smart grouping (by location or faces) — additional research and consent handling

## Complexity Tracking

> **Potential violations / complexity risks**
- Cloud connectors increase scope and require security, OAuth, and backend considerations (DEFER to post-MVP)
- 10k+ photo libraries require careful design for indexing and memory management; virtualization and streaming required
- Thumbnail generation on low-end machines may require CPU-bound offloading strategies

If any of these are introduced, include justification in PR and follow migration plan in Governance.

## Data Model (High-level)

- albums(id, name, start_date, end_date, created_at, custom_order INTEGER NULL)
- photos(id, album_id, file_path, filename, date_taken, thumbnail_path, width, height, checksum)
- preferences(key, value)

Notes: The album name is generated from date range and user can assign custom name (optional). `custom_order` is
used to persist user reordering; when NULL the UI falls back to date sorting.

## Acceptance Criteria & Testing Strategy

- Unit tests: data-layer functions, thumbnail generator, album sort logic (target 85% coverage for core libs)
- Integration tests: importer + DB interactions, album reorder persistence
- E2E tests: user flows - import photos, view albums, drag-and-drop reorder, open album and scroll
- Performance tests: synthetic benchmark to validate album open time for 500 photos and memory footprint tests

## Development Tasks (top-level, to be expanded into `tasks.md`)

- T001 (Phase0) Initialize project skeleton, linting, TypeScript, pre-commit hooks (2d)
- T002 (Phase0) Prototype Electron shell and renderer boot (2d)
- T003 (Phase0) Define SQLite schema and migration scripts (1d)
- T004 (Phase1) Implement photo importer and metadata extraction (4d)
- T005 (Phase1) Implement album indexer and grouping by date (3d)
- T006 (Phase1) Implement album list UI with date groups and preview thumbnails (5d)
- T007 (Phase1) Implement drag-and-drop reorder and persistence (3d)
- T008 (Phase1) Implement album detail view with tile grid and progressive loading (5d)
- T009 (Phase2) Implement thumbnail caching and optimization (3d)
- T010 (Phase2) Add virtualization for large albums (3d)
- T011 (Phase2) CI, packaging, and release automation (4d)

**Estimates**: Rough MVP (Phases 0–2) ~ 6–8 weeks for a small team (1–2 engineers), depending on polishing and QA scope.

## Deployment & CI

- CI pipeline (GitHub Actions recommended) will run:
  - ESLint / Prettier checks
  - TypeScript compilation
  - Jest unit tests and coverage
  - Playwright E2E tests in matrix (desktop environment)
  - Build artifact generation for packaging

Pre-commit hooks (Husky) to run formatter and lint on staged files. Coverage thresholds defined per constitution and spec.

## Monitoring & Diagnostics

- Add runtime logging in main process for importer/indexer operations
- Store metrics for import time, thumbnail generation time, album open latency (local telemetry or optional opt-in reporting)
- Provide user-facing error messages and a support/debug mode to export logs and DB snapshot (for troubleshooting)

## Risks & Mitigations

- Risk: Large photo libraries cause slow startup. Mitigation: lazy index / background indexing and display partial results as they become available.
- Risk: EXIF parsing inconsistencies. Mitigation: fallback to file mtime and show provenance in photo details.
- Risk: Thumbnail generation CPU load. Mitigation: queue thumbnails and limit parallel workers; persist cache on disk.

## Next Steps

1. Convert top-level tasks into `specs/001-photo-albums/tasks.md` with owner estimates and dependencies
2. Spin up initial repo skeleton and CI (Phase 0 tasks)
3. Begin Phase 1 with importer and album indexer

---

*Structure Decision*: Electron + Vite + vanilla JavaScript chosen to satisfy the "local filesystem" requirement while keeping the renderer lightweight and minimizing dependencies. SQLite provides a robust local ACID metadata store for cross-platform operation.

*Constitution Check*: Plan includes dedicated linting, testing, performance, and observability tasks to satisfy the constitution gates. Logging, metrics collection, and benchmark automation are included in Phase 1 and Phase 2 to ensure compliance with observability and performance requirements.