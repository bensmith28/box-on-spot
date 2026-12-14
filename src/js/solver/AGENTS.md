# AGENTS.md — Solver Module

## Purpose

This directory contains the core solver algorithm and its supporting data models.

## Files

| File | Purpose |
|------|---------|
| `Solver.js` | BFS solver entry point (`solvePuzzle`) |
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

## Patterns

- All models use factory functions (`createGameState`, `createLayout`, etc.) rather than classes.
- States are immutable: new states are created by copying, never mutated in place.
- Boxes are always sorted lexicographically by `(row, col)` for canonical comparison.
- The canonical key string is the sole deduplication mechanism in BFS.
- `isInCorner` is the only stuck-detection heuristic; it catches single-box corners but not
  double-box or corridor deadlocks.
