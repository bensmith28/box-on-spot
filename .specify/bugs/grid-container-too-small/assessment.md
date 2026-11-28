# Bug Assessment: Grid container too small on initial load

- **Slug**: grid-container-too-small
- **Created**: 2026-11-28
- **Source**: pasted text
- **Verdict**: valid
- **Severity**: high

## Report (verbatim or summarized)

> "When viewing the initial state of the application, the grid-container element is very very small - too small to be usable"

## Symptom

On initial page load, the puzzle grid (`.grid-container`) renders at a very small size — far too small for the user to interact with tiles meaningfully. The grid cells are essentially collapsed to near-invisible dimensions because the container has no explicit width constraint and shrinks to fit its content in the flex layout.

## Reproduction

1. Open the application in a browser (navigate to `index.html` or the dev server URL).
2. Observe the layout builder view (the default/initial view).
3. The grid rendered inside `<div id="grid-container" class="grid-container">` appears extremely small, making individual cells nearly impossible to click or tap.
4. Resizing the grid via the "Apply Size" button does not restore a usable size because the underlying CSS sizing issue persists.

## Suspected Code Paths

- `src/css/main.css:220` — `.grid-container` rule: defines `display: grid`, `max-width: 100%`, but **no explicit `width`**. This is the root of the sizing collapse.
- `src/css/main.css:187` — `.grid-section` (parent of `.grid-container`): `display: flex; flex-direction: column; align-items: center` — the `align-items: center` causes the grid-container to shrink to its content width rather than stretch.
- `src/css/main.css:233` — `.grid-cell`: `width: 100%; aspect-ratio: 1` — cells have `width: 100%` but 100% of a zero-width container yields zero width.
- `src/js/display/Renderer.js:25-26` — `gridTemplateColumns` / `gridTemplateRows` set to `1fr` units, which distribute available space but cannot create it if the container has no width.

## Root Cause Hypothesis

**Confidence: high**

The `.grid-container` class (CSS line 220) is missing an explicit `width` declaration. It only has `max-width: 100%`, which is a constraint, not a sizing directive. When placed inside `.grid-section` (a flex container with `align-items: center`), the grid-container shrinks to its intrinsic content width. Since the grid cells use `width: 100%` of the container, and the container has no defined width, the cells collapse to near-zero size. The `1fr` column tracks in the grid template distribute *available* space, but there is no available space to distribute.

This is a classic CSS flex/grid interaction bug: a grid container inside a flex parent with `align-items: center` needs an explicit `width: 100%` (or `width: min(100%, ...)` for responsiveness) to stretch and become usable.

## Proposed Remediation

**Preferred**: Add `width: 100%` to the `.grid-container` CSS rule in `src/css/main.css`. This makes the grid container stretch to fill its flex parent (`.grid-section`), which in turn fills the middle column of the `.builder-layout` grid. The `1fr` grid tracks will then have space to distribute, and cells will size proportionally.

To ensure the grid remains usable on all screen sizes, also add a `min-width` constraint so it never shrinks below a usable tile size (e.g., `min-width: 280px` to ensure cells stay above ~18px each for a 15x15 grid). Optionally add `max-width: 100%` (already present) and `box-sizing: border-box` for safe padding/border handling.

**Alternatives**:
1. Change `.grid-section` from `align-items: center` to `align-items: stretch` (or `align-items: flex-start`). This would make flex children stretch to fill the cross-axis, but could misalign other elements in `.grid-section` (like `.grid-controls`). **Trade-off**: risk of breaking layout alignment of sibling flex children.
2. Set a fixed `width` (e.g., `width: 100vw` or `width: 600px`) on `.grid-container`. **Trade-off**: loses responsiveness and won't adapt to different screen sizes or the builder-layout column width.

**Files likely to change**:
- `src/css/main.css` — Add `width: 100%` and `min-width` to `.grid-container`. Consider applying the same fix to `#solution-grid-container` for consistency.

**Tests to add or update**:
- Visual regression test (or manual checklist) confirming the grid renders at a minimum usable width across breakpoints (mobile < 768px, desktop >= 768px).
- Verify each grid cell is at least ~24px on mobile and ~40px on desktop for comfortable tap/click targets.

## Risks & Considerations

- **Responsive behavior**: Adding `width: 100%` makes the grid fill its parent. On very wide screens, this could make the grid excessively large. The existing `max-width: 100%` on the container combined with the `max-width: 1400px` on `.builder-layout` provides some guard. Consider adding an explicit `max-width` (e.g., `max-width: calc(100vw - 2rem)`) to prevent overflow on narrow viewports.
- **Solution grid**: The `#solution-grid-container` uses the same `.grid-container` class, so the fix will apply there too — desirable for consistency.
- **Touch targets**: The app targets touch-first design (`--tap-target-min: 44px`). After the fix, verify that grid cells meet or exceed reasonable touch targets on mobile (may need a media-query-specific `min-width` for smaller screens).
- **No JS changes required**: This is a pure CSS fix, minimizing regression risk.

## Open Questions

- [NEEDS CLARIFICATION: Does the issue persist after using the "Apply Size" button to resize the grid, or does only the initial load show the problem?]
- [NEEDS CLARIFICATION: Is the grid equally unusable on both mobile and desktop, or is it primarily a mobile issue due to narrower available width?]
