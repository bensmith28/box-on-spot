# Bug Assessment: Cached Solution Replay Missing Layout Tiles (Walls, Box Start, Box End)

- **Slug**: cached-solution-missing-tiles
- **Created**: 2026-11-30
- **Source**: pasted text
- **Verdict**: likely valid, needs reproduction
- **Severity**: high

## Report (verbatim or summarized)

When replaying a cached solution to a saved layout (per V3 of `specs/002-solution-caching/quickstart.md`), the replay does not show any of the walls, box start, or box end tiles that the layout should have. The player icon and box icons are present, and the movements are correct, but the tiles should also be visible.

## Symptom

During cached solution replay, the grid container shows only the player sprite and box sprites (with correct movement) on an otherwise empty grid. All layout tiles — walls (`wall`), box start positions (`box_start`), and box end/goal positions (`box_end`) — are missing. The grid appears blank except for the animated sprites.

## Reproduction

1. Create a puzzle layout with walls, a box start tile, and a box end tile in the grid builder.
2. Solve the layout (solver returns a valid solution).
3. Save the layout.
4. Navigate away from the solution view (e.g., back to the builder).
5. Re-open or reload the saved layout.
6. Trigger the cached solution display (via "Solution" tab or auto-load).
7. Observe the playback: player and box icons animate correctly, but no walls, no box start markers, no box end/goal markers are visible on the grid.

## Suspected Code Paths

- `src/js/app.js:635-643` — `displayCachedSolution()` initial render: constructs grid from `cached.layoutSnapshot.tiles` but **never populates** the grid cells with actual tile data. Every cell is `{ type: 'empty' }`.
- `src/js/app.js:659-667` — `displayCachedSolution()` playback `onUpdate` callback: same broken grid reconstruction inside the playback update function.
- `src/js/display/Renderer.js:32-83` — `render()` reads `gridCell.type` from the grid array to set `cell.dataset.type`. Since every cell is `{ type: 'empty' }`, no tile styling is applied.

## Root Cause Hypothesis

**Confidence: high**

In `displayCachedSolution()` (app.js), the grid is reconstructed from the cached `layoutSnapshot.tiles` flat array, but the reconstruction logic is broken:

```javascript
// app.js:635-639 — initial render
solutionRenderer.render(
  cached.layoutSnapshot.tiles.map((tile) => {
    const row = Array(cached.layoutSnapshot.dimensions.cols).fill({ type: 'empty' });
    return row;
  }),
  cached.layoutSnapshot.playerStart,
  cached.layoutSnapshot.boxStarts,
  cached.layoutSnapshot.boxEnds
);
```

This code maps over `tiles` (a flat array of `{ row, col, type }` objects) and for **each tile**, creates a new row array filled with `{ type: 'empty' }` objects. The actual tile data (`tile.type`, `tile.row`, `tile.col`) is **discarded entirely**. The result is a 2D grid where every cell has `type: 'empty'`.

The same broken pattern appears in the playback `onUpdate` callback at line 659-667.

The Renderer then iterates the grid, reads `gridCell.type` as `'empty'` for every cell, and sets `cell.dataset.type = 'empty'`. No CSS styles match for wall/box_start/box_end, so those tiles are invisible.

Player and box sprites show because they are applied as **overlays** via `cell.dataset.sprite` (Renderer.js:56-62), which is computed from the separately-passed `playerPos`, `boxPositions`, and `boxEndPositions` — not from the grid cell data. That is why sprites work but tiles do not.

## Proposed Remediation

**Preferred**:
1. Fix the grid reconstruction in `displayCachedSolution()` to properly populate the 2D grid array with tile data from `cached.layoutSnapshot.tiles`. The tiles array contains `{ row, col, type }` entries (1-indexed per app.js:590-591). Build a grid of the correct dimensions, fill with `{ type: 'empty' }` defaults, then iterate the tiles array and place each tile at `(tile.row - 1, tile.col - 1)` (converting from 1-indexed to 0-indexed).
2. Apply the same fix to both the initial render (line 635) and the playback `onUpdate` callback (line 659).

**Alternative**:
- Store the grid as a 2D array directly in `layoutSnapshot.grid` (instead of the flat `tiles` array) when caching. This avoids reconstruction entirely but changes the cached data schema.

**Files likely to change**:
- `src/js/app.js` — fix grid reconstruction in `displayCachedSolution()` (lines 635-643 and 659-667)
- `src/js/cache/solution-cache.js` — no changes needed (the `tiles` flat array format is fine; the bug is in consumption, not production)

**Tests to add or update**:
- Unit test: `displayCachedSolution()` renders a grid with correct tile types (wall, box_start, box_end) from a cached snapshot.
- Unit test: grid reconstruction from `layoutSnapshot.tiles` correctly maps 1-indexed `{ row, col, type }` entries into a 2D grid.
- Integration test: replaying a cached solution shows visible wall tiles, box start markers, and box end/goal markers on the grid.

## Risks & Considerations

- The `tiles` flat array uses 1-indexed `row`/`col` (set in `cacheSolution()` at app.js:590-591). The fix must account for this offset.
- If `cached.layoutSnapshot.tiles` is empty or malformed, the reconstruction should fall back gracefully (e.g., fill with empty cells) rather than crash.
- The fix is purely in the display layer; no cache schema or storage changes are needed.
- This bug affects all cached solution replays — not just saved layouts — since the same `displayCachedSolution()` path is used for both (app.js:402, 491, 654, 754).

## Open Questions

- [NEEDS CLARIFICATION]: Does the bug also affect the initial state render (before playback starts), or only during the playback animation? Both code paths (lines 635 and 659) appear to have the same bug.
- [NEEDS CLARIFICATION]: Is the `tiles` array in the cached snapshot populated correctly? Need to verify that `cacheSolution()` (app.js:567-595) writes the tile data with correct `type` values.
