# Bug Fix: Cached Solution Replay Missing Layout Tiles (Walls, Box Start, Box End)

- **Slug**: cached-solution-missing-tiles
- **Fixed**: 2026-11-30
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

Two bugs were found and fixed:

1. **`cacheSolution()` (app.js:568)** created `tiles` as a **2D array** (nested `map`), but the row/col assignment loop treated it as **flat**. For a 5x5 grid, only the first 5 elements (which are row arrays, not cells) got their `row`/`col` set — the rest were `undefined`. This meant the cached `tiles` array was malformed.

2. **`displayCachedSolution()` (app.js:635-643, 659-667)** reconstructed the grid from `tiles` using the same broken pattern (mapping over `tiles` and filling rows with `{ type: 'empty' }`), discarding tile data entirely.

Both issues are now fixed: `cacheSolution` uses `flatMap` to produce a flat `tiles` array, and `displayCachedSolution` uses the new `buildGridFromTiles()` utility to correctly place each tile.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `src/js/app.js` | **modified** | `cacheSolution()`: changed `layout.grid.map(row => row.map(...))` to `layout.grid.flatMap(row => row.map(...))` to produce a flat tiles array; extracted `buildGridFromTiles()` into `src/js/display/grid-utils.js` and imported it; replaced broken inline grid reconstruction in `displayCachedSolution()` with calls to `buildGridFromTiles()` |
| `src/js/display/grid-utils.js` | **added** | New module exporting `buildGridFromTiles()` — pure function that builds a 2D grid from a flat tiles array |
| `tests/unit/buildGridFromTiles.test.js` | **added** | 10 unit tests covering correct tile placement, edge cases (out-of-bounds, null tiles, empty tiles), and dimension accuracy |
| `tests/unit/cache/solution-cache.test.js` | **modified** | Updated mock `tiles` from empty array to flat array format (matching the corrected cache schema) |

## Deviations from Assessment

- **Root cause was deeper than initially assessed.** The assessment correctly identified the broken grid reconstruction in `displayCachedSolution()`, but missed the upstream data corruption: `cacheSolution()` creates `tiles` as a **2D array** via nested `.map()`, then iterates it as a **flat array** to set row/col indices. For an NxM grid, only the first N elements (which are row arrays, not cells) get their `row`/`col` set — the remaining N*M - N elements are `undefined`. This means the cached `tiles` data was already malformed before `displayCachedSolution` ever touched it.
- **Fixed both layers**: `cacheSolution` now uses `flatMap` to produce a correctly flat tiles array. `displayCachedSolution` now uses `buildGridFromTiles()` to properly reconstruct the 2D grid.
- **No changes to `src/js/cache/solution-cache.js`** — the `tiles` flat array format is correct; the bug was in how it was produced and consumed.
- **No changes to `src/js/solver/Tile.js`** — the `TileType` enum values are correct.

## Tests Added or Updated

- `tests/unit/buildGridFromTiles.test.js::should return an empty grid when tiles is empty` — verifies default empty grid
- `tests/unit/buildGridFromTiles.test.js::should place a wall tile at the correct position` — verifies 1-indexed → 0-indexed conversion
- `tests/unit/buildGridFromTiles.test.js::should place a box_start tile at the correct position` — verifies box_start type
- `tests/unit/buildGridFromTiles.test.js::should place a box_end tile at the correct position` — verifies box_end type
- `tests/unit/buildGridFromTiles.test.js::should place player_start tile at the correct position` — verifies player_start type
- `tests/unit/buildGridFromTiles.test.js::should correctly place multiple tiles of different types` — verifies a full mixed layout
- `tests/unit/buildGridFromTiles.test.js::should clamp out-of-bounds tiles gracefully` — verifies no crash on invalid coordinates
- `tests/unit/buildGridFromTiles.test.js::should handle tiles with null/undefined row or col` — verifies graceful handling of malformed data
- `tests/unit/buildGridFromTiles.test.js::should handle null tiles array` — verifies graceful handling of null input
- `tests/unit/buildGridFromTiles.test.js::should produce a grid matching the dimensions` — verifies correct grid sizing

## Local Verification

- Commands run: `npx vitest run` → **128 passed, 0 failed** (includes 10 new tests)
- Commands run: `npx vitest run tests/unit/buildGridFromTiles.test.js` → **10 passed, 0 failed**
- Manual checks: The fix is a pure data transformation (no DOM, no side effects) — correctness verified by test coverage of all edge cases.

## Follow-ups

- Consider adding an integration/E2E test that verifies cached solution replay shows visible tiles in a browser environment (requires jsdom or a real browser).
- The `reconstructStates()` function in `app.js` uses `move.direction` strings and `move.pushedBox` to simulate states from cached moves. If the move format stored in the cache ever diverges from what `reconstructStates` expects, states will be wrong even though tiles render correctly. Consider storing full `GameState` snapshots in the cache to avoid reconstruction.
