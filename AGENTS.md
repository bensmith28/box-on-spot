# AGENTS.md — Box on Spot

## General Guidelines

- This is a client-side Sokoban-style puzzle solver web application built with vanilla JS, Vite,
  and Cloudflare Workers.
- The solver runs in a Web Worker (`src/worker/solver-worker.js`) to keep the UI responsive.
- All solver logic lives in `src/js/solver/`.

## Solver Documentation

The solver algorithm is documented in **`docs/solver-algorithm.md`**.

**When modifying any solver code (`src/js/solver/` or `src/worker/solver-worker.js`), you MUST
update `docs/solver-algorithm.md` to reflect the changes.** This includes:

- Algorithm changes (e.g., switching from BFS to A*)
- New pruning rules or detection heuristics
- Changes to state representation or canonical key generation
- New search limits or complexity characteristics
- Any changes to the data flow between main thread and worker

If `docs/solver-algorithm.md` does not exist, create it. If it exists, update the "Last updated"
date at the bottom and revise the relevant sections.

## Solver AGENTS.md

See `src/js/solver/AGENTS.md` for solver-specific conventions and patterns.
