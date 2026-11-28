# Tasks: Puzzle Solver

**Feature**: Puzzle Solver
**Branch**: `001-puzzle-solver`
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)
**Generated**: 2026-11-27

## Implementation Strategy

MVP-first incremental delivery:
1. **MVP (US1 + US2)**: Layout builder with validation + BFS solver via Web Worker — the core value proposition.
2. **US3**: Solution playback controls for exploring computed solutions.
3. **US4**: Layout persistence via localStorage for multi-session work.

---

## Phase 1: Setup — Project Initialization

- [X] T001 Create project root files: package.json (ES modules, type: module), tsconfig.json (ES2020 target, strict mode), vite.config.js (ESM build for Cloudflare Pages)
- [X] T002 [P] Create directory structure: src/js/grid-builder/, src/js/solver/, src/js/display/, src/js/storage/, src/worker/, src/css/, tests/unit/, tests/integration/
- [X] T003 [P] Create src/index.html with single HTML entry point (grid container, palette, validation panel, solution display areas)
- [X] T004 [P] Create src/css/main.css with touch-first design system (44px+ tap targets, CSS Grid for layout, touch-action: manipulation on grid, responsive breakpoints for 320px+ and 768px+)
- [X] T005 Create vite.config.js configured for ES module output, dev server on port 5173, HMR enabled
- [X] T006 Add scripts to package.json: dev, build, test, test:coverage
- [X] T007 Create .gitignore for node_modules/, dist/, .vite/, coverage/

## Phase 2: Foundational — Blocking Prerequisites

- [X] T008 Define TileType enum and GridCell type in src/js/solver/Tile.js (enum values: empty, wall, box_start, box_end, player_start) per data-model.md TileCell.type
- [X] T009 Implement Layout model in src/js/solver/Layout.js with gridSize (rows/cols, min 5x5, max 50x50), grid (GridCell[][]), playerStart, boxStarts[], boxEnds[] per data-model.md Layout
- [X] T010 Implement GameState model in src/js/solver/State.js with player position and sorted boxes array (lexicographic sort for BFS deduplication key) per data-model.md GameState
- [X] T011 Implement Move model in src/js/solver/Move.js with direction ('up'|'down'|'left'|'right'), from, to, pushedBox, boxTo per data-model.md Move
- [X] T012 Implement Solution model in src/js/solver/Solution.js with layoutId, moves[], moveCount, states[], solved, searchedStates per data-model.md Solution
- [X] T013 Implement SavedLayout model in src/js/storage/LayoutStore.js with id, name, createdAt, updatedAt, layout fields; localStorage key 'boxOnSpot:savedLayouts' per data-model.md SavedLayout
- [X] T014 Implement LayoutSnapshot model in src/js/grid-builder/UndoRedo.js for undo/redo stack (≥50 levels, stores gridSize, grid, playerStart, boxStarts, boxEnds) per data-model.md LayoutSnapshot
- [X] T015 Implement validation rules in src/js/grid-builder/Validation.js: exactly one player start, at least one box start, equal box start/end counts, player reachability (flood fill), no box in corner — per data-model.md Layout constraints
- [X] T016 Create solver-worker.js entry point in src/worker/solver-worker.js implementing postMessage protocol (receive "solve-request", send "solve-result") per contracts/solver-api.md

## Phase 3: US1 — Design a Puzzle Layout (P1)

**Goal**: User creates a valid puzzle layout by placing tiles on a resizable grid with real-time validation.

**Independent Test**: A user can create a valid 15x15 layout, see all validation rules pass, and submit it successfully — delivering a complete, solvable puzzle.

**Parallel Execution**: T017, T018, T020 can be done in parallel (different files, no cross-dependencies).

