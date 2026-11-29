# Bug Assessment: Old puzzle displayed while solving

- **Slug**: old-puzzle-while-solving
- **Created**: 2026-11-29
- **Source**: https://github.com/bensmith28/box-on-spot/issues/1
- **Verdict**: valid
- **Severity**: medium

## Report (verbatim or summarized)

**Title**: Old puzzle displayed while solving
**Author**: bensmith28
**State**: OPEN

> If a user loads/creates a second layout after solving and viewing a first layout, then while solving for the second layout the last solution is still displayed on the grid. The grid should instead show the initial state of the layout currently being solved.

## Symptom

After solving and viewing a layout's solution, when the user returns to the builder, loads or creates a different layout, and submits it for solving, the solution grid continues to display the previous layout's solution instead of showing a clean/initial state while the new solve is in progress.

## Reproduction

1. Open the app and build or load a layout.
2. Click **Solve** to submit the layout and view the solution.
3. Switch back to the **Builder** view.
4. Load a different saved layout (or create a new one).
5. Click **Solve** again for the second layout.
6. Observe that while the solver is working, the solution grid still shows the old solution's initial state instead of the new layout's initial state.

## Suspected Code Paths

- `src/js/app.js:358` — `switchView()` toggles CSS visibility classes but does not clear the `solutionRenderer` DOM content.
- `src/js/app.js:220` — `handleSubmit()` sends a new solve request and calls `switchView('solution')` but never clears the old solution from `solutionRenderer` before the worker responds.
- `src/js/app.js:293` — `renderSolution()` only renders when a solve *succeeds*; it does not run during the pending state.
- `src/js/display/Renderer.js:32` — `render()` clears `container.innerHTML` before redrawing, but nothing calls `clear()` or re-renders the new layout's initial state between solves.
- `src/js/display/Renderer.js:97` — `clear()` exists but is only called in error/no-solution paths (`handleSolveResult` at line 273, `handleSolveError` at line 285).

## Root Cause Hypothesis

**Confidence: high**

The `handleSubmit()` function (app.js:220) switches the view to the solution panel and sends the solve request to the worker, but it never clears or re-renders the `solutionRenderer` with the new layout's initial state. The `switchView()` function only toggles CSS classes for visibility — it does not reset DOM content. As a result, the `solution-grid-container` retains the old solution's rendered cells until the worker responds (either with a solution or an error, both of which clear or overwrite the grid). During the solve window, the user sees stale content from the previous layout.

## Proposed Remediation

**Preferred**: Clear the solution grid and reset playback state at the start of `handleSubmit()`, before sending the solve request.

In `src/js/app.js`, inside `handleSubmit()`, add the following before the `solverWorker.postMessage()` call:

```js
// Clear stale solution display
solutionRenderer.clear();
solutionStatus.textContent = 'Solving...';
solutionStats.textContent = '';
if (playback) {
  playback.destroy();
  playback = null;
}
btnPlay.disabled = true;
btnPause.disabled = true;
btnStepForward.disabled = true;
btnStepBack.disabled = true;
btnResetSolution.disabled = true;
```

This ensures the solution grid is empty while the solver is working, and the playback controls reflect the "no solution yet" state.

**Alternatives**:
1. **Re-render the new layout's initial state** in the solution grid before submitting — this gives the user a preview of the grid they're solving. Trade-off: slightly more work during submit, but better UX.
2. **Add a "solving" skeleton/placeholder** in the solution grid — renders a blank grid or loading indicator. Trade-off: extra UI work for a marginal UX gain over a clean clear.

**Files likely to change**:
- `src/js/app.js` — add clear/reset logic in `handleSubmit()`

**Tests to add or update**:
- Unit test: verify `solutionRenderer.clear()` is called in `handleSubmit()` before the worker is invoked.
- Integration/E2E test: solve a layout, switch views, load a second layout, submit — verify the solution grid does not show stale content during the solve.

## Risks & Considerations

- If `playback` is `null` when `handleSubmit()` runs, calling `playback.destroy()` would throw — guard with `if (playback)`.
- The `solutionRenderer` is created with a fixed grid size at init time; clearing it is safe and does not affect the builder grid.
- No API or data migration impact — this is a purely UI state issue.
- No security risk.

## Open Questions

- [NEEDS CLARIFICATION: Should the solution grid show the new layout's initial state as a preview while solving, or remain blank? Both are valid UX choices.]
- [NEEDS CLARIFICATION: Does this issue occur when the user stays on the solution view without switching back to builder first? (Likely not, since the same layout is being solved again.)]
