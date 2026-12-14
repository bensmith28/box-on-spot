# Research: Bidirectional BFS + IDA* Solver Optimization

## Research Tasks

All `NEEDS CLARIFICATION` items from the Technical Context were resolved in the spec's
clarification session (2026-12-14). No additional research was needed.

## Decisions

### Decision 1: Bidirectional BFS as Primary Algorithm

**Decision**: Implement bidirectional BFS as the primary search algorithm, searching from both
the initial state and the goal state simultaneously.

**Rationale**:
- Bidirectional BFS reduces the effective state space from O(b^d) to approximately O(b^(d/2)),
  which is a dramatic improvement for deep puzzles.
- The spec explicitly chose this over A* as primary (clarification session).
- BFS guarantees optimality, matching the existing solver's guarantee.
- The bidirectional approach is well-suited to Sokoban because the goal condition is defined
  by box positions only (player position is irrelevant to the goal check).

**Alternatives considered**:
- **A*** with Manhattan heuristic: Good for focused search but memory-intensive with large
  open sets. Less effective than bidirectional BFS for Sokoban's symmetric state space.
- **Pure IDA***: Memory-efficient but slower for shallow solutions. Chosen as fallback only.
- **Pattern database-only**: Too narrow; pattern DBs must be combined with Manhattan distance
  for effective Sokoban solving.

### Decision 2: IDA* Fallback with Combined Heuristic

**Decision**: When bidirectional BFS exceeds 500,000 total states, fall back to IDA* using
Manhattan distance + pattern database heuristic.

**Rationale**:
- Manhattan distance is the standard Sokoban heuristic and is admissible (never overestimates).
- Pattern database entries for common deadlock patterns (corner-box stuck, double-box corridor)
  add targeted pruning that Manhattan distance alone misses.
- IDA* uses O(d) memory instead of O(b^d), making it suitable for memory-constrained mobile browsers.
- Restarting from scratch (per spec) keeps the implementation simpler and avoids state-transfer bugs.

**Alternatives considered**:
- **Manhattan-only heuristic**: Simpler but less effective pruning on deadlock-heavy puzzles.
- **Pre-computed pattern DB**: Would require static data files; dynamic pattern generation
  (computing on first access) is more flexible and avoids bundle size concerns.
- **LP-based deadlock detection**: More accurate but computationally expensive per state.

### Decision 3: Memory Budget — 500,000 Total States (250,000 per Frontier)

**Decision**: Bidirectional BFS stops at 500,000 total states explored (250,000 per frontier).

**Rationale**:
- Mobile browsers have significantly lower memory budgets than desktop browsers.
- 250,000 per frontier provides enough exploration depth for most puzzles while fitting
  comfortably within mobile Web Worker memory limits (~256MB typical).
- The spec explicitly set this threshold (clarification session).

**Alternatives considered**:
- **Lower budget (200,000)**: More conservative but triggers IDA* too early for medium puzzles.
- **Higher budget (1,000,000)**: Matches old BFS limit but defeats the purpose of the optimization.
- **Dynamic budget**: Adapt to available memory — too complex and unreliable across browsers.

### Decision 4: State Representation — Box Positions Only for Bidirectional Search

**Decision**: For bidirectional BFS, the goal check uses box positions only (player position
is irrelevant to goal detection). The reverse search uses box-position-only states.

**Rationale**:
- In Sokoban, the goal is defined by box positions, not player position.
- A box-position-only state representation reduces the bidirectional state space by eliminating
  player-position permutations that don't affect goal detection.
- Meeting-point detection between frontiers checks for matching box configurations.

**Alternatives considered**:
- **Full state (player + boxes)**: More accurate but larger state space. Player position is
  only relevant for reachability, not goal detection.
- **Box positions + reachability flag**: More complex but could reduce states further.
  Deferred to future optimization.

### Decision 5: Pattern Database — Dynamic Generation

**Decision**: Pattern database entries are generated dynamically at runtime based on the current
puzzle's box-goal configuration, not loaded from static files.

**Rationale**:
- Each puzzle has a unique box-goal layout; static pattern DBs would be puzzle-specific and
  require maintaining many files.
- Dynamic generation computes patterns for the current puzzle's deadlock-prone regions
  (e.g., corners near box goals).
- Avoids bundle size overhead and keeps the solver self-contained.

**Alternatives considered**:
- **Static pattern DB files**: Would need one per puzzle layout — impractical.
- **No pattern DB**: Rely on Manhattan distance only — less effective pruning.

## Technology Choices

### Bidirectional BFS Implementation
- Use two queues and two visited Maps (forward and backward).
- Alternate expansion between frontiers for balanced exploration.
- Detect meeting point when a state in one frontier has a matching box configuration in the other.
- Meeting point detection uses box-position canonical key (player position may differ).

### IDA* Implementation
- Iterative deepening with cost = path_cost + heuristic.
- Threshold starts at heuristic(initial state) and increases each iteration.
- Heuristic = sum of Manhattan distances for each box to nearest goal + pattern DB penalty.
- Prune branches where a pushed box lands in a deadlock pattern from the DB.

### Heuristic Design
- **Manhattan component**: For each box, compute minimum Manhattan distance to any box goal position.
  Sum across all boxes. This is admissible because each box must move at least this many times.
- **Pattern DB component**: Pre-compute deadlock patterns (corner-box stuck, double-box corridor)
  for the current puzzle layout. Add a small penalty when a state matches a pattern.

## Data Flow Changes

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
    │                        │  (primary)           │
    │                        │  500K state limit    │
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
