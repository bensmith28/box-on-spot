# Bug Assessment: Cached Solution Missing at Step 5 of V1 Validation

- **Slug**: cached-solution-missing
- **Created**: 2026-11-30
- **Source**: pasted text
- **Verdict**: likely valid, needs reproduction
- **Severity**: medium

## Report (verbatim or summarized)

User is running V1 of `specs/002-solution-caching/quickstart.md` ("Cached Solution Auto-Display"). At Step 5 — after creating a puzzle, solving it, navigating away, then navigating back to the solution playback view — the cached solution is not displayed and the solver runs again instead.

**Expected**: The solution appears immediately without solver recomputation (<100ms).
**Actual**: The solver runs again.

## Symptom

When navigating back to the solution playback view after having previously solved and cached a layout, the cached solution is not auto-displayed. Instead, the solver is triggered again, defeating the purpose of the caching feature.

## Reproduction

1. Create a valid puzzle layout (any size with at least 1 box)
2. Submit the layout and wait for the solver to return a solution
3. Navigate away from the solution playback view (e.g., back to builder)
4. Navigate back to the solution playback view
5. Observe whether the cached solution appears or the solver runs again

**Note**: The exact navigation path matters. The quickstart says "Navigate back to the layout builder, then navigate back to the solution playback view." This could mean clicking the "Solution" tab, or clicking a saved layout.

## Suspected Code Paths

- `src/js/app.js:465` — `loadLayout(id)` checks for cached solution only when loading a saved layout, not when switching views
- `src/js/app.js:390` — `switchView('solution')` toggles visibility but does NOT check the cache
- `src/js/app.js:100` — `btnSolution.addEventListener('click', () => switchView('solution'))` — clicking the Solution tab just switches the view with no cache check
- `src/js/app.js:476` — `restoreCachedSolution(saved)` is only called from `loadLayout()`, which is triggered when loading a saved layout from the list
- `src/js/grid-builder/Grid.js:204` — `loadLayout()` generates a **new** `id` via `generateId()` instead of preserving the original layout ID
- `src/js/cache/solution-cache.js:98` — `get(layoutId)` looks up by layout ID; if the ID changes, the cache miss is expected

## Root Cause Hypothesis

**Confidence: medium**

There are two likely contributing issues:

1. **`switchView('solution')` does not check for a cached solution.** When the user clicks the "Solution" tab (btnSolution) to navigate back to the playback view, the code at `app.js:100` simply toggles view visibility. It never calls `restoreCachedSolution()` or `displayCachedSolution()`. The cached solution check only happens inside `loadLayout()` (line 476), which is called when loading a saved layout from the saved-layouts list — not when switching tabs.

2. **`loadLayout()` generates a new layout ID.** At `Grid.js:207`, `loadLayout()` calls `generateId()` to create a brand-new ID for the layout, discarding the original ID. This means even when `restoreCachedSolution(saved)` is called with the saved layout's data, the `saved.id` may not match the `layoutId` stored in the cache (which was set from the original layout's ID during `cacheSolution()`). The cache lookup at `solutionCache.get(saved.id)` would fail because `saved.id` is a freshly generated ID, not the original one.

Issue #1 is the primary suspect — the navigation path described in V1 (builder → solution tab) never triggers a cache lookup. Issue #2 is a secondary bug that could also cause cache misses when loading saved layouts.

## Proposed Remediation

**Preferred**:
1. In `switchView('solution')` (app.js:390), add a check for a cached solution for the current layout. If one exists, call `displayCachedSolution()` to auto-display it. This requires tracking which layout is currently loaded in the builder.
2. Fix `loadLayout()` in `Grid.js:204-216` to preserve the original layout ID when loading a saved layout, instead of generating a new one. The `id` field should be taken from the loaded layout object (`layout.id`), not from `generateId()`.

**Alternatives**:
- Add a cache check to the `btnSolution` click handler directly (app.js:100), rather than in `switchView()`. This is more targeted but couples the view switch to cache logic.
- Store the original layout ID in a separate field (e.g., `originalId`) when saving, so `loadLayout()` can pass it through. This avoids changing the ID generation but adds schema complexity.

**Files likely to change**:
- `src/js/app.js` — add cache check to view switching or Solution tab click handler
- `src/js/grid-builder/Grid.js` — preserve original layout ID in `loadLayout()`

**Tests to add or update**:
- Unit test: `loadLayout()` preserves the original layout ID
- Integration test: navigating from builder to solution view auto-displays cached solution
- Integration test: clicking the Solution tab when a layout is loaded checks the cache

## Risks & Considerations

- If `switchView('solution')` is called from multiple places, adding cache logic there could trigger unintended side effects. Consider whether the cache check belongs on the click handler instead.
- The `loadLayout()` ID fix may affect undo/redo tracking or other code that depends on the ID being stable. Verify all consumers of `layout.id`.
- The cache key derivation in `cache-key.js` uses `layoutId` directly — if the ID changes between cache-write and cache-read, the lookup will fail. This is the core of the bug.

## Open Questions

- [NEEDS CLARIFICATION]: Which exact navigation path triggers the bug? Clicking the "Solution" tab, or loading a saved layout from the list? The V1 steps say "navigate back to the solution playback view" which could mean either.
- [NEEDS CLARIFICATION]: Is the cached solution actually present in localStorage (`bos:sol:<layoutId>`), or was it never written? The `cacheSolution()` path at app.js:295 should write it after solving.
- [NEEDS CLARIFICATION]: Does the bug occur for unsaved layouts (created fresh) or only for saved layouts? Issue #2 (ID regeneration) only affects saved layouts.
