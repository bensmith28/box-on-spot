# Feature Specification: Solver Optimization — Bidirectional BFS and IDA*

**Feature Branch**: `003-solver-bidirectional-ida`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "I would like to update the solving algorithm with the first two areas: Bidirectional BFS and IDA"

## Clarifications

### Session 2026-12-14

- Q: Which algorithm approach should be the primary optimization strategy — implementing both bidirectional BFS and IDA* together, or choosing one as the main algorithm with the other as a fallback? → A: Bidirectional BFS as primary, IDA* as fallback for memory-bound cases.
- Q: For the IDA* fallback, which heuristic function should guide the search — Manhattan distance, a pattern database, or a combination of both? → A: Combination of Manhattan distance + pattern database for deadlock patterns.
- Q: What is the maximum memory budget for the solver on the target platform — specifically, how many search states should the bidirectional BFS be allowed to store before triggering the IDA* fallback? → A: 500,000 states total (250,000 per frontier).
- Q: On which target platforms must the solver operate — is mobile browser support required, or is desktop browser sufficient for the initial release? → A: Both mobile and desktop browsers (mobile-first design).
- Q: When the bidirectional BFS memory budget is exceeded and the solver falls back to IDA*, should the IDA* search restart from the initial state from scratch, or should it use any partial information gathered during the bidirectional BFS search? → A: Restart IDA* from scratch (clean slate).

## User Scenarios & Testing

### User Story 1 — Create a complex puzzle and get a solution quickly (Priority: P1)

A user designs a puzzle with multiple boxes and a moderately complex layout. They tap "Solve" and want to see a solution returned in a reasonable time, rather than waiting for the BFS to exhaust the state limit and fail.

**Why this priority**: The core value proposition of the application is solving puzzles. If the solver fails or is too slow, the primary user experience breaks.

**Independent Test**: Can be fully tested by creating a puzzle layout that currently hits the state limit, running the solver, and verifying the result is returned within a defined time bound with a valid solution.

**Acceptance Scenarios**:

1. **Given** a puzzle layout that previously caused the solver to hit the 1,000,000-state limit, **When** the user requests a solution, **Then** the solver returns a valid solution within 5 seconds.
2. **Given** a puzzle layout that currently returns "unsolvable" due to state-limit exhaustion, **When** the user requests a solution, **Then** the solver finds and returns the optimal solution.
3. **Given** a simple puzzle that already solved quickly, **When** the user requests a solution, **Then** the solver still returns a correct solution without regression in correctness.

---

### User Story 2 — Solve puzzles that were previously impossible (Priority: P2)

A user creates a puzzle with a large number of boxes or a wide-open grid where the BFS state space is combinatorially large. The current solver gives up before finding a solution. The user expects the improved algorithm to handle these cases.

**Why this priority**: Expands the range of solvable puzzles, directly increasing the application's usefulness and the user's ability to share and enjoy complex puzzles.

**Independent Test**: Can be tested by constructing a puzzle known to exceed the current state limit, running the solver, and verifying it produces a valid solution (not "unsolvable").

**Acceptance Scenarios**:

1. **Given** a puzzle with a state space exceeding 1,000,000 states, **When** the solver runs, **Then** it finds a solution without hitting the previous state limit.
2. **Given** a puzzle with 4+ boxes on a grid larger than 10×10, **When** the solver runs, **Then** it returns a solution within 10 seconds.

---

### User Story 3 — See optimal solutions for all solvable puzzles (Priority: P3)

The user cares about getting the shortest possible solution. BFS guarantees optimality, but the new algorithm must preserve this guarantee so users don't receive sub-optimal move counts.

**Why this priority**: Puzzle enthusiasts expect optimal solutions. A non-optimal solver would be perceived as broken even if it finds *a* solution quickly.

**Independent Test**: Can be tested by comparing the move count of the new solver against the existing BFS solver on puzzles where the BFS succeeds, verifying the move counts match.

**Acceptance Scenarios**:

