# Data Model: Bidirectional BFS + IDA* Solver

## Overview

This document describes the data models used by the bidirectional BFS and IDA* solver algorithms.
Existing models (`State.js`, `Move.js`, `Solution.js`, `Layout.js`) are unchanged. New models
are introduced for the bidirectional search and heuristic computation.

## Existing Models (Unchanged)

### GameState

```typescript
interface GameState {
  player: { row: number; col: number };
  boxes: Array<{ row: number; col: number }>;  // sorted lexicographically
}
```

- **player**: Current player position on the grid.
- **boxes**: Sorted array of box positions. Sorting ensures canonical comparison.
- **Invariant**: Boxes are always sorted by `(row, col)` lexicographic order.

### Move

```typescript
interface Move {
  direction: 'up' | 'down' | 'left' | 'right';
  from: { row: number; col: number };    // player's previous position
  to: { row: number; col: number };      // player's new position
  pushedBox: { row: number; col: number } | null;  // box that was pushed (null for null moves)
  boxTo: { row: number; col: number } | null;       // box's new position (null for null moves)
}
```

### Solution

```typescript
interface Solution {
  layoutId: string;
  moves: Move[];
  moveCount: number;
  states: GameState[];  // full state sequence from initial to final
  solved: boolean;
  searchedStates: number;
}
```

### Layout

```typescript
interface Layout {
  id: string;
  gridSize: { rows: number; cols: number };
  grid: GridCell[][];  // 2D array of TileType values
  playerStart: { row: number; col: number };
  boxStarts: Array<{ row: number; col: number }>;
  boxEnds: Array<{ row: number; col: number }>;
}
```

## New Models

### BidirectionalSearchState

Represents a state node in the bidirectional BFS search. Extends GameState with search metadata.

```typescript
interface BidirectionalSearchState {
  state: GameState;       // The actual game state (player + boxes)
  depth: number;          // Distance from the search frontier's root
  parentKey: string | null;  // Canonical key of parent state (for solution reconstruction)
  moveFromParent: Move | null;  // Move that led to this state (null for root)
  direction: 'forward' | 'backward';  // Which frontier this state belongs to
}
```

**Purpose**: Tracks BFS search progress in both forward and backward frontiers.

**Key properties**:
- `direction` distinguishes forward-search states (from initial) from backward-search states (from goal).
- `parentKey` enables solution reconstruction by tracing back through parent links.
- `moveFromParent` records the move that produced this state.

**Invariant**: `state.boxes` is always sorted lexicographically.

### MeetingPoint

Represents the meeting point between forward and backward BFS frontiers.

```typescript
interface MeetingPoint {
  forwardState: BidirectionalSearchState;  // State from forward frontier
  backwardState: BidirectionalSearchState; // State from backward frontier
  boxKey: string;  // Canonical box-only key where they meet
  totalDepth: number;  // forwardState.depth + backwardState.depth
}
```

**Purpose**: Captures the state where the two frontiers intersect, enabling optimal solution
reconstruction.

**Key properties**:
- `boxKey` is a box-position-only canonical key (player position may differ between frontiers).
- `totalDepth` is the sum of both depths — this is the optimal solution length.
- Multiple meeting points may exist; the one with minimum `totalDepth` is chosen.

### HeuristicResult

Output of the heuristic function used by IDA*.

```typescript
interface HeuristicResult {
  manhattanDistance: number;  // Sum of Manhattan distances for all boxes to nearest goal
  patternPenalty: number;     // Penalty from pattern database deadlock matches
  total: number;              // manhattanDistance + patternPenalty
}
```

**Properties**:
- `manhattanDistance`: For each box, the minimum Manhattan distance to any box goal. Summed across boxes.
- `patternPenalty`: Additional penalty when box configurations match known deadlock patterns.
- `total`: The combined admissible heuristic value.

**Invariant**: `total` ≥ 0 and `total` ≤ actual remaining moves (admissibility).

### PatternDatabaseEntry

A single entry in the dynamic pattern database.

```typescript
interface PatternDatabaseEntry {
  patternKey: string;  // Canonical key describing the deadlock pattern
  patternType: 'corner' | 'double-box-corridor' | 'wall-chain';
  affectedBoxes: Array<{ row: number; col: number }>;  // Box positions in the pattern
  penalty: number;  // Heuristic penalty when this pattern is matched
}
```

**Properties**:
- `patternKey`: A canonical representation of the deadlock pattern (e.g., sorted box positions
  relative to the corner).
- `patternType`: Categorization of the deadlock pattern.
- `affectedBoxes`: The box positions that form the deadlock.
- `penalty`: The heuristic penalty added when this pattern is detected in a state.

### IDA*Iteration

Represents a single iteration of the IDA* search.

```typescript
interface IDA*Iteration {
  threshold: number;          // Current cost threshold (path_cost + heuristic)
  nodesExplored: number;      // Number of nodes expanded in this iteration
  minExceeded: number;        // Minimum cost that exceeded the threshold (next threshold)
  foundSolution: boolean;     // Whether a solution was found in this iteration
  solutionDepth: number | null;  // Solution depth if found, null otherwise
}
```

**Properties**:
- `threshold`: The cost cutoff for this iteration.
- `minExceeded`: Used to compute the next iteration's threshold (smallest cost > current threshold).
- `foundSolution`: True when the goal is reached within the current threshold.

## State Space Reduction

### Box-Only Canonical Key

For bidirectional BFS meeting-point detection, a box-position-only key is used:

```
boxOnlyKey = `${box1Row},${box1Col}|${box2Row},${box2Col}|...`
```

Boxes are sorted lexicographically before key generation (same as the full canonical key but
without the player position component).

**Rationale**: The goal check in Sokoban only depends on box positions, not player position.
Two states with the same box configuration that meet in the bidirectional search represent
a valid meeting point even if the player is at different positions.

### Full Canonical Key

The full canonical key (including player position) is still used for visited-state deduplication
within each frontier:

```
fullKey = `${playerRow},${playerCol}|${box1Row},${box1Col}|${box2Row},${box2Col}|...`
```

**Rationale**: Player position affects which boxes can be pushed next, so states with the same
box positions but different player positions are distinct search states.

## Relationships

```
Layout
  ├── GameState (initial state, derived from playerStart + boxStarts)
  └── GameState (goal state, derived from boxEnds — player position irrelevant)

BidirectionalBFS
  ├── forwardFrontier: Map<canonicalKey, BidirectionalSearchState>
  ├── backwardFrontier: Map<boxOnlyKey, BidirectionalSearchState>
  └── meetingPoint: MeetingPoint | null

IDA*
  ├── currentThreshold: number
  ├── patternDB: PatternDatabaseEntry[]
  └── heuristic: (state: GameState) => HeuristicResult
```

## Validation Rules

1. **Box sorting**: All box arrays must be sorted lexicographically by `(row, col)` before
   canonical key generation.
2. **State validity**: A GameState is valid only if all player and box positions are within
   grid bounds and not on wall cells.
3. **Heuristic admissibility**: The IDA* heuristic must never overestimate the true remaining
   cost. Manhattan distance is admissible by construction; pattern penalties must be calibrated
   to maintain admissibility.
4. **Meeting point validity**: A meeting point is valid only if the forward and backward
   frontiers share a common box configuration (box-only key match).
