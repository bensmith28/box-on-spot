# Diagnostic Reproduction Guide

**Bug**: Cached solution replay — no visible tile types (walls, box start, box end)

## Setup

1. Build the app: `npm run build`
2. Start dev server: `npm run dev`
3. Open browser DevTools → Console (ensure "Log XML/HTML requests" and "Preserve log" are enabled)

## Test 1: Verify tiles are written to cache correctly

**Steps:**
1. Open the app in the browser
2. In the grid builder, place several wall tiles (use the wall palette button, click grid cells)
3. Place one box start tile and one box end tile
4. Place a player start tile
5. Click "Submit" — the solver will process the layout
6. Watch the console for the `🔍 cacheSolution() — tiles before set` group

**Expected output in console:**
```
🔍 cacheSolution() — tiles before set
  dimensions: { rows: 15, cols: 15 }
  tiles.length: 225
  tiles[0]: { row: 1, col: 1, type: 'wall' }  (or whatever is at that position)
  tiles[1]: { row: 1, col: 2, type: 'empty' }
  tiles[2]: { row: 1, col: 3, type: 'empty' }
  wall tiles count: <N>  (should match the number of walls you placed)
  wall tiles: [{ row: X, col: Y, type: 'wall' }, ...]
  box_start tiles count: 1
  box_end tiles count: 1
```

**If this test fails** (walls count is 0, or tiles[0] has `type: 'empty'` when you placed a wall):
→ The bug is in `cacheSolution()` — the tiles array is not capturing the correct tile types from the layout grid.

## Test 2: Verify tiles survive localStorage round-trip

**Steps:**
1. After solving (Test 1 passes), open DevTools → Application → Local Storage
2. Find the key `bos:sol:<layoutId>`
3. Click it and inspect the `layoutSnapshot.tiles` array
4. Check that `tiles[0]`, `tiles[1]`, etc. have correct `type` values

**Expected:**
- `tiles` is a flat array (length = rows × cols)
- Each element has `{ row, col, type }` with the correct tile type

**If this test fails:**
→ The bug is in `cache-storage.write()` or `JSON.stringify` — the data is corrupted during serialization.

## Test 3: Verify cache retrieval returns correct tiles

**Steps:**
1. Navigate away from the solution view (click "Builder")
2. Navigate back to the solution view (click "Solution")
3. Watch the console for this sequence:

```
🔍 switchView(solution) — checking cache for layoutId: layout_xxx
🔍 solutionCache.get() — looking for: layout_xxx
🔍 solutionCache.get() — FOUND in memory
  tiles.length: 225
  tiles[0]: { row: 1, col: 1, type: 'wall' }
  tiles[1]: { row: 1, col: 2, type: 'empty' }
🔍 displayCachedSolution() — before buildGridFromTiles
  cached.layoutSnapshot.tiles.length: 225
  cached.layoutSnapshot.tiles[0]: { row: 1, col: 1, type: 'wall' }
  cached.layoutSnapshot.tiles[1]: { row: 1, col: 2, type: 'empty' }
🔍 buildGridFromTiles()
  input tiles: [{ row: 1, col: 1, type: 'wall' }, ...]
  input tiles.length: 225
  input tiles[0]: { row: 1, col: 1, type: 'wall' }
  input tiles[1]: { row: 1, col: 2, type: 'empty' }
  dimensions: { rows: 15, cols: 15 }
  initial grid[0][0]: { type: 'empty' }
  placing tile: wall at (0,0)
  placing tile: empty at (0,1)
  ...
  result: 5 walls, 1 box_starts, 1 box_ends
🔍 displayCachedSolution() — after buildGridFromTiles
  grid.length (rows): 15
  grid[0].length (cols): 15
  grid[0][0]: { type: 'wall' }
  grid[0][1]: { type: 'empty' }
  grid[0][2]: { type: 'empty' }
  wall cells in grid: 5
  box_start cells in grid: 1
  box_end cells in grid: 1
🔍 Renderer: cell[0][0] type="wall" gridCell= { type: 'wall' }
🔍 Renderer: cell[0][1] type="empty" gridCell= { type: 'empty' }
🔍 Renderer: cell[0][2] type="empty" gridCell= { type: 'empty' }
```

**If this test fails at any step**, the log will show exactly where data is lost:
- `solutionCache.get() — NOT FOUND in memory` → cache lookup failed (wrong layoutId?)
- `tiles[0]` has `type: 'empty'` → data was corrupted in the cache
- `result: 0 walls` → `buildGridFromTiles` didn't place any tiles
- `grid[0][0]` still `{ type: 'empty' }` → `buildGridFromTiles` didn't modify the grid
- `cell[0][0] type="empty"` → `Renderer` read the wrong type from the grid

## Test 4: Verify DOM elements have correct data-type attributes

**Steps:**
1. After the cached solution renders, open DevTools → Elements (Inspector)
2. Find `#solution-grid-container`
3. Inspect the first few `<div class="grid-cell">` elements
4. Check their `data-type` attribute

**Expected:**
- Cells where walls were placed: `data-type="wall"`
- Cells where box_start was placed: `data-type="box_start"`
- Cells where box_end was placed: `data-type="box_end"`
- Other cells: `data-type="empty"`

**If `data-type` is wrong** (all say "empty"):
→ The Renderer received a grid with all `{ type: 'empty' }` cells. Go back to Test 3.

**If `data-type` is correct but tiles are still not visible:**
→ The CSS selectors don't match. Check that `.grid-cell[data-type="wall"]` etc. rules exist and are not overridden.

## Test 5: Verify CSS selectors match

**Steps:**
1. In DevTools Elements, right-click a cell that has `data-type="wall"`
2. Select "Inspect"
3. In the Styles panel, look for `background-color` rules applied to `.grid-cell[data-type="wall"]`
4. Check the computed background color

**Expected:**
- `background-color: rgb(74, 55, 40)` (the `--color-wall` value)

**If no background-color rule matches:**
→ The CSS selector is not being applied. Check for specificity issues or missing rules.

## Test 6: Verify the same layout renders correctly in the builder (not cached)

**Steps:**
1. Go back to the builder view
2. The grid should show all walls, box start, box end tiles correctly
3. If the builder also shows no tiles, the bug is in the **grid builder**, not the cache

**If builder works but cached replay doesn't:**
→ The bug is in the caching/display pipeline. Focus on Tests 2-5.

**If builder also shows no tiles:**
→ The bug is in `cacheSolution()` (Test 1 will show walls count = 0) or in the builder's rendering path.

## Quick diagnosis summary

| Symptom | Likely cause |
|---------|-------------|
| `wall tiles count: 0` in Test 1 | `cacheSolution()` not reading tile types from grid |
| `tiles[0].type` is `'empty'` in Test 1 | Grid cells have wrong type, or `cacheSolution` reads wrong field |
| `NOT FOUND in memory` in Test 3 | Wrong `layoutId` used for cache lookup |
| `tiles[0]` correct in cache but `result: 0 walls` in Test 3 | `buildGridFromTiles` not placing tiles (row/col issue?) |
| `result: 5 walls` but `grid[0][0]` still empty in Test 3 | `buildGridFromTiles` overwrites or doesn't modify grid |
| `cell[0][0] type="empty"` in Test 3 but grid has walls | Renderer reads wrong field from grid cells |
| `data-type="wall"` in DOM but invisible | CSS not matching (typo in selector, specificity) |
