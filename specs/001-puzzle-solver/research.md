# Research: Puzzle Solver Tech Stack & Architecture

## Decision 1: Cloudflare Pages (not Workers) for Hosting

**Decision**: Use Cloudflare Pages for static site hosting, deployed via GitHub integration.

**Rationale**: The application is entirely client-side with zero backend requirements. Cloudflare Pages is purpose-built for static site hosting with:
- Unlimited bandwidth on free tier (vs. Workers' 100k requests/day)
- Free custom domain support
- Automatic GitHub integration (push to main → auto-deploy)
- No execution time limits (Workers free tier has a 50ms CPU limit per request, which would cripple BFS solving)

**Alternatives considered**:
- Cloudflare Workers: Would require serving static files via a script. The 50ms CPU limit on free tier makes it unsuitable for any server-side processing. Pages is the right tool for static content.
- GitHub Pages: Free and integrates with GitHub, but no custom domain SSL on free tier and slower CDN.
- Vercel/Netlify: Good options, but Cloudflare is already the deployment target per user requirements.

## Decision 2: Vanilla JavaScript (ES Modules) — No Framework

**Decision**: Use vanilla JavaScript with ES modules. No React, Vue, Svelte, or other UI framework.

**Rationale**:
- Constitution Principle I (Simplicity First): Dependencies must earn their place. The grid builder, solver, and display are relatively simple components that don't justify a framework's complexity.
- Touch-first UI: Direct DOM manipulation avoids framework abstraction overhead and gives precise control over touch event handling (touchstart, touchmove, touchend) critical for iPad/phone usability.
- Bundle size: Zero framework dependency means instant load times, critical for mobile users.
- The grid is small (max 50x50 = 2,500 cells). DOM-based rendering with CSS Grid is performant enough. Canvas would add complexity for marginal gain.

**Alternatives considered**:
- React: Would add ~42KB gzipped. Overkill for a single-page app with simple state.
- Svelte: Smaller bundle but adds build complexity for minimal benefit.
- Preact: Minimal framework but still unnecessary for this scope.

## Decision 3: Web Worker for BFS Solver

**Decision**: Run the BFS solver in a dedicated Web Worker (`src/worker/solver-worker.js`) to prevent blocking the main thread during state-space exploration.

**Rationale**:
- BFS can explore up to 100,000 states. Even with short-circuit optimizations, this can take hundreds of milliseconds on complex puzzles.
- Main thread blocking would freeze the UI, causing poor touch experience on mobile devices.
- Web Workers are supported in all modern browsers and have no additional bundle cost.
- Communication via `postMessage` is simple and effective for this use case.

**Short-circuit optimization details**:
1. **Corner-box stuck detection**: Before enqueuing a state, check if any box occupies a corner position (adjacent to walls on two sides, including implied perimeter) that is NOT a box end position. If so, discard that state immediately — the box cannot be moved from a corner.
2. **Sprite-position deduplication**: Track visited states by the tuple of (player position, sorted box positions). When a state is reached via a longer path, skip it — BFS guarantees the first path to any sprite configuration is optimal.

**Alternatives considered**:
- Main-thread solving: Would block UI. Unacceptable for touch devices.
- SharedWorker: Overkill; single-worker pattern is sufficient.
- OffscreenCanvas: Not relevant; the solver is computational, not rendering.

## Decision 4: Vite 5 + Vitest

**Decision**: Use Vite as the build tool and dev server, with Vitest for testing.

**Rationale**:
- Vite provides instant HMR (Hot Module Replacement), critical for rapid UI development.
- Native ES module support — no bundler configuration needed for vanilla JS.
- Vitest is Vite's native test runner, sharing the same config and module resolution.
- Both are well-maintained, widely used, and add minimal dependency overhead.

**Alternatives considered**:
- Webpack: More configuration, slower dev server. Unnecessary for this scope.
- esbuild directly: No test runner integration.
- No build tool: Would require manual module bundling or rely on import maps. Vite provides structure without complexity.

## Decision 5: CSS Grid for Layout Rendering

**Decision**: Use CSS Grid for rendering the puzzle grid, with DOM elements for each cell.

**Rationale**:
- CSS Grid natively maps to the 2D puzzle layout. Each cell is a DOM element with a data attribute for its type.
- Touch-friendly: CSS `touch-action: manipulation` prevents double-tap zoom on interactive cells.
- Responsive: Grid cells scale with viewport width, critical for iPad/phone layouts.
- 50x50 grid = 2,500 DOM nodes. Modern browsers handle this easily.

**Alternatives considered**:
- Canvas rendering: Better for very large grids (>100x100), but adds complexity for touch event handling (need to map click coordinates to grid cells).
- SVG: Overkill; DOM elements are simpler and more accessible.

## Decision 6: localStorage for Layout Persistence

**Decision**: Use browser localStorage for saved layouts, per constitution Principle III (Browser as State).

**Rationale**:
- Constitution mandates "No backend server for application state."
- localStorage is synchronous, simple, and has ~5MB storage (sufficient for many layouts).
- Layouts are small JSON objects (a 50x50 grid with 10 boxes is well under 100KB).

**Alternatives considered**:
- IndexedDB: More capacity but more complex API. Unnecessary for this data volume.
- Cookies: Too small, sent with every request.
- Cache API: Not appropriate for persistent user data.

## Decision 7: Touch-First UI Design

**Decision**: Design for touch devices first, with mouse/trackpad as a secondary interaction mode.

**Rationale**:
- User explicitly requested touch screen as the higher priority use case.
- iPad and phone users need: large tap targets (≥44px), swipe gestures for playback, and responsive layout.
- Mouse/trackpad users get the same functionality with click interactions.

**Key touch design decisions**:
- Palette tile selector: Large, tappable buttons (min 44x44px) with clear active state.
- Grid cells: Min 44x44px on mobile, larger on desktop.
- Playback controls: Large, spaced-out buttons with clear icons.
- No hover-dependent interactions; all state visible on tap/click.
- Prevent scroll interference on the grid area (`touch-action: none` on the grid container).
- Support both tap-to-place and long-press for tile placement on mobile.
