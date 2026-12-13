# Bug Assessment: Solution button always disabled in builder view

- **Slug**: solution-button-always-disabled
- **Created**: 2026-12-01
- **Source**: GitHub issue bensmith28/box-on-spot#5
- **Verdict**: valid
- **Severity**: medium

## Report (verbatim or summarized)

**Source**: [GitHub Issue #5](https://github.com/bensmith28/box-on-spot/issues/5)

> When the current layout in the builder matches a cached solution, the the solution button should be enabled. This should occur when either of:
> 1. A user has navigated back to the builder after solving a puzzle, but has not yet made any edits
> 2. A user has loaded a saved layout that has a matching solution in the cache
>
> As currently written, the element seems to always render as disabled like:
> ```html
> <button id="btn-solution" class="nav-btn" aria-label="Solution Display" disabled="">Solution</button>
> ```

## Symptom

The "Solution" button (`#btn-solution`) is always disabled when the user is in the builder view, even when a cached solution exists for the current layout. The button should be enabled to allow the user to view or replay a cached solution without needing to re-submit the layout to the solver.

## Reproduction

1. Solve a puzzle in the builder to generate a cached solution.
2. Navigate back to the builder view (click the "Builder" tab).
3. Observe that the "Solution" button remains disabled.
4. Alternatively, load a saved layout that has a cached solution, and observe the same behavior.

## Suspected Code Paths

- `src/js/app.js:418` — `btnSolution.disabled = view === 'builder';` — This is the root cause. It unconditionally disables the Solution button whenever the current view is 'builder', with no check for cached solutions.
- `src/js/app.js:392-419` — `switchView()` function — The function that toggles views and sets the disabled state. It checks for cached solutions when switching *to* the solution view (line 402), but never considers cached solutions when disabling the button in the builder view.
- `src/js/cache/solution-cache.js:236` — `has(layoutId)` — The cache provides a `has()` method that could be used to check for cached solutions.

## Root Cause Hypothesis

**Confidence: high**

The bug is a straightforward logic oversight. In `switchView()` (line 418), the disabled state of `btnSolution` is set purely based on the current view: `btnSolution.disabled = view === 'builder'`. This means the button is always disabled in builder view, regardless of whether a cached solution exists for the current layout.

The code correctly checks for cached solutions when switching *to* the solution view (lines 398-409), but it never considers whether a cached solution exists when determining the button's enabled state in the builder view. The intended behavior — enabling the button when a cached solution is available — was never implemented.

## Proposed Remediation

**Preferred**: Modify the `switchView()` function to check for a cached solution when the view is 'builder', and only disable the button if no cached solution exists.

In `src/js/app.js`, replace line 418:
```js
btnSolution.disabled = view === 'builder';
```
with logic that checks the cache:
```js
if (view === 'builder') {
  const currentLayout = gridBuilder?.layout;
  const hasCached = currentLayout?.id ? solutionCache.has(currentLayout.id) : false;
  btnSolution.disabled = !hasCached;
} else {
  btnSolution.disabled = false;
}
```

This enables the Solution button in builder view whenever a cached solution exists for the current layout, and keeps it enabled in solution view.

**Alternatives**:
- **Separate function**: Extract the button-enabled logic into a dedicated `updateSolutionButtonState()` function called from `switchView()`, `loadLayout()`, and any other place where the button state might need to change. This is more maintainable if more buttons need similar logic later.
- **Watch-based approach**: Use a reactive pattern (e.g., a mutation observer or custom event) to update the button state whenever the cache or layout changes. This is over-engineered for the current scope.

**Files likely to change**:
- `src/js/app.js` — The `switchView()` function (line 418) needs modification. Potentially a new helper function.

**Tests to add or update**:
- Unit test for `switchView()` that verifies `btnSolution.disabled` is `false` when a cached solution exists for the current layout and the view is 'builder'.
- Unit test for `switchView()` that verifies `btnSolution.disabled` is `true` when no cached solution exists and the view is 'builder'.
- Integration test: solve a puzzle, navigate to builder, verify Solution button is enabled; navigate to solution, verify it remains enabled.

## Risks & Considerations

- **No API breakage**: This change only affects UI state, not any public API or data format.
- **Cache dependency**: The fix depends on `solutionCache.has()` being available and correctly reflecting the cache state. The `has()` method already exists and is simple (`entries.has(layoutId)`), so this is low risk.
- **Edge case — layout changes**: If the user modifies the layout in the builder after a solution was cached, the cached solution is no longer valid. The current issue description implies the button should only be enabled when the *current* layout matches a cached solution, which it does (by layout ID). However, if the layout content changes but the ID stays the same, the cached solution would still be displayed (which may be the intended behavior — the cache key is layout ID, not layout content). This is a pre-existing design question, not introduced by this fix.
- **Accessibility**: The button's `disabled` attribute affects screen reader behavior. Enabling it when a cached solution exists is the correct accessibility outcome.

## Open Questions

- [NEEDS CLARIFICATION: Should the Solution button be re-disabled if the user modifies the layout in the builder after a cached solution exists? The current cache key is layout ID only, not layout content hash.]
- [NEEDS CLARIFICATION: Does the user expect the button to show a visual indicator (e.g., a different icon or label) when a cached solution is available, rather than just being enabled?]
