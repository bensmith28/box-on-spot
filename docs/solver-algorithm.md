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

## Bidirectional BFS Algorithm

Bidirectional BFS searches from both the initial state and the goal state simultaneously,
reducing the effective state space from O(b^d) to approximately O(b^(d/2)).

### Forward Search (from initial state)

```
forwardFrontier = Map<canonicalKey, {state, depth, parentKey, moveFromParent}>
forwardFrontier.set(initialKey, {state: initialState, depth: 0, parentKey: null, moveFromParent: null})
```

The canonical key includes player position + sorted box positions for full state deduplication.

### Backward Search (from goal state)

The backward search generates **predecessor states** by "un-pushing" boxes. For each box in the
current state, the algorithm tries reversing each possible push direction:

```
For each box at position B:
    For each direction D:
        box was pushed from (B - D) to (B)
        player was at (B - 2*D) to push the box
        predecessor state: box at (B - D), player at (B - D)
        valid if: player position is not wall, box-prev position is not wall,
                  box-prev position is not occupied by another box
```

The box-only key includes only sorted box positions (no player position), since the Sokoban
goal is defined by box positions alone.

### Alternating Expansion

At each step, expand the frontier with fewer nodes to keep exploration balanced:

```
while both frontiers non-empty:
    expand frontier with fewer nodes (1 layer at a time)
    check for meeting point after each expansion
```

### Meeting Point Detection

A meeting point is found when a state in one frontier has a matching box configuration in the other:

```
for each state in forwardFrontier:
    boxKey = boxOnlyKey(state)
    if boxKey in backwardFrontier:
        meetingPoint = {forward: state, backward: backwardFrontier[boxKey]}
        totalDepth = forward.depth + backward.depth
        record meetingPoint with minimum totalDepth
```

### Solution Reconstruction

When a meeting point is found:
1. Trace forward from initial state through `parentKey` links to the meeting point.
2. Trace backward from the meeting point to the goal state.
3. Combine both paths to form the complete solution.

### Memory Budget

- **Maximum states**: 500,000 total (250,000 per frontier).
- When either frontier exceeds 250,000 states or total exceeds 500,000, stop bidirectional BFS.
- Trigger IDA* fallback.

## IDA* Fallback Algorithm

When bidirectional BFS exceeds the memory budget, IDA* (Iterative Deepening A*) is used
from scratch. IDA* trades time for memory, using O(d) space instead of O(b^d).

### Heuristic Function

The heuristic combines Manhattan distance with pattern database penalties:

```
heuristic(state) = manhattanDistance(state) + patternPenalty(state)
```

**Manhattan distance**: Uses **optimal assignment** (brute-force permutation matching) to compute
the minimum total Manhattan distance across all box-to-goal pairings. For n boxes, this tries all
n! permutations and returns the minimum. For puzzles with ≤ 10 boxes, this is tractable.

```
manhattanDistance(state) = min over all permutations σ of Σ |box[i].row - goal[σ(i)].row| + |box[i].col - goal[σ(i)].col|
```

When box count ≠ goal count (invalid puzzle), falls back to greedy per-box minimum.

**Pattern database penalty**: Detects common deadlock patterns in the current state:
- Corner-box stuck (box pushed into a non-goal corner)
- Double-box corridor (two adjacent boxes in a corridor end)
- Wall-chain (boxes pushed along a wall with no perpendicular escape)

### Iterative Deepening Process

IDA* operates at the **push level** rather than the individual move level. Each step is a box push;
between pushes, the player walks freely via flood-fill to reach the next push position. This
dramatically reduces the branching factor from ~4^d to O(boxes × 4).

```
threshold = heuristic(initialState)

while threshold ≤ 100,000:
    result = depthLimitedSearch(initialState, pathCost=0, threshold, pathKeys=Set())

    if result.foundSolution:
        return solution

    threshold = result.minExceeded
```

Each iteration increases the threshold to the lowest cost that exceeded the previous threshold,
ensuring the search explores increasingly deeper paths.

### Cycle Detection

IDA* maintains a `pathKeys` set tracking states on the current search path. If a state is revisited
at the same or higher cost, the branch is pruned. This prevents infinite loops and exponential
explosion in Sokoban puzzles where the player can walk freely.

