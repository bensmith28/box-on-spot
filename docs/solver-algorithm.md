# Solver Algorithm — Box on Spot

## Overview

The solver uses **Breadth-First Search (BFS)** to find the optimal (fewest-move) solution for
Sokoban-style puzzles. It runs in a Web Worker (`src/worker/solver-worker.js`) to avoid blocking
the UI thread.

## Problem Model

- **Grid**: 2D array of cells (`Tile.EMPTY`, `Tile.WALL`, etc.).
- **State**: Player position + set of box positions. Boxes are sorted lexicographically so that
  different box orderings produce the same canonical key.
- **Move**: Player moves one cell in one of four cardinal directions (`up`, `down`, `left`, `right`).
  If the destination cell contains a box, the box is pushed one cell further in the same direction.
- **Goal**: All boxes occupy their corresponding `boxEnd` positions.

## State Representation

```
GameState = {
  player: { row: number, col: number },
  boxes: [{ row: number, col: number }, ...]  // sorted by (row, col)
}
```

### Canonical Key

A state is uniquely identified by a string key used for deduplication:

```
canonicalKey = `${playerRow},${playerCol}|${box1Row},${box1Col}|${box2Row},${box2Col}|...`
```

Boxes are sorted before key generation so that the permutation of identical boxes does not create
duplicate states.

## BFS Algorithm

```
queue = [{ state: initialState, moves: [] }]
visited = Map<canonicalKey, GameState>
visited.set(initialKey, initialState)

while queue is not empty:
    { state, moves } = queue.shift()
    searchedStates++

    if all boxes on goals:
        return reconstructSolution(moves)

    for each direction (up, down, left, right):
        compute newState by moving player (and pushing box if applicable)

        if newState invalid (out of bounds, into wall, box into wall, box into another box):
            continue

        if pushed box lands in a non-goal corner:
            continue   // prune: this box is stuck forever

        key = canonicalKey(newState)
        if key in visited:
            continue   // already explored at equal or shorter depth

        visited.set(key, newState)
        queue.push({ state: newState, moves: [...moves, move] })

return unsolvable
```

### Move Types

- **Null move**: Player walks to an empty cell (no box pushed). `pushedBox` and `boxTo` are `null`.
- **Push move**: Player walks into a box, pushing it one cell forward. `pushedBox` and `boxTo` record
  the box's previous and new positions.

### Solution Reconstruction

When a goal state is found, the solver walks forward from the initial state through each recorded move
to build a `states` array containing every intermediate GameState. This array powers the playback
animation.

## Pruning: Corner-Box Stuck Detection

When a box is pushed, the solver checks whether the destination is a **corner** — a cell with walls
(or grid boundaries) on two adjacent sides. If the cell is **not** a designated `boxEnd`, the box
is considered permanently stuck and the branch is pruned.

```
isInCorner(grid, gridSize, pos, boxEnds):
    if pos is a boxEnd: return false

    up    = pos.row == 0  OR grid[pos.row-1][pos.col] is WALL
    down  = pos.row == gridSize.rows-1  OR grid[pos.row+1][pos.col] is WALL
    left  = pos.col == 0  OR grid[pos.row][pos.col-1] is WALL
    right = pos.col == gridSize.cols-1  OR grid[pos.row][pos.col+1] is WALL

    return (up OR down) AND (left OR right)
```

This catches the most common unsolvable configurations (single-wall corners) but does **not**
detect more complex stuck patterns such as:
- **L-shaped corners** (three walls forming an L)
- **Double-box corners** (two adjacent boxes pushed into a corridor end, where neither can move
  back because they block each other)
- **Box against a wall with no opposite-side escape**

## Search Limits

- **Maximum states searched**: `1,000,000` (constant `MAX_STATES`).
- When this limit is hit, the solver returns `solved: false` with the number of states searched.

## Complexity

| Metric | Value |
|--------|-------|
| **Branching factor** | ≤ 4 (one per cardinal direction) |
| **Solution depth (d)** | Varies by puzzle; BFS guarantees minimal |
| **Time complexity** | O(b^d) — exponential in solution depth |
| **Space complexity** | O(b^d) — all visited states stored in `Map` |

