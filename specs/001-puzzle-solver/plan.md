# Implementation Plan: Puzzle Solver

**Branch**: `001-puzzle-solver` | **Date**: 2026-11-27 | **Spec**: [spec.md](../spec.md)

**Input**: Feature specification from `/specs/001-puzzle-solver/spec.md`

## Summary

Build a client-side puzzle solver web application with three components: a 2D grid layout builder (15x15 default, expandable to 50x50), a BFS-based optimal solution finder (capped at 100,000 states), and an interactive solution display with playback controls. Deployed to Cloudflare Pages via GitHub integration. The application runs entirely in the browser with localStorage for persistence. The solver uses BFS with two critical short-circuit optimizations: corner-box detection (a box stuck in a corner not on a goal position is impossible to solve from that state) and sprite-position deduplication (preferring the more efficient path to any given sprite configuration).

## Technical Context

**Language/Version**: TypeScript 5.x (ES2022), targeting ES2020

**Primary Dependencies**: 
- **Vite 5.x** — Build tool and dev server
- **Vitest** — Unit and integration testing (aligned with Vite ecosystem)
- **No UI framework** — Vanilla DOM API for simplicity (constitution principle: dependencies must earn their place)

**Storage**: Browser localStorage (per constitution "Browser as State" principle). Layouts serialized as JSON objects.

**Testing**: Vitest for unit tests (solver logic, validation rules) and integration tests (grid builder interactions). No backend means no integration tests with a server.

**Target Platform**: Modern browsers (Chrome 115+, Safari 16+, Firefox 115+) — ES2020 + Web Workers + Touch Events

**Project Type**: Single-page web application (client-side only, zero backend)

**Performance Goals**: 
- Solver finds optimal solution for 20x20 grids with up to 10 boxes within 30 seconds
- Grid resize operations complete instantly
- Solution playback at 0.5s intervals with responsive controls on touch devices

**Constraints**: 
- Cloudflare Pages free tier: unlimited bandwidth, custom domains, GitHub auto-deploy
- Solver runs in a Web Worker to avoid blocking the main thread during BFS exploration
- Max 100,000 states searched; unsolvable layouts reported within that bound
- Touch-first UI: minimum 44x44px tap targets, gesture-friendly controls
- Grid sizes: 5x5 minimum, 50x50 maximum
- Implied perimeter walls are virtual boundaries (not stored in grid array); cells at row 0, row (rows-1), col 0, or col (cols-1) are treated as walls during validation and solving

**Scale/Scope**: Single-user browser application; no multi-user or server-side state. Up to 50x50 grid, 10 boxes, 100,000 solver states.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution Principle | Compliance | Notes |
|---|---|---|
| **I. Simplicity First** | ✅ Compliant | Zero UI framework; vanilla DOM + Web Worker for solver. Vite + Vitest are minimal, well-known tooling. |
| **II. Thorough Testing** | ✅ Compliant | Vitest for unit tests on solver logic and validation. Integration tests for grid builder interactions. |
| **III. Browser as State** | ✅ Compliant | All state in browser memory and localStorage. No backend server. Solver runs client-side in Web Worker. |
| **Architecture: Client-side only** | ✅ Compliant | Application runs entirely in browser. Cloudflare Pages serves static files only. |
| **Architecture: Zero backend dependency** | ✅ Compliant | No API calls, no database, no server processing. |
| **Architecture: Progressive enhancement** | ✅ Compliant | Grid renders with basic HTML/CSS; JS enhances with interactivity. |

**Result**: All gates pass. No violations to justify.

## Project Structure

### Documentation (this feature)

```text
specs/001-puzzle-solver/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   └── solver-api.md    # Solver Web Worker interface contract
└── spec.md              # Feature specification
```

### Source Code (repository root)

```text
src/
├── index.html           # Single HTML entry point
├── css/
│   └── main.css         # All styles (touch-first design system)
├── js/
│   ├── app.js           # Application bootstrap, routing between builder/display
│   ├── grid-builder/
│   │   ├── Grid.js      # Grid state management, resize, tile placement
│   │   ├── Palette.js   # Tile type selector (touch-friendly)
│   │   ├── Validation.js # Real-time validation rules (FR-006), includes flood fill reachability
│   │   └── UndoRedo.js  # Undo/redo stack (≥50 levels, FR-020)
│   ├── solver/
│   │   ├── Solver.js    # BFS solver with short-circuit optimizations
│   │   ├── State.js     # Puzzle state representation (player + boxes)
│   │   ├── Move.js      # Move encoding/direction logic
│   │   ├── Tile.js      # TileType enum and GridCell type
│   │   └── Solution.js  # Solution model (layoutId, moves, states, solved, searchedStates)
│   ├── display/
│   │   ├── Renderer.js  # Grid rendering (CSS Grid DOM)
│   │   └── Playback.js  # Solution playback controls (play/pause/step/reset)
│   └── storage/
│       └── LayoutStore.js # localStorage wrapper for SavedLayout (FR-014/015)
├── worker/
│   └── solver-worker.js # Web Worker entry (BFS solver, communicates via postMessage)
tests/
├── unit/
│   ├── solver.test.js   # Solver logic, short-circuit conditions
│   ├── validation.test.js # Validation rules
│   └── undo-redo.test.js # Undo/redo stack
├── integration/
│   └── grid-builder.test.js # Grid resize, tile placement flows
└── e2e/
    └── puzzle-flow.test.js # Full user journey: build → solve → display

vite.config.js
package.json
tsconfig.json
```

**Structure Decision**: Flat `src/js/` structure (no nested frameworks). The solver runs in a dedicated `src/worker/` Web Worker file, communicating with the main thread via `postMessage`. The `src/css/` directory holds all styles with a touch-first design system (44px+ tap targets, large controls). No build-time code splitting needed for this scope.

## Complexity Tracking

_No complexity tracking needed — all constitution gates pass without violations._
