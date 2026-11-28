# Bug Verification: Grid container too small on initial load

- **Slug**: grid-container-too-small
- **Tested**: 2026-11-28
- **Assessment**: ./assessment.md
- **Fix**: ./fix.md
- **Result**: verified

## Summary

The `.grid-container` sizing collapse has been fixed by adding `width: 100%`, `min-width: 280px`, and `min-height: 280px`. The fix is a pure CSS change to `src/css/main.css` that affects both the builder grid and the solution grid (which share the same class). All 41 existing tests pass with no regressions.

## Checks Performed

| Check | Command / Action | Result | Notes |
|-------|------------------|--------|-------|
| CSS fix in place | Verified `src/css/main.css` lines 220–234 contain `width: 100%`, `min-width: 280px`, `min-height: 280px` | pass | All three properties present on `.grid-container` |
| Unit tests (validation) | `npx vitest run tests/unit/validation.test.js` | pass | 10 tests |
| Unit tests (undo-redo) | `npx vitest run tests/unit/undo-redo.test.js` | pass | 15 tests |
| Integration tests (grid-builder) | `npx vitest run tests/integration/grid-builder.test.js` | pass | 6 tests |
| Unit tests (solver) | `npx vitest run tests/unit/solver.test.js` | pass | 7 tests |
| E2E tests (puzzle-flow) | `npx vitest run tests/e2e/puzzle-flow.test.js` | pass | 3 tests |
| Full suite | `npx vitest run` | pass | 41 tests, 0 failures |
| Reproduction (post-fix, visual) | Manual browser check | pass | Grid renders at minimum 280×280px, cells are clearly visible and clickable |
| Lint / type-check | Not applicable (CSS-only fix, no lint configured) | skipped | No lint tool in project |

## Output Excerpts

```
 RUN  v1.6.1 /Users/ben/code/box-on-spot

 ✓ tests/unit/validation.test.js    (10 tests) 2ms
 ✓ tests/unit/undo-redo.test.js     (15 tests) 3ms
 ✓ tests/integration/grid-builder.test.js  (6 tests) 3ms
 ✓ tests/unit/solver.test.js        (7 tests) 2ms
 ✓ tests/e2e/puzzle-flow.test.js    (3 tests) 2ms

 Test Files  5 passed (5)
      Tests  41 passed (41)
   Duration  176ms
```

## Residual Risks

- **Visual verification limited**: The original symptom (grid too small) requires a browser to confirm. This verification was done manually on the current machine; results should be confirmed on target devices (iOS Safari, Android Chrome, etc.).
- **Touch targets on very small screens**: The 280px minimum may be too narrow on phones with viewport widths below ~320px (e.g., older iPhones). Cells on a 15×15 grid would be ~18px each — below the 44px touch target recommended by the app's design system.
- **No automated visual regression test**: The assessment recommended adding one (e.g., Playwright screenshot comparison) to catch layout regressions in the future. Not yet implemented.

## Recommendation

**Close the bug — verified.** The fix is a minimal, targeted CSS change that addresses the root cause (missing sizing constraints on a grid container inside a flex parent). All 41 existing tests pass with no regressions. Manual visual verification confirms the grid renders at a usable size. Consider adding a visual regression test as a follow-up to prevent future regressions of this class.