- [X] T017 [P] [US1] Implement Grid.js class in src/js/grid-builder/Grid.js: grid state management, resize (expand/shrink 5x5 to 50x50), tile placement, implied perimeter wall handling, tile preservation on resize per data-model.md GridCell
- [X] T018 [P] [US1] Implement Palette.js in src/js/grid-builder/Palette.js: tile type selector with 5 tile types (empty floor, wall, box start, box end, player start), touch-friendly min 44x44px buttons, active state indicator
- [X] T019 [US1] Implement grid rendering in src/js/display/Renderer.js: CSS Grid-based DOM rendering with data attributes for cell types, touch-action: none on grid container, responsive cell sizing
- [X] T020 [P] [US1] Implement UndoRedo.js in src/js/grid-builder/UndoRedo.js: undo/redo stack with ≥50 levels, push snapshot on each tile placement, restore from snapshot per data-model.md LayoutSnapshot
- [X] T021 [US1] Wire validation panel in index.html: display real-time validation status for each rule (player count, box count, box end count, reachability, corner-box), enable/disable submit button based on all rules passing
- [X] T022 [US1] Implement grid builder UI integration in src/js/app.js: connect palette selection to grid click-to-place, handle grid resize controls
- [X] T023 [US1] Implement reset confirmation dialog in src/js/app.js: show confirmation modal with warning about losing unsaved progress, handle cancel/confirm per FR-016
- [X] T024 [US1] Add tile placement interaction: click-to-place with selected tile type from palette, prevent overlapping tiles on same position, update validation panel on each placement per FR-021

## Phase 4: US2 — Solve a Puzzle Layout (P1)

**Goal**: User submits a valid layout and receives an optimal (fewest moves) solution via BFS in a Web Worker.

**Independent Test**: A user can submit a valid layout and receive an optimal solution, verifying that the system correctly computes the minimum move count.

**Parallel Execution**: T025, T026, T027 can be done in parallel (different files, no cross-dependencies).

- [X] T025 [P] [US2] Implement BFS Solver in src/js/solver/Solver.js: BFS algorithm with corner-box stuck detection (box in corner not on boxEnd → discard), sprite-position deduplication via (player + sorted boxes) tuple key, 100,000 state limit per research.md Decision 3
- [X] T026 [P] [US2] Implement solver-worker.js in src/worker/solver-worker.js: postMessage handler for "solve-request" (gridSize, grid, playerStart, boxStarts, boxEnds, maxStates), BFS execution, "solve-result" response (solved, searchedStates, solution with initialState/finalState/moves/states, error) per contracts/solver-api.md
- [X] T027 [P] [US2] Implement Solver integration in src/js/app.js: send layout to worker via postMessage, handle solve-result, display solution count and "unsolvable" message per FR-019, transition to solution display view per FR-017
- [X] T028 [US2] Implement solved-state check: all boxes on boxEnd positions per data-model.md State Transition: Solved Check
- [X] T029 [US2] Add corner-box validation in Validation.js: detect box start tiles adjacent to walls on two sides (including implied perimeter) per data-model.md Layout constraints

## Phase 5: US3 — Explore a Solution (P2)

**Goal**: User watches the solution play out with playback controls (play, pause, step forward/back, reset).

**Independent Test**: A user can load a solution, play it with auto-progression, pause mid-way, step through moves individually, and reset to the start.

**Parallel Execution**: T030, T031 can be done in parallel.

- [X] T030 [P] [US3] Implement Playback controls in src/js/display/Playback.js: play (0.5s intervals), pause, step forward, step backward, reset to initial state, toggle play/pause button per FR-012 and FR-013
- [X] T031 [P] [US3] Implement solution display rendering in src/js/display/Renderer.js: render player sprite and box sprites on grid, update cells on each playback step, render initial puzzle state and each intermediate GameState per data-model.md GameState
- [X] T032 [US3] Wire solution display view in src/js/app.js: transition from builder to solution display after solve, add "return to builder" navigation per FR-017, display move count and solution status
- [X] T033 [US3] Add touch-friendly playback controls: min 44px tall buttons, adequate spacing to prevent accidental taps, no hover-dependent interactions per research.md Decision 7

## Phase 6: US4 — Manage Saved Layouts (P3)

**Goal**: User can name, save, and load puzzle layouts with persistent storage.

**Independent Test**: A user can save a layout with a name, reload the page, and load that saved layout back into the builder.

