# Data Model: Puzzle Solver

## Overview

This document defines the data models for the Box on Spot puzzle solver application. All models are serialized as plain JavaScript objects for localStorage persistence.

## Tile Types

```typescript
enum TileType {
  EMPTY = 'empty',       // Empty floor tile
  WALL = 'wall',         // Wall tile (explicit or implied perimeter)
  BOX_START = 'box_start', // Box start position (box sprite begins here)
  BOX_END = 'box_end',     // Box end/goal position (box must reach here)
  PLAYER_START = 'player_start' // Player start position (player sprite begins here)
}
```

## Coordinate Convention

- **Internal representation**: All data models use 0-based (row, col) indexing.
- **User-facing display**: Coordinates are displayed as 1-based (row, col) for readability.
- **Worker protocol**: All postMessage payloads use 0-based indexing.

## GridCell

A single cell in the puzzle grid.

| Field | Type | Description |
|---|---|---|
| `type` | `TileType` | The tile type at this position |
| `explicit` | `boolean` | Whether this wall was explicitly placed (false for implied perimeter walls) |

**Constraints**:
- `type` must be one of the `TileType` enum values.
- `explicit` is `false` for implied perimeter walls; `true` for user-placed walls.
- For implied perimeter walls (row 0, row rows-1, col 0, col cols-1), `explicit` is `false` and the cell is treated as a wall during validation and solving.

## Layout

The complete puzzle configuration.

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (generated UUID or timestamp-based) |
| `name` | `string` | User-assigned name for the layout |
| `createdAt` | `number` | Unix timestamp (ms) of creation |
| `updatedAt` | `number` | Unix timestamp (ms) of last modification |
| `gridSize` | `{ rows: number, cols: number }` | Grid dimensions (min 5x5, max 50x50) |
| `grid` | `GridCell[][]` | 2D array of cells, indexed [row][col], 0-based |
| `playerStart` | `{ row: number, col: number }` | Player sprite starting position (0-based) |
| `boxStarts` | `{ row: number, col: number }[]` | Box sprite starting positions (0-based); maximum 10 entries |
| `boxEnds` | `{ row: number, col: number }[]` | Box goal/end positions (0-based) |
| `history` | `LayoutSnapshot[]` | Undo/redo stack (≥50 levels) |

**Validation constraints** (checked before submission):
- Exactly one `playerStart` tile exists in the playable space.
- At least one `boxStart` tile exists in the playable space.
- `boxStarts.length === boxEnds.length` (equal count).
- Player can reach every non-wall tile via valid movement (flood fill).
- No `boxStart` tile is in a corner (adjacent to walls on two sides, including implied perimeter).
- No overlapping tiles (same position cannot have two tile types).

## LayoutSnapshot

A snapshot for undo/redo.

| Field | Type | Description |
|---|---|---|
| `gridSize` | `{ rows: number, cols: number }` | Grid dimensions at time of snapshot |
| `grid` | `GridCell[][]` | Full grid state at time of snapshot |
| `playerStart` | `{ row: number, col: number }` | Player start position |
| `boxStarts` | `{ row: number, col: number }[]` | Box start positions |
| `boxEnds` | `{ row: number, col: number }[]` | Box end positions |

## GameState

The state of the puzzle at any point during solution playback. Used for both solver BFS states and playback display.

| Field | Type | Description |
|---|---|---|
| `player` | `{ row: number, col: number }` | Current player sprite position (0-based) |
| `boxes` | `{ row: number, col: number }[]` | Current box sprite positions (0-based) |

**Key properties**:
- `boxes` is always sorted by `(row, col)` lexicographically to enable canonical state comparison for BFS deduplication.
- The solver uses `GameState` as its BFS node; two states with identical (player, sorted boxes) tuples are considered equivalent.

**Short-circuit optimization**: Before enqueueing a GameState, check:
1. Any box in a corner (adjacent to walls on two sides) that is NOT a `boxEnd` position → discard state (box is stuck).
2. The (player, sorted boxes) tuple already visited → discard (BFS guarantees optimality).

## Solution

The computed solution to a puzzle.

| Field | Type | Description |
|---|---|---|
| `layoutId` | `string` | Reference to the solved Layout |
| `moves` | `Move[]` | Ordered sequence of moves (0-based, fewest possible) |
| `moveCount` | `number` | Total number of moves |
| `states` | `GameState[]` | Full state sequence (including initial state) for playback |
| `solved` | `boolean` | Whether a solution was found |
| `searchedStates` | `number` | Number of states explored (for debugging/performance tracking) |

## Move

A single player move in the solution.

| Field | Type | Description |
|---|---|---|
| `direction` | `'up' \| 'down' \| 'left' \| 'right'` | Direction the player moves |
| `from` | `{ row: number, col: number }` | Player's position before the move |
| `to` | `{ row: number, col: number }` | Player's position after the move |
| `pushedBox` | `{ row: number, col: number }` \| `null` | Box position being pushed (null if no box pushed) |
| `boxTo` | `{ row: number, col: number }` \| `null` | New box position after push (null if no box pushed) |

## SavedLayout

A persisted layout entry in localStorage.

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Layout ID (matches Layout.id) |
| `name` | `string` | User-assigned name |
| `createdAt` | `number` | Unix timestamp (ms) |
| `updatedAt` | `number` | Unix timestamp (ms) |
| `layout` | `Layout` | Full Layout object (serialized) |

**localStorage key**: `boxOnSpot:savedLayouts` — stores a JSON array of `SavedLayout` objects.

## Relationships

```
SavedLayout ──contains──> Layout ──contains──> GridCell[][]
                                                    │
Layout ──references──> playerStart (position)
Layout ──references──> boxStarts (positions[])
Layout ──references──> boxEnds (positions[])
Layout ──solvedBy──> Solution ──contains──> Move[]
Layout ──contains──> GameState (solver intermediate)
Layout ──has──> LayoutSnapshot[] (undo/redo)
```

## State Transition: Solved Check

A `GameState` is solved when every box position matches a `boxEnd` position:

```
isSolved(gameState, boxEnds):
  for each box in gameState.boxes:
    if box not in boxEnds:
      return false
  return true
```

## State Transition: Move Validation

A move is valid from a `GameState` if:
1. The target cell is within grid bounds.
2. The target cell is not a wall (explicit or implied perimeter).
3. If the target cell contains a box:
   a. The cell beyond the box (in the move direction) is within bounds.
   b. The cell beyond the box is not a wall.
   c. The cell beyond the box is not occupied by another box.
4. The target cell is empty (no box) — player moves freely.
