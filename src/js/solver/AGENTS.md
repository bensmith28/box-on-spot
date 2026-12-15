# AGENTS.md — Solver Module

## Purpose

This directory contains the core solver algorithm and its supporting data models.

## Files

| File | Purpose |
|------|---------|
| `Solver.js` | Bidirectional BFS solver with IDA* fallback (`solvePuzzle`) |
| `BidirectionalBFS.js` | Bidirectional BFS: forward push + backward un-push with box-only meeting points |
| `Heuristic.js` | Manhattan distance (optimal assignment) + pattern database deadlock detection |
| `IDAStar.js` | Iterative Deepening A* with push-level search and cycle detection |
| `State.js` | GameState model and canonical key generation |
| `Tile.js` | Tile types and grid cell helpers |
| `Layout.js` | Layout model (puzzle configuration) |
| `Solution.js` | Solution result model |
| `Move.js` | Move model (single player move) |

## Solver Algorithm

See **`docs/solver-algorithm.md`** for the full algorithm documentation.

## When Modifying Solver Code

**You MUST update `docs/solver-algorithm.md`** to reflect any changes to:

- The search algorithm (e.g., BFS → A*)
- State representation or canonical key format
- Pruning rules or heuristics
- Search limits or complexity bounds
- The data flow to/from the worker
- New algorithm modules (BidirectionalBFS, Heuristic, IDAStar)

## Patterns

- All models use factory functions (`createGameState`, `createLayout`, etc.) rather than classes.
- States are immutable: new states are created by copying, never mutated in place.
- Boxes are always sorted lexicographically by `(row, col)` for canonical comparison.
- The canonical key string is the sole deduplication mechanism in BFS.
- `isInCorner` is the only stuck-detection heuristic in the BFS path; it catches single-box corners
  but not double-box or corridor deadlocks.
- **Bidirectional BFS**: Forward uses full keys (player + boxes), backward uses box-only keys.
  Meeting point detection indexes forward frontier by both key types.
- **Backward search**: Generates predecessor states via "un-pushing" (reversing a push direction).
  For a box at B pushed in direction D: predecessor has box at B-D, player at B-2D.
- **IDA***: Operates at push level (not move level). Between pushes, player walks via flood-fill.
  Cycle detection via path-key set prevents exponential explosion.
- **Manhattan heuristic**: Uses optimal assignment (permutation matching) for admissible heuristic.
  Falls back to greedy when box count ≠ goal count.
