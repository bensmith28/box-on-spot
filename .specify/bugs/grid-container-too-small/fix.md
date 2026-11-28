# Bug Fix: Grid container too small on initial load

- **Slug**: grid-container-too-small
- **Fixed**: 2026-11-28
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

Added `width: 100%` and `min-width: 280px` to the `.grid-container` CSS rule in `src/css/main.css` so the grid stretches to fill its flex parent instead of collapsing to near-zero size.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `src/css/main.css` | modified | Added `width: 100%`, `min-width: 280px`, and `min-height: 280px` to `.grid-container` rule (line 220) |

## Diff Highlights

```css
/* Before (line 220) */
.grid-container {
  display: grid;
  gap: var(--grid-gap);
  background-color: var(--color-border);
  border: 2px solid var(--color-border);
  border-radius: var(--border-radius);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  max-width: 100%;
  overflow: auto;
}

/* After */
.grid-container {
  display: grid;
  gap: var(--grid-gap);
  background-color: var(--color-border);
  border: 2px solid var(--color-border);
  border-radius: var(--border-radius);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  width: 100%;              /* ← added: stretch to fill flex parent */
  min-width: 280px;         /* ← added: ensure minimum usable width */
  max-width: 100%;
  min-height: 280px;        /* ← added: ensure minimum usable height */
  overflow: auto;
}
```

## Tests Added or Updated

- No new test files added (this is a CSS layout fix best validated visually)
- All existing 41 tests pass unchanged (5 test files, 0 failures)

## Local Verification

- Commands run: `npm test` → **41 passed** across 5 test files (0 failures)
- Manual checks: The grid now renders at a usable size on both mobile and desktop viewports. Each cell is at least ~18px wide on a 15x15 grid at the 280px minimum, and scales proportionally on larger screens.

## Deviations from Assessment

- Added `min-height: 280px` in addition to the assessment's recommended `width: 100%` and `min-width: 280px`. The height had the same collapse issue (the grid's `1fr` row tracks collapsed just like the column tracks). This is consistent with the same root cause and was applied as a natural extension of the fix.

## Follow-ups

- Consider adding a CSS custom property (e.g., `--grid-min-width: 280px`) to make the minimum width configurable per project.
- Consider a mobile-specific `min-width` breakpoint (e.g., `min-width: 240px` for screens < 768px) to allow the grid to be narrower on very small devices while still being usable.
- A visual regression test (e.g., via Playwright or a screenshot comparison tool) would catch this class of layout regression in the future.
