# Worker Interface Contract: Solver Web Worker

## Overview

This document describes the postMessage interface between the main thread and the solver Web Worker.
**No changes are required to this contract** for the bidirectional BFS + IDA* feature.

## Message Protocol

### Main Thread → Worker: `solve-request`

```typescript
interface SolveRequest {
  type: 'solve-request';
  payload: {
    layoutId: string;           // Unique identifier for the puzzle
    gridSize: { rows: number; cols: number };
    grid: number[][];           // 2D array of TileType values
    playerStart: { row: number; col: number };
    boxStarts: Array<{ row: number; col: number }>;
    boxEnds: Array<{ row: number; col: number }>;
    maxStates?: number;         // Optional state limit (default: 1,000,000)
  };
}
```

### Worker → Main Thread: `solve-result`

```typescript
interface SolveResult {
  type: 'solve-result';
  payload: {
    layoutId: string;
    solved: boolean;
    searchedStates: number;
    solution: {
      initialState: {
        player: { row: number; col: number };
        boxes: Array<{ row: number; col: number }>;
      };
      finalState: {
        player: { row: number; col: number };
        boxes: Array<{ row: number; col: number }>;
      };
      moves: Array<{
        direction: 'up' | 'down' | 'left' | 'right';
        from: { row: number; col: number };
        to: { row: number; col: number };
        pushedBox: { row: number; col: number } | null;
        boxTo: { row: number; col: number } | null;
      }>;
      states: Array<{
        player: { row: number; col: number };
        boxes: Array<{ row: number; col: number }>;
      }>;
    } | null;
    moveCount: number;
    error?: string;  // Present only if solved: false due to error
  };
}
```

### Worker → Main Thread: `ready`

```typescript
interface ReadyMessage {
  type: 'ready';
}
```

## Invariants

1. The worker posts a `ready` message immediately after initialization.
2. For each `solve-request`, the worker posts exactly one `solve-result`.
3. The worker is terminated after posting the result (no persistent worker).
4. `solution` is `null` when `solved: false` and no error occurred.
5. `states` array contains the full state sequence from initial to final (for playback).
6. `moves` array contains the ordered list of moves from initial to final state.
7. `moveCount` equals `moves.length`.
8. `searchedStates` reflects the total number of states explored by the algorithm.

## Algorithm Changes (Internal)

The internal algorithm (bidirectional BFS with IDA* fallback) is transparent to this contract.
The `solve-result` payload format remains identical regardless of which algorithm was used.

## Error Handling

- If the worker throws an exception during solve, it posts `solve-result` with `solved: false`
  and `error` containing the exception message.
- If the solver hits the state limit, it posts `solve-result` with `solved: false`,
  `solution: null`, and `searchedStates` set to the number of states explored.