For a 10×10 grid with 2 boxes, the state space is roughly:
- Player positions: ~100
- Box position pairs: ~100 × 99 = 9,900
- Total states: ~990,000 (within the 1M limit)

For larger grids or more boxes, the state space grows combinatorially and will hit the limit quickly.

## Data Flow

```
Main Thread                    Web Worker
─────────────                  ────────────
solvePuzzle(layout)
    │
    ▼
postMessage({ type: 'solve-request', payload })
    │                                │
    │                                ▼ solvePuzzle(layout)
    │                                ┌─────────────────────┐
    │                                │  BFS queue            │
    │                                │  visited Map          │
    │                                │  corner detection     │
    │                                └─────────────────────┘
    │                                │
    │                                ▼
    │                        postMessage({ type: 'solve-result', payload })
    │                                │
    ▼                                │
handle solve-result                (worker dies after result)
```

The worker creates a fresh layout object from the payload, runs BFS, and posts back the result.
After sending the result, the worker is no longer needed (it does not persist for reuse).

## Output

The solver returns a `Solution` object:

```
Solution = {
  layoutId: string,
  moves: Move[],           // ordered list of moves from initial to final
  moveCount: number,       // total moves
  states: GameState[],     // full state sequence (initial → final)
  solved: boolean,
  searchedStates: number   // how many states were explored
}
```

If unsolvable, `solved: false`, `moves: []`, `states: []`, `moveCount: 0`.

## Current Limitations & Opportunities for Improvement

### 1. Unidirectional BFS — Bidirectional BFS
The solver explores from the start only. A **bidirectional BFS** (searching from both start and
goal simultaneously) could cut the effective branching factor from `b^d` to roughly `2 × b^(d/2)`,
dramatically reducing the state space for deep puzzles. This requires:
- Defining a "goal state" as a set of box positions (regardless of player position)
- A reverse-move generator (undoing pushes)
- Meeting-point detection between the two frontiers

### 2. Heuristic Search — A* or IDA*
BFS guarantees optimality but is memory-intensive. **A*** with a Manhattan-distance heuristic
(sum of minimum distances from each box to its nearest goal) would focus the search toward
promising states. **IDA*** (Iterative Deepening A*) would reduce memory usage while keeping
optimality.

### 3. Enhanced Stuck Detection
The current `isInCorner` only detects single-box corners. Additional pruning rules:
- **Double-box corridor detection**: Two boxes adjacent in a corridor where both are against walls
  on their outer sides.
- **Wall-adjacency chains**: Boxes pushed along a wall where no box has a perpendicular escape.
- **Deadlock detection tables**: Pre-compute common deadlock patterns (e.g., two boxes forming an
  L-shape in a corner).

### 4. State Encoding Optimization
The canonical key is a string built from concatenation. For large state spaces, consider:
- **Integer-based encoding**: Pack row/col into bit fields (e.g., 6 bits per coordinate) for a
  fixed-length integer key.
- **Polynomial rolling hash**: Compute a single hash value for the sorted box positions.
- This would reduce `Map` memory overhead and improve cache locality.

### 5. Worker Lifecycle
The worker is created fresh for each solve request and dies after returning. Consider:
- **Worker pooling**: Keep workers alive and reuse them for subsequent solves.
- **Shared worker**: Allow multiple tabs/frames to share a single worker instance.

### 6. Parallel BFS
For very large puzzles, the BFS frontier could be split across multiple workers, each exploring
a different set of initial moves. Coordination requires a shared `visited` set (e.g., via
`SharedArrayBuffer` or message passing).

### 7. Iterative Deepening
Replace BFS with **IDA*** to avoid storing all visited states. This trades time for memory:
- First pass: depth-limited search with cost threshold = heuristic(initial state)
- Each iteration: increase threshold to the lowest cost that exceeded the previous threshold
- Memory: O(d) instead of O(b^d)

### 8. Box-Only State Space (Player Position Irrelevance)
In Sokoban, the player position is critical for determining reachability, but the **box configuration
alone** defines the puzzle topology. If two states share the same box configuration, the player
position determines which boxes can be pushed next. A **box-configuration-only** search with
reachability checks (flood-fill from player to push positions) could reduce state space for puzzles
with many boxes but fewer unique box configurations.

---

*Last updated: 2026-12-14 — Documented for evaluation of improvement opportunities.*
