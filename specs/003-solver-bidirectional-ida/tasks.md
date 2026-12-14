# Tasks: Bidirectional BFS + IDA* Solver Optimization

**Input**: Design documents from `/specs/003-solver-bidirectional-ida/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Not explicitly requested in the feature specification — unit test tasks included for quality assurance of the new algorithms.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)

## Path Conventions

- `src/js/solver/` — solver module source files
- `src/worker/solver-worker.js` — Web Worker entry point
- `docs/solver-algorithm.md` — algorithm documentation
- `src/js/solver/AGENTS.md` — solver module documentation
- `tests/unit/` — unit test files

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Review existing codebase context and confirm integration points.

- [ ] T001 Review existing Solver.js, State.js, Move.js, Solution.js, Layout.js to confirm current interface contract
- [ ] T001b Confirm testing framework (Karma or Jest) and add to project's test configuration

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Create new solver modules that both bidirectional BFS and IDA* depend on. These MUST be complete before any user story implementation.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T002 Create `src/js/solver/BidirectionalBFS.js` — implement forward frontier (per `BidirectionalSearchState.direction` = 'forward'), backward frontier (per `BidirectionalSearchState.direction` = 'backward'), alternating expansion, and meeting-point detection using `MeetingPoint.boxKey` for box-only canonical keys; `MeetingPoint.totalDepth` = forwardDepth + backwardDepth
- [ ] T003 [P] Create `src/js/solver/Heuristic.js` — implement Manhattan distance heuristic (sum per-box min distance to nearest box goal) and pattern database generation for deadlock patterns per `PatternDatabaseEntry.patternType` enum ('corner', 'double-box-corridor', 'wall-chain')
- [ ] T004 [P] Create `src/js/solver/IDAStar.js` — implement iterative deepening A* with cost threshold management, heuristic evaluation using Heuristic.js, and pruning on threshold exceedance

---

## Phase 3: User Story 1 — Create a complex puzzle and get a solution quickly (Priority: P1) 🎯 MVP

**Goal**: Implement bidirectional BFS as the primary search algorithm with a 500,000-state memory budget, integrated into the existing solver entry point.

**Independent Test**: Create a puzzle layout that previously hit the 1,000,000-state BFS limit, run the solver, and verify the solver returns a valid optimal solution within 5 seconds using bidirectional BFS (not the old BFS).

### Tests for User Story 1

- [ ] T005 [P] [US1] Unit test for BidirectionalBFS meeting-point detection per `MeetingPoint.boxKey` and `MeetingPoint.totalDepth` in `tests/unit/BidirectionalBFS.test.js`
- [ ] T006 [P] [US1] Unit test for BidirectionalBFS memory budget enforcement (500K limit) in `tests/unit/BidirectionalBFS.test.js`

### Implementation for User Story 1

- [ ] T007 [US1] Update `src/js/solver/Solver.js` — replace unidirectional BFS with bidirectional BFS orchestration, maintaining 500,000-state total memory budget (250,000 per frontier), and integrate IDA* fallback trigger
- [ ] T008 [US1] Update `src/worker/solver-worker.js` — import BidirectionalBFS, Heuristic, and IDAStar modules, pass memory budget config to `solvePuzzle`
- [ ] T009 [US1] Verify solution reconstruction works correctly through the bidirectional meeting point (forward path + backward path combined)

**Checkpoint**: At this point, User Story 1 should be fully functional — bidirectional BFS solves puzzles the old BFS could not, within the 500K memory budget.

---

## Phase 4: User Story 2 — Solve puzzles that were previously impossible (Priority: P2)

**Goal**: Implement IDA* fallback with Manhattan distance + pattern database heuristic, triggered when bidirectional BFS exceeds 500,000 states.

**Independent Test**: Create a puzzle with a state space exceeding 500,000 states, run the solver, and verify IDA* fallback activates and returns a valid optimal solution within 10 seconds.

### Tests for User Story 2

- [ ] T010 [P] [US2] Unit test for Heuristic.js `HeuristicResult.manhattanDistance` computation (sum of per-box min Manhattan distance to nearest box goal) in `tests/unit/Heuristic.test.js`
- [ ] T011 [P] [US2] Unit test for Heuristic.js `PatternDatabaseEntry.patternType` detection ('corner', 'double-box-corridor', 'wall-chain') and `PatternDatabaseEntry.penalty` application in `tests/unit/Heuristic.test.js`
- [ ] T012 [P] [US2] Unit test for IDAStar.js `IDA*Iteration.threshold` progression, `IDA*Iteration.minExceeded` computation, and `IDA*Iteration.foundSolution` in `tests/unit/IDAStar.test.js`

### Implementation for User Story 2

- [ ] T013 [US2] Implement Manhattan distance heuristic in `src/js/solver/Heuristic.js` — for each box, compute minimum Manhattan distance to any box goal, sum across all boxes; populate `HeuristicResult.manhattanDistance`
- [ ] T014 [US2] Implement pattern database generation in `src/js/solver/Heuristic.js` — dynamically detect deadlock patterns per `PatternDatabaseEntry.patternType` ('corner', 'double-box-corridor', 'wall-chain') for the current puzzle layout; populate `PatternDatabaseEntry.affectedBoxes` and `PatternDatabaseEntry.penalty`
- [ ] T015 [US2] Implement iterative deepening in `src/js/solver/IDAStar.js` — per `IDA*Iteration.threshold` (cost threshold), `IDA*Iteration.minExceeded` (next threshold), depth-limited search, threshold update on min-exceeded
- [ ] T016 [US2] Integrate IDA* fallback into `src/js/solver/Solver.js` — trigger when bidirectional BFS exceeds 500K states, restart search from scratch using IDA*
- [ ] T017 [US2] Verify IDA* heuristic admissibility: ensure `HeuristicResult.total` (manhattanDistance + patternPenalty) satisfies invariant `total ≥ 0 and total ≤ actual remaining moves` (per data-model.md)

**Checkpoint**: At this point, User Stories 1 AND 2 should both work — bidirectional BFS handles medium puzzles, IDA* fallback handles memory-bound puzzles.

---

## Phase 5: User Story 3 — See optimal solutions for all solvable puzzles (Priority: P3)

**Goal**: Ensure correctness across all edge cases — verify optimality matches the previous BFS solver, handle zero-box puzzles, large grids, and unsolvable detection.

**Independent Test**: Compare the new solver's move count against the old BFS solver on all puzzles the old solver could solve — verify move counts match exactly (optimality preserved).

### Tests for User Story 3

- [ ] T018 [P] [US3] Regression test comparing new solver output against old BFS solver on known solvable puzzles in `tests/unit/regression.test.js`
- [ ] T019 [P] [US3] Edge case tests for zero-box puzzles, unsolvable puzzles, and large grids in `tests/unit/edge-cases.test.js`

### Implementation for User Story 3

- [ ] T020 [US3] Handle zero-box puzzle edge case — return immediately as trivially solved (per spec)
- [ ] T021 [US3] Verify corner-box stuck detection (`isInCorner`) is preserved and correct in both bidirectional BFS and IDA* pruning paths
- [ ] T022 [US3] Test large grid handling (up to 20×20) — ensure algorithm does not waste time exploring unreachable areas
- [ ] T023 [US3] Verify unsolvable puzzle detection — ensure prompt detection without exhausting old 1M limit, particularly for box-permanently-stuck-in-corner scenarios

**Checkpoint**: All user stories should now be independently functional with correctness verified against the original BFS solver.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Documentation updates, code quality, and validation.

- [ ] T024 [P] Verify worker postMessage contract unchanged: diff current solver-worker.js postMessage protocol against `contracts/worker-interface.md`
- [ ] T025 [P] Update `docs/solver-algorithm.md` — document bidirectional BFS algorithm, IDA* fallback, complexity comparison, and data flow changes
- [ ] T026 [P] Update `src/js/solver/AGENTS.md` — document new modules (BidirectionalBFS.js, Heuristic.js, IDAStar.js)
- [ ] T027 Run quickstart.md validation scenarios (Scenario 1–5) to verify end-to-end correctness
- [ ] T028 Benchmark solvable puzzle range: compare puzzles solvable by old BFS (1M limit) vs. new bidirectional BFS + IDA* solver; verify ≥2× expansion in grid size or box count (per SC-003)
- [ ] T029 Performance benchmarking — verify puzzles with up to 4 boxes on 15×15 grid complete within 10 seconds on mobile and desktop browsers

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — **BLOCKS** all user stories
- **User Stories (Phase 3–5)**: All depend on Foundational phase completion
  - Stories can proceed in parallel (if staffed)
  - Or sequentially in priority order (P1 → P2 → P3)
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) — No dependencies on other stories. **MVP scope.**
- **User Story 2 (P2)**: Can start after Foundational (Phase 2) — Depends on BidirectionalBFS.js (T002), Heuristic.js (T003), IDAStar.js (T004) being complete. May integrate with US1 but is independently testable.
- **User Story 3 (P3)**: Can start after Foundational (Phase 2) — Depends on US1 and US2 implementations being complete for regression testing.

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- Models before services
- Core implementation before integration
- Story complete before moving to next priority

### Parallel Opportunities

- **Phase 2**: T003 and T004 can run in parallel (Heuristic.js and IDAStar.js are independent files)
- **Phase 3**: T005 and T006 (unit tests) can run in parallel with T007 (implementation)
- **Phase 4**: T010, T011, T012 (unit tests) can run in parallel; T013 and T014 (Heuristic.js work) can run in parallel
- **Phase 5**: T018 and T019 (regression tests) can run in parallel
- **Phase 6**: T024 and T025 (documentation) can run in parallel

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 together:
Task: "Unit test for BidirectionalBFS meeting-point detection in tests/unit/BidirectionalBFS.test.js"
Task: "Unit test for BidirectionalBFS memory budget enforcement in tests/unit/BidirectionalBFS.test.js"

# Launch implementation tasks:
Task: "Update Solver.js with bidirectional BFS orchestration in src/js/solver/Solver.js"
Task: "Update solver-worker.js imports in src/worker/solver-worker.js"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (T002, T003, T004)
3. Complete Phase 3: User Story 1 (T005–T009)
4. **STOP and VALIDATE**: Test bidirectional BFS independently on puzzles that previously hit the 1M state limit
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1 (bidirectional BFS primary)
   - Developer B: User Story 2 (IDA* fallback)
   - Developer C: User Story 3 (edge cases & regression)
3. Stories complete and integrate independently

---

## Notes

- **[P]** tasks = different files, no dependencies
- **[Story]** label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