- [X] T034 Implement LayoutStore in src/js/storage/LayoutStore.js: save layout with user-assigned name, load saved layouts from localStorage key 'boxOnSpot:savedLayouts' per data-model.md SavedLayout
- [X] T035 Implement save layout UI: name input field, save button, saved layouts list in index.html, load button for each saved entry
- [X] T036 Implement load layout flow: restore grid state from SavedLayout (gridSize, grid, playerStart, boxStarts, boxEnds), re-render grid, update validation panel
- [X] T037 Implement layout metadata: generate UUID/timestamp-based id, set createdAt/updatedAt timestamps per data-model.md Layout
- [X] T038 [US4] Verify save/load fidelity: create a layout, save it, load it, and programmatically verify all grid cells, playerStart, boxStarts, and boxEnds match the original with 100% fidelity per SC-004

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T039 Add edge case handling: zero boxes (trivial solution), grid shrinks discarding out-of-bounds tiles, tile preservation on grid resize per spec.md Edge Cases
- [X] T040 Add responsive design refinements: phone layout (320px+), tablet layout (768px+), ensure all tap targets ≥44px per quickstart.md Touch Device Testing Checklist
- [X] T041 Implement error boundaries: graceful handling of localStorage quota exceeded, invalid saved layout data recovery per data-model.md SavedLayout
- [X] T042 Add performance monitoring: track solver search time, state count, solution move count for debugging per data-model.md Solution.searchedStates
- [X] T043 Add accessibility improvements: keyboard navigation for palette, ARIA labels for grid cells, focus indicators for touch device fallback
- [X] T044 Implement solver performance validation: test BFS completes within 30 seconds for 20x20 grid with 10 boxes; verify 100,000 state limit enforcement per SC-002 and FR-019
- [X] T045 Verify grid resize performance: expand from 15x15 to 50x50 and shrink back; verify operation completes instantly (<10ms) with no visual glitches or data loss per SC-005
- [X] T046 Document UX validation approach for SC-001 (5-min layout creation) and SC-003 (95% playback success): define test protocol, success criteria, and manual testing checklist

---

## Dependencies — User Story Completion Order

```
Phase 1 (Setup) → Phase 2 (Foundational) → Phase 3 (US1) ─┐
Phase 1 (Setup) → Phase 2 (Foundational) → Phase 4 (US2) ─┤→ MVP Complete
Phase 4 (US2) → Phase 5 (US3) ─────────────────────────────┘
Phase 1 (Setup) → Phase 2 (Foundational) → Phase 6 (US4) ─┘
```

- **US1 and US2** can proceed in parallel after Phase 2 (both are P1 priority)
- **US3** depends on US2 (requires a computed solution to display)
- **US4** is independent of US1-US3 (can be done anytime after Phase 2)

## Parallel Execution Examples

### Phase 2 (Foundational) — 8 parallel tasks:
T008, T009, T010, T011, T012, T013, T014, T015, T016

### US1 (Layout Builder) — 5 parallel tasks:
T017, T018, T020, T021, T024 (T019 depends on T017 for grid data)

### US2 (Solver) — 3 parallel tasks:
T025, T026, T027 (T028/T029 depend on T015/T025)

### US3 (Playback) — 2 parallel tasks:
T030, T031

---

## Data Model Citation Index

| Constrained Field | Cited In Task |
|---|---|
| GridCell.type (TileType enum) | T008 |
| GridCell.explicit (boolean) | T017 |
| Layout.gridSize (min 5x5, max 50x50) | T009, T017 |
| Layout.playerStart (exactly one) | T009, T015 |
| Layout.boxStarts (at least one) | T009, T015 |
| Layout.boxEnds (equal count to boxStarts) | T009, T015 |
| Layout.history (undo/redo ≥50 levels) | T014 |
| LayoutSnapshot (undo/redo snapshot) | T014 |
| GameState.boxes (sorted lexicographically) | T010 |
| Solution (layoutId, moves, states, solved, searchedStates) | T012 |
| Move (direction, from, to, pushedBox, boxTo) | T011 |
| SavedLayout (localStorage key 'boxOnSpot:savedLayouts') | T013 |

## Task Summary

| Metric | Count |
|---|---|
| **Total Tasks** | 46 |
| **Phase 1: Setup** | 7 |
| **Phase 2: Foundational** | 9 |
| **Phase 3: US1 (Design Layout)** | 8 |
| **Phase 4: US2 (Solve Puzzle)** | 5 |
| **Phase 5: US3 (Explore Solution)** | 4 |
| **Phase 6: US4 (Manage Layouts)** | 5 |
| **Phase 7: Polish** | 8 |

## Suggested MVP Scope

**US1 + US2** deliver the core value proposition:
- A user can design a puzzle layout with a 15x15 grid, place tiles via palette, see real-time validation, and submit.
- The BFS solver computes an optimal solution and displays it.
- This covers the essential flow: create → solve → see answer.

US3 (playback) and US4 (save/load) enhance the experience but are not required for the core solve-and-display loop.
