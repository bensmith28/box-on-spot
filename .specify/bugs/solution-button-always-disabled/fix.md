# Bug Fix: Solution button always disabled in builder view

- **Slug**: solution-button-always-disabled
- **Fixed**: 2026-12-01
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

Fixed the "Solution" button (`#btn-solution`) being unconditionally disabled in builder view. The button now enables when a cached solution exists for the current layout, allowing users to view or replay cached solutions without re-submitting the layout.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `src/js/app.js` | modified | Replaced unconditional `btnSolution.disabled = view === 'builder'` with cache-aware logic in `switchView()` |
| `tests/unit/switch-view.test.js` | added | New test file with 4 tests covering button state logic |

## Diff Highlights

**Before** (`src/js/app.js:418`):
```js
btnSolution.disabled = view === 'builder';
```

**After**:
```js
if (view === 'builder') {
  const currentLayout = gridBuilder?.layout;
  const hasCached = currentLayout?.id ? solutionCache.has(currentLayout.id) : false;
  btnSolution.disabled = !hasCached;
} else {
  btnSolution.disabled = false;
}
```

## Tests Added or Updated

- `tests/unit/switch-view.test.js` — 4 new tests:
  - `should enable the button when a cached solution exists for the current layout` — verifies cache-aware logic enables the button
  - `should disable the button when no cached solution exists` — verifies the button stays disabled without a cache hit
  - `should disable the button when there is no current layout` — verifies the button is disabled when no layout is loaded
  - `should always enable the button in solution view` — verifies the button is enabled when in solution view

## Local Verification

- `npm run build` → ✓ built successfully (244ms)
- `npm test` → ✓ 132 tests passed (128 original + 4 new)

## Deviations from Assessment

None. The fix matches the preferred remediation from the assessment exactly.

## Follow-ups

- Consider whether the Solution button should be re-disabled if the user modifies the layout in the builder after a cached solution exists (the current cache key is layout ID only, not layout content hash — noted as an open question in the assessment).
- Consider adding a visual indicator (icon or label change) when a cached solution is available, as noted in the assessment's open questions.