1. **Given** a puzzle where the current BFS finds a solution with N moves, **When** the new solver runs on the same puzzle, **Then** it returns a solution with exactly N moves (or fewer).
2. **Given** a puzzle with multiple equally-short solutions, **When** the solver runs, **Then** it returns one valid optimal solution.

---

### Edge Cases

- What happens when the puzzle has no valid solution (e.g., a box permanently stuck in a corner)? The solver should still detect this and return "unsolvable" promptly.
- How does the system handle a puzzle with zero boxes? It should return immediately as trivially solved.
- What if the puzzle grid is extremely large (e.g., 50×50) with few boxes? The algorithm should not waste time exploring unreachable areas.
- How does the solver behave when the start and goal states share no reachable box configurations? It should detect this and report unsolvable.
- What happens when the bidirectional BFS memory budget (500,000 states) is exceeded? The solver falls back to IDA* from scratch (no partial state transfer).

## Requirements

### Functional Requirements

- **FR-001**: The solver MUST find the optimal (fewest-move) solution for all solvable puzzles within the application's grid constraints.
- **FR-002**: The solver MUST correctly detect and report unsolvable puzzles without exhausting the previous 1,000,000-state limit.
- **FR-003**: Users MUST be able to solve puzzles that previously exceeded the state limit and returned "unsolvable."
- **FR-004**: The solver MUST return the same optimal move count as the current BFS solver for all puzzles the current solver can solve.
- **FR-005**: The solver MUST complete within 10 seconds for puzzles with up to 4 boxes on a 15×15 grid on both mobile and desktop browsers.
- **FR-006**: The solver MUST preserve the existing corner-box stuck detection as a pruning rule.
- **FR-007**: The solver MUST maintain the existing interface contract with the UI layer so no changes are required in the application's display or state management code.
- **FR-008**: The solver MUST use bidirectional BFS as the primary search algorithm.
- **FR-009**: The solver MUST fall back to IDA* when bidirectional BFS exceeds 500,000 total states (250,000 per frontier).
- **FR-010**: The IDA* fallback MUST use a heuristic combining Manhattan distance with pattern database entries for common deadlock patterns.
- **FR-011**: The solver MUST operate correctly on both mobile and desktop browsers, with memory budget designed for mobile-first constraints.
- **FR-012**: When the bidirectional BFS memory budget is exceeded, the solver MUST restart the search from the initial state using IDA* (no partial state or heuristic data transferred from bidirectional BFS).

### Key Entities

- **Puzzle Layout**: The complete configuration of a puzzle including grid dimensions, wall positions, player starting position, box starting positions, and box goal positions.
- **Solution**: The result of solving a puzzle, including the sequence of moves, the total move count, the number of states explored, and a boolean indicating whether a solution was found.
- **Search State**: An intermediate state during the search consisting of box positions and the player position, used to explore the solution space.

## Success Criteria

### Measurable Outcomes

- **SC-001**: Puzzles that previously timed out or returned "unsolvable" now return a valid solution in under 10 seconds for grids up to 15×15 with up to 4 boxes.
- **SC-002**: The solver finds optimal solutions (matching the previous algorithm's move count) for 100% of puzzles the previous algorithm could solve.
- **SC-003**: Users can solve puzzles with larger or more complex layouts that were previously unsolvable, expanding the range of solvable puzzles by at least 2× in terms of grid size or box count.
- **SC-004**: No regression in correctness: all puzzles that currently return "unsolvable" continue to return "unsolvable" (no false positives).

## Assumptions

- The application remains client-side only with no backend changes; the algorithm improvement is contained entirely within the existing background computation layer.
- The puzzle grid size used by users in practice does not exceed 20×20, and the number of boxes does not exceed 6.
- The existing corner-box stuck detection heuristic is retained as a baseline pruning rule; additional heuristics may be added as part of the implementation.
- The interface contract between the computation layer and the UI layer remains unchanged so that the UI layer requires no modifications.
- "IDA" refers to Iterative Deepening A* (IDA*), which combines iterative deepening with A* search using a heuristic function.
- Mobile browsers have lower memory budgets than desktop browsers; the 500,000-state budget is designed to fit within mobile Web Worker memory limits.
