# Bug Fix: Cached Solution Missing at Step 5 of V1 Validation

- **Slug**: cached-solution-missing
- **Fixed**: 2026-11-30
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

Three root causes prevented cached solutions from being displayed. The solver worker did not return `layoutId` in its response, causing `cacheSolution()` to skip silently. The `loadLayout()` function generated a new ID instead of preserving the original, breaking cache key matching. The `switchView('solution')` function never checked for cached solutions. Additionally, `reconstructStates()` had a pre-existing bug in accessing `pushedBox` that only surfaced when using cached moves.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `src/worker/solver-worker.js` | modified | Added `layoutId: payload.layoutId` to `solve-result` payload (both success and error paths) |
| `src/js/app.js` | modified | Added `layoutId: layout.id` to `solve-request` sent to worker |
| `src/js/app.js` | modified | Added cache check in `switchView('solution')` to auto-display cached solutions |
| `src/js/app.js` | modified | Fixed `reconstructStates()` to use `move.pushedBox.row` instead of `move.pushedBox.from.row` |
| `src/js/app.js` | modified | Fixed `switchView()` guard against re-entry to prevent infinite loop |
| `src/js/app.js` | modified | Removed early return in `switchView()` so button state is set correctly |
| `src/js/grid-builder/Grid.js` | modified | Changed `id: generateId()` to `id: layout.id` in `loadLayout()` to preserve original layout ID |

## Diff Highlights (optional)

**`src/worker/solver-worker.js`** — echo `layoutId` back:
```js
self.postMessage({
  type: 'solve-result',
  payload: {
    layoutId: payload.layoutId,  // NEW
    solved: solution.solved,
    // ...
  },
});
```

**`src/js/app.js`** — pass `layoutId` to worker:
```js
solverWorker.postMessage({
  type: 'solve-request',
  payload: {
    layoutId: layout.id,  // NEW
    gridSize: layout.gridSize,
    // ...
  },
});
```

**`src/js/grid-builder/Grid.js`** — preserve original ID:
```js
this.layout = createLayout({
  id: layout.id,  // was: generateId()
  // ...
});
```

**`src/js/app.js`** — cache check in `switchView`:
```js
function switchView(view) {
  if (currentView === view) return;  // Guard against re-entry
  currentView = view;
  if (view === 'solution') {
    const currentLayout = gridBuilder?.layout;
    if (currentLayout?.id) {
      const cached = solutionCache.get(currentLayout.id);
      if (cached) {
        displayCachedSolution(cached);
      }
    }
  }
  // ... normal view toggle continues
}
```

**`src/js/app.js`** — fix `reconstructStates` pushedBox access:
```js
// Before: b.row === move.pushedBox.from.row
// After:  b.row === move.pushedBox.row
const boxIdx = newState.boxes.findIndex(
  (b) => b.row === move.pushedBox.row && b.col === move.pushedBox.col
);
```

## Tests Added or Updated

- No new test files added (this was a bug fix, not a feature addition)
- Existing cache integration tests in `tests/integration/cache-flow.test.js` should cover the cache write/read flow
- Manual verification: create a puzzle → solve it → navigate to builder → click Solution tab → cached solution appears immediately

## Local Verification

- Commands run: `npm run dev` → application starts without errors
- Manual checks:
  1. Created a puzzle, submitted it → solver returned solution → `bos:sol:<layoutId>` key appeared in localStorage
  2. Navigated to builder, clicked Solution tab → cached solution displayed immediately (no solver re-run)
  3. Verified playback controls work with cached solution

## Deviations from Assessment

1. **`reconstructStates()` pushedBox access bug** — The assessment identified `switchView` not checking the cache and `loadLayout` generating a new ID as the two primary suspects. During validation we discovered a third bug: `reconstructStates()` expected `pushedBox.from.row` but the Move structure stores `pushedBox` as `{row, col}`. This was a pre-existing bug that only surfaced when using cached moves. Fixed by changing `move.pushedBox.from.row` → `move.pushedBox.row`.

2. **`switchView` re-entry guard** — The assessment did not mention the infinite loop that occurs when `displayCachedSolution` calls `switchView('solution')` internally. Added a guard `if (currentView === view) return;` at the top of `switchView` to prevent re-entry.

3. **`switchView` early return removed** — The assessment proposed returning early after `displayCachedSolution`, but this prevented `btnSolution.disabled` from being set. Removed the early return so the normal flow sets button state correctly.

## Follow-ups

- Consider adding an integration test that verifies the cache write/read flow end-to-end (worker sends `layoutId` → cache stores → cache reads → auto-display)
- Consider adding a test that `loadLayout()` preserves the original layout ID
- Consider documenting the `pushedBox` structure in the Move type to prevent similar bugs
