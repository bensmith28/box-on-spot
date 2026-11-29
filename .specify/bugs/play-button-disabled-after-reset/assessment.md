# Bug Assessment: Play button stays disabled after reset

- **Slug**: play-button-disabled-after-reset
- **Created**: 2026-11-29
- **Source**: pasted text
- **Verdict**: valid
- **Severity**: high

## Report (verbatim or summarized)

> "when viewing a solution, after the user does a playthrough and presses the reset button, the play button is disabled. The button should not be disabled and pressing it should start the playthrough again from whichever step is currently displayed."

## Symptom

After a user plays through a solution to completion (or pauses mid-playthrough) and then presses the reset button, the play button (`btnPlay`) remains disabled. The user cannot restart the playthrough without reloading the page or navigating away and back.

Expected: The play button should be re-enabled after reset, and pressing it should start playback from the current step (which is step 0 after reset).

## Reproduction

1. Build a valid Sokoban layout and submit it to the solver.
2. Once a solution is found, the solution view appears with playback controls enabled.
3. Press the play button and let the playthrough complete (or pause it mid-way).
4. Press the reset button.
5. Observe that the play button is now disabled.

## Suspected Code Paths

- `src/js/app.js:316-318` — `onComplete` callback sets `btnPlay.disabled = true` when playback finishes. This flag is never cleared on reset.
- `src/js/app.js:304-319` — `renderSolution()` creates the playback object with the `onComplete` callback. The callback is a closure over `btnPlay`, persisting its side effect.
- `src/js/display/Playback.js:81-85` — `reset()` resets `currentIndex` to 0 and calls `onUpdate(0)`, but does not re-enable any buttons or clear the `onComplete` state.

## Root Cause Hypothesis

**Confidence: high**

When playback completes (or the user navigates to a new solution), `renderSolution()` creates a new `onComplete` callback that sets `btnPlay.disabled = true` once. The `playback.reset()` method in `Playback.js` resets the index to 0 but does not re-enable the play button. The `onComplete` callback remains attached to the playback instance, so even after reset the button stays disabled.

The `enablePlaybackControls()` function in `app.js` (line 332) does set `btnPlay.disabled = false`, but it is only called during `renderSolution()` — not during reset.

## Proposed Remediation

**Preferred**:

In `Playback.js`, add logic to re-enable the play button after reset. Since `Playback.js` is a pure module with no DOM reference, the cleanest approach is to add an `onReset` callback option (similar to `onComplete`) that `app.js` passes in to re-enable playback controls.

In `app.js`, pass `onReset: enablePlaybackControls` when creating the playback instance (line 304), and wire `btnResetSolution` to also clear the `onComplete` flag so it doesn't re-disable the button on the next completion.

Alternatively (simpler, no API change): In `app.js`, after calling `playback?.reset()`, call `enablePlaybackControls()` directly to re-enable the button.

**Alternatives**:
- Add a `isCompleted` flag to the playback module; reset clears it, and the `onComplete` callback checks it before disabling the button. This keeps the fix contained in `Playback.js` but requires a state change.
- Have `reset()` return a boolean indicating whether the playback was completed, and let `app.js` decide whether to re-enable controls.

**Files likely to change**:
- `src/js/app.js` — add `enablePlaybackControls()` call after reset
- `src/js/display/Playback.js` — optionally add `onReset` callback option

**Tests to add or update**:
- Unit test for `Playback.reset()` verifying that the playback state is reset to index 0 and `isPlaying` is false.
- Integration test (or manual test case) verifying that `btnPlay` is re-enabled after reset in the solution view.

## Risks & Considerations

- The `onComplete` callback is a closure that captures `btnPlay`. If the DOM element is removed or the module is re-initialized, the callback could reference a stale reference. This is low risk in the current codebase since the DOM is not torn down.
- If the user resets mid-playthrough (while playing), the `onComplete` callback is still pending and could re-disable the button when playback naturally completes. The fix should ensure `enablePlaybackControls()` is called after reset regardless.

## Open Questions

- Should reset also re-enable the pause button? Currently `enablePlaybackControls()` sets `btnPause.disabled = true`, which is correct since playback is not running after reset.
- Should the play button auto-enable if the user steps forward/backward after completion, or only on explicit reset?