### Pruning Rules in IDA*

- **Corner-box stuck**: Same as BFS `isInCorner` check.
- **Pattern DB deadlock**: When a pushed box matches a pattern DB entry, add penalty to heuristic.
  If heuristic + pathCost > threshold, prune the branch.
- **Box pushed off-grid**: Standard bounds check.
- **Box pushed into wall**: Standard wall check.
- **Box pushed into another box**: Standard collision check.

## Complexity Comparison

| Metric | BFS (old) | Bidirectional BFS | IDA* (fallback) |
|--------|-----------|-------------------|-----------------|
| **Time** | O(b^d) | ~O(b^(d/2)) | O(b^d) worst case |
| **Space** | O(b^d) | O(b^(d/2)) | O(d) |
| **Optimal** | Yes | Yes | Yes |
| **Memory budget** | 1,000,000 | 500,000 | O(d) (no limit) |
| **Best for** | Shallow puzzles | Medium-deep puzzles | Memory-bound puzzles |
| **Search level** | Move-level | Move-level | Push-level |

For a 10×10 grid with 2 boxes:
- BFS: ~990,000 states max (within old 1M limit)
- Bidirectional BFS: ~1,000 states per frontier (dramatic reduction)
- IDA*: Push-level search with flood-fill reachability; cycle detection prevents explosion

For larger grids or more boxes, the reduction is even more significant.

## Data Flow

```
Main Thread                    Web Worker
─────────────                  ────────────
solvePuzzle(layout)
    │
    ▼
postMessage({ type: 'solve-request', payload })
    │                                │
    │                        ┌─────────────────────┐
    │                        │  Bidirectional BFS   │
    │                        │  (primary, 500K limit)│
    │                        └─────────────────────┘
    │                                │
    │                        ┌─────────────────────┐
    │                        │  IDA* fallback       │
    │                        │  (if BFS exceeds     │
    │                        │   500K states)       │
    │                        └─────────────────────┘
    │                                │
    │                        postMessage({ type: 'solve-result', payload })
    │                                │
    ▼                                │
handle solve-result                (worker dies after result)
```

**No interface contract changes**: The `solvePuzzle` function signature and return type remain
identical. The worker's postMessage protocol is unchanged.

## Output

The solver returns a `Solution` object (unchanged):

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

## Future Optimizations

### 1. Enhanced Stuck Detection
Additional pruning rules beyond corner-box detection:
- **Double-box corridor detection**: Two boxes adjacent in a corridor where both are against walls
  on their outer sides.
- **Wall-adjacency chains**: Boxes pushed along a wall where no box has a perpendicular escape.
- **Deadlock detection tables**: Pre-compute common deadlock patterns (e.g., two boxes forming an
  L-shape in a corner).

### 2. State Encoding Optimization
The canonical key is a string built from concatenation. For large state spaces, consider:
- **Integer-based encoding**: Pack row/col into bit fields (e.g., 6 bits per coordinate) for a
  fixed-length integer key.
- **Polynomial rolling hash**: Compute a single hash value for the sorted box positions.
- This would reduce `Map` memory overhead and improve cache locality.

### 3. Worker Lifecycle
The worker is created fresh for each solve request and dies after returning. Consider:
- **Worker pooling**: Keep workers alive and reuse them for subsequent solves.
- **Shared worker**: Allow multiple tabs/frames to share a single worker instance.

### 4. Parallel BFS
For very large puzzles, the BFS frontier could be split across multiple workers, each exploring
a different set of initial moves. Coordination requires a shared `visited` set (e.g., via
`SharedArrayBuffer` or message passing).

### 5. Box-Only State Space (Player Position Irrelevance)
In Sokoban, the player position is critical for determining reachability, but the **box configuration
alone** defines the puzzle topology. A **box-configuration-only** search with reachability checks
(flood-fill from player to push positions) could reduce state space for puzzles with many boxes
but fewer unique box configurations.

---

*Last updated: 2026-12-14 — Updated for bidirectional BFS + IDA* implementation (push-level search, un-pushing backward neighbors, optimal assignment Manhattan).*

