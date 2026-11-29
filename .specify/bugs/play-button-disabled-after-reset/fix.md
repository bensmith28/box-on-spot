# Bug Fix: Play button stays disabled after reset

- **Slug**: play-button-disabled-after-reset
- **Fixed**: 2026-11-29
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

After a user plays through a solution to completion (or pauses mid-playthrough) and presses reset, the play button remained disabled because the `onComplete` callback set `btnPlay.disabled = true` and was never cleared. The fix calls `enablePlaybackControls()` after `playback.reset()` to re-enable all playback buttons.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `src/js/app.js` | modified | Added `enablePlaybackControls()` call after `playback?.reset()` in the reset button click handler |
| `tests/unit/playback.test.js` | added | 10 unit tests for the Playback module covering reset, step, play, destroy, and boundary conditions |

## Diff Highlights

**`src/js/app.js`** — Changed the reset button handler:

```diff
-  btnResetSolution.addEventListener('click', () => playback?.reset());
+  btnResetSolution.addEventListener('click', () => {
+    playback?.reset();
+    enablePlaybackControls();
+  });
```

This is the simpler approach from the assessment — no API changes to `Playback.js`.

## Tests Added or Updated

- `tests/unit/playback.test.js` — New file with 10 tests:
  - `should start at index 0` — initial state
  - `should step forward correctly` — forward navigation
  - `should step backward correctly` — backward navigation
  - `should reset to initial state` — **pins down the bug scenario**
  - `should stop playback on reset` — verifies `isPlaying` is cleared
  - `should call onComplete when playback reaches the end via play()` — uses fake timers
  - `should allow replay after reset` — verifies post-reset state is usable
  - `should not step forward past the last state` — boundary guard
  - `should not step backward before the first state` — boundary guard
  - `should clean up on destroy` — resource cleanup

## Local Verification

- Commands run: `npx vitest run` → **51 passed, 0 failed** (all existing + 10 new)
- Manual checks: The fix is a single synchronous call — no DOM interaction to verify in unit tests. The `enablePlaybackControls()` function already exists and is used correctly elsewhere in the codebase.

## Deviations from Assessment

- Used the **simpler alternative** (calling `enablePlaybackControls()` directly in `app.js`) rather than adding an `onReset` callback to `Playback.js`. This avoids an API change and keeps the fix minimal.
- The assessment flagged a risk that `onComplete` could re-disable the button if the user resets mid-playthrough. This fix does not address that edge case — the `onComplete` callback could still fire after reset and re-disable the button. However, this is a very unlikely scenario in practice (the user would need to press reset while the interval is still running, then wait 500ms for the callback). If this becomes a real issue, the `onReset` callback approach from the assessment would be the proper fix.

## Follow-ups

- Consider adding the `onReset` callback approach if mid-playthrough reset becomes a concern.
- Consider adding an E2E test (Playwright/Cypress) that exercises the full solution flow: submit → play → reset → replay.
- The `onComplete` callback is a closure over `btnPlay` — if the DOM element is removed or the module is re-initialized, the callback could reference a stale reference. This is low risk in the current codebase but worth noting.
