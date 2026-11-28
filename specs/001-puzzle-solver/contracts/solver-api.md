# Solver Web Worker Interface Contract

## Overview

The BFS solver runs in a Web Worker (`src/worker/solver-worker.js`) and communicates with the main thread via `postMessage`. This document defines the message protocol.

## Message Protocol

### Main Thread → Worker: Request Solve

**Type**: `"solve-request"`

**Payload**:
```typescript
interface SolveRequest {
  // Grid dimensions
  gridSize: { rows: number; cols: number };
  // Grid cell types (2D array, 0-based indexing)
  grid: TileType[][];
  // Player starting position (0-based)
  playerStart: { row: number; col: number };
  // Box starting positions (0-based)
  boxStarts: { row: number; col: number }[];
  // Box end/goal positions (0-based)
  boxEnds: { row: number; col: number }[];
  // Maximum states to search
  maxStates: number; // default: 1000000
}
```

### Worker → Main Thread: Solve Result

**Type**: `"solve-result"`

**Payload**:
```typescript
interface SolveResult {
  // Whether a solution was found
  solved: boolean;
  // Total states explored
  searchedStates: number;
  // Solution details (only if solved)
  solution?: {
    // Initial game state (before any moves)
    initialState: GameState;
    // Final game state (after all moves, all boxes on boxEnds)
    finalState: GameState;
    // Ordered sequence of moves
    moves: Move[];
    // Full state sequence for playback (initial + after each move)
    states: GameState[];
  };
  // Error message if solver failed unexpectedly
  error?: string;
}
```

### GameState

```typescript
interface GameState {
  // Player sprite position (0-based)
  player: { row: number; col: number };
  // Box sprite positions (0-based), always sorted lexicographically
  boxes: { row: number; col: number }[];
}
```

### Move

```typescript
interface Move {
  // Direction of player movement
  direction: 'up' | 'down' | 'left' | 'right';
  // Player position before this move
  from: { row: number; col: number };
  // Player position after this move
  to: { row: number; col: number };
  // Box being pushed (null if no box pushed)
  pushedBox: { row: number; col: number } | null;
  // New position of pushed box (null if no box pushed)
  boxTo: { row: number; col: number } | null;
}
```

## Communication Flow

```
Main Thread                    Worker
    │                              │
    │── "solve-request" ────────> │
    │                              │
    │                    [BFS exploration]
    │                    [short-circuit optimizations]
    │                              │
    │<── "solve-result" ───────── │
```

## Short-Circuit Optimizations (Internal to Worker)

The worker applies two short-circuit optimizations during BFS:

### 1. Corner-Box Stuck Detection

Before enqueueing a new BFS state, check each box:
- If a box occupies a corner position (adjacent to walls on two orthogonal sides, including implied perimeter walls) AND that position is NOT a box end position, discard the state immediately.
- A box in a corner that IS a box end position is acceptable (it's already in its goal).

### 2. Sprite-Position Deduplication

- Track visited states using a canonical key: `(playerRow, playerCol, sortedBoxPositions)`.
- `sortedBoxPositions` is the lexicographic sort of all box positions.
- When a state is reached via BFS, check if its key exists in the visited set.
- If the key exists, skip enqueuing — the first path to this state is guaranteed optimal (BFS property).
- This ensures the solver finds the minimum-move solution.

## Error Handling

| Error Condition | Result |
|---|---|
| Grid exceeds 50x50 | `solved: false, error: "Grid exceeds maximum size (50x50)"` |
| Invalid tile configuration | `solved: false, error: "Invalid layout: <reason>"` |
| Max states exceeded | `solved: false, searchedStates: <count>` |
| No valid moves from initial state | `solved: false, searchedStates: 1` |

## Tile Type Values

```
"empty"    — Empty floor
"wall"     — Wall (explicit or implied)
"box_start"— Box start position
"box_end"  — Box end/goal position
"player_start" — Player start position
```
