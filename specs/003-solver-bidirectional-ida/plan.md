# Implementation Plan: Bidirectional BFS + IDA* Solver Optimization

**Branch**: `003-solver-bidirectional-ida` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-solver-bidirectional-ida/spec.md`

## Summary

Replace the current unidirectional BFS solver with a bidirectional BFS primary algorithm that
searches from both the initial state and the goal state simultaneously. When the bidirectional BFS
exceeds 500,000 total states (250,000 per frontier), fall back to IDA* (Iterative Deepening A*)
from scratch using a heuristic combining Manhattan distance with pattern-database deadlock detection.
Both algorithms guarantee optimal solutions. The interface contract with the UI layer remains unchanged.

## Technical Context

**Language/Version**: JavaScript (ES modules), runs in browser Web Worker

**Primary Dependencies**: None — uses only standard Web Worker API and built-in JS data structures
(Map, Set, Array). No new dependencies introduced.

**Storage**: N/A — solver is purely computational; no persistence changes.

**Testing**: Existing test infrastructure (Karma/Jest — to be confirmed); new unit tests for
bidirectional BFS and IDA* algorithms.

**Target Platform**: Both mobile and desktop browsers (mobile-first memory budget of 500,000 states).

**Project Type**: Client-side puzzle solver — pure computation layer, no backend.

**Performance Goals**: Complete puzzles with up to 4 boxes on a 15×15 grid within 10 seconds on
both mobile and desktop browsers. Solve puzzles that previously exceeded the 1,000,000-state BFS limit.

**Constraints**: Memory budget of 500,000 total states for bidirectional BFS (250,000 per frontier).
IDA* fallback must restart from scratch (no partial state transfer). Must preserve optimal solution
guarantee. Must preserve existing corner-box stuck detection as pruning rule.

**Scale/Scope**: Grid sizes up to 20×20, up to 6 boxes (assumed from spec). State space can be
combinatorially large — bidirectional search and heuristic pruning are essential.

**Architecture**: The solver lives in `src/js/solver/Solver.js` and runs inside a Web Worker
(`src/worker/solver-worker.js`). The worker's postMessage interface remains unchanged.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### I. Simplicity First
- **Compliant**: No new external dependencies introduced. Both bidirectional BFS and IDA* use
  only built-in JS data structures (Map, Set, arrays).
- Bidirectional BFS adds complexity over BFS but is justified by the 2× state-space reduction.
- IDA* fallback adds a second algorithm path but keeps memory bounded for mobile.

### II. Thorough Testing
- **Compliant**: New algorithms require dedicated unit tests. Existing BFS test coverage should
  be extended to cover the bidirectional and IDA* paths.
- Both algorithms guarantee optimality, so regression tests on existing solvable puzzles will
  verify correctness.

### III. Browser as State
- **Compliant**: No state management changes. The solver remains a pure computation layer
  with no backend dependency.

**Gate Result**: PASS — no violations.

## Project Structure

### Documentation (this feature)

```text
specs/003-solver-bidirectional-ida/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   └── worker-interface.md   # Worker postMessage contract
└── tasks.md             # Phase 2 output (created by /speckit.tasks)
```

### Source Code (repository root)

```text
src/
├── js/solver/
│   ├── Solver.js            # Updated: bidirectional BFS + IDA* fallback
│   ├── BidirectionalBFS.js  # NEW: bidirectional BFS implementation
│   ├── IDAStar.js           # NEW: iterative deepening A* implementation
│   ├── Heuristic.js         # NEW: Manhattan distance + pattern DB heuristics
│   ├── State.js             # Unchanged
│   ├── Tile.js              # Unchanged
│   ├── Layout.js            # Unchanged
│   ├── Solution.js          # Unchanged
│   ├── Move.js              # Unchanged
│   └── AGENTS.md            # Updated: new files documented
├── worker/
│   └── solver-worker.js     # Updated: imports new modules, adds config
└── tests/
    └── unit/
        ├── BidirectionalBFS.test.js   # NEW
        └── IDAStar.test.js            # NEW
```

**Structure Decision**: Add new modules alongside existing solver files. The existing
`Solver.js` entry point (`solvePuzzle`) is updated to orchestrate bidirectional BFS with IDA*
fallback. The worker imports the updated `solvePuzzle` — no interface changes.

## Complexity Tracking

> No constitution violations to track.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Two algorithms (bidirectional BFS + IDA*) | Bidirectional BFS alone cannot handle all puzzles within 500K memory budget; IDA* provides a bounded-memory fallback | Single BFS was insufficient (1M limit hit on real puzzles) |
| Pattern database heuristic | Pure Manhattan distance is weak for Sokoban deadlock detection; pattern DB captures common stuck configurations | Simpler heuristic would not improve pruning effectiveness |
