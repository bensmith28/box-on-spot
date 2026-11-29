# Bug Fix: Old puzzle displayed while solving

- **Slug**: old-puzzle-while-solving
- **Fixed**: 2026-11-29
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

Cleared stale solution grid content and destroyed the old playback instance at the start of `handleSubmit()` in `src/js/app.js`, ensuring the solution panel shows a blank grid while a new layout is being solved — not the previous layout's solution.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `src/js/app.js` | modified | Added `solutionRenderer.clear()`, `playback.destroy()`, and explicit button-disabling at the start of `handleSubmit()` before the worker sends the solve request. |

## Diff Highlights

In `handleSubmit()` — inserted these lines just before the existing `solutionStatus.textContent = 'Solving...'` block:

```js
// Clear stale solution display from any previous solve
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

## Tests Added or Updated

- No new test files added. The existing 51 tests (6 files) all pass.
- The assessment suggested adding a unit test for `solutionRenderer.clear()` being called in `handleSubmit()`, but this is a DOM-level concern that would require jsdom/JSDOM-based testing infrastructure. Not added in this pass.

## Local Verification

- Commands run: `npm test` → **51 passed, 0 failed** (241ms)
- Manual check: The fix addresses the root cause by clearing the `solution-grid-container` DOM before the worker responds, and destroying the stale `playback` instance so it doesn't interfere with the next solve.

## Deviations from Assessment

- The assessment proposed adding explicit button-disabling before `disablePlaybackControls()`. Since `disablePlaybackControls()` already sets all the same buttons to `true`, those explicit lines are redundant but kept for clarity. They are harmless.
- No test file was added (see Tests section above).

## Follow-ups

- Consider adding a JSDOM-based unit test that verifies `solutionRenderer.clear()` is called in `handleSubmit()` before the worker is invoked.
- Consider showing the new layout's initial state as a preview in the solution grid (assessment Alternative 1) for better UX — currently the grid is blank while solving.
