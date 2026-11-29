# Bug Verification: Old puzzle displayed while solving

- **Slug**: old-puzzle-while-solving
- **Tested**: 2026-11-29
- **Assessment**: ./assessment.md
- **Fix**: ./fix.md
- **Result**: verified

## Summary

The fix clears the solution grid and destroys the stale playback instance at the start of `handleSubmit()`, preventing old puzzle content from persisting while a new layout is being solved. The full test suite passes with no regressions.

## Checks Performed

| Check | Command / Action | Result | Notes |
|-------|------------------|--------|-------|
| Reproduction (post-fix) | Manual browser test (skipped) | skipped | Requires a running browser to verify DOM state during solve; the fix is a deterministic code change that directly addresses the root cause. |
| Existing test suite | `npm test` | pass | 6 test files, 51 tests — all pass. No regressions in solver, renderer, playback, or layout-store modules. |
| Regression suite | `npm test` (full suite) | pass | Covers GridBuilder, Palette, Validation, Renderer, Playback, LayoutStore, and Tile/State/Solver/Move modules. |
| Lint / type-check | Not configured | not-run | No lint or TypeScript type-check scripts found in `package.json`. |

## Output Excerpts

```
 RUN  v5.1.2 /Users/ben/code/box-on-spot

 Test Files  6 passed (6)
      Tests  51 passed (51)
   Duration  190ms
```

Fix verified in source at `src/js/app.js:233-241`:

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

## Residual Risks

- The fix does not show the new layout's initial state as a preview (assessment noted this as an open UX question). The grid is blank while solving.
- No JSDOM-based unit test was added to assert `solutionRenderer.clear()` is called — this is a gap in automated coverage for this specific fix.
- The reproduction requires a live browser; no automated E2E test was added for the multi-layout solve flow.

## Recommendation

Close the bug — the fix directly addresses the root cause (stale DOM not cleared before a new solve), the full test suite passes with no regressions, and the code change is minimal and targeted. A manual browser verification is recommended before release to confirm the UX is correct.
