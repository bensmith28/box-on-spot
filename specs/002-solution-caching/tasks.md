---

description: "Task list for solution caching feature implementation"

---

# Tasks: Solution Caching

**Input**: Design documents from `/specs/002-solution-caching/`
**Branch**: `002-solution-caching`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/cache-api.md, quickstart.md

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- Paths shown below assume single project per plan.md structure

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the feature directory structure and establish the foundation.

- [ ] T001 Create `src/cache/` directory for the caching module
- [ ] T002 Create `src/components/solution-view/` directory for the solution display component
- [ ] T003 Create `tests/unit/cache/` directory for cache unit tests

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core cache infrastructure that MUST be complete before any user story can be implemented.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T004 Implement cache key derivation in `src/cache/cache-key.ts` — derive `bos:sol:${layoutId}` key from layout identifier; key must be stable across layout renames (data-model.md: `CachedSolution.layoutId`, `LayoutIdentifier`)
- [ ] T005 [P] Implement `CacheStorage` service in `src/cache/cache-storage.ts` — localStorage read/write abstraction with `read`, `write`, `remove`, `clearAll`, `getMeta`, `setMeta` methods per contracts/cache-api.md; handle `QuotaExceededError`, `SecurityError`, and `JSONParseError` with graceful recovery
- [ ] T006 [P] Implement `SolutionCache` class in `src/cache/solution-cache.ts` — in-memory LRU cache with `Map<string, CachedSolution>` entries, `maxSize: 5` for non-saved entries, `isDirty` flag; implement `get`, `set`, `delete`, `clear`, `list`, `has` methods per contracts/cache-api.md
- [ ] T007 [P] Implement LRU eviction logic in `src/cache/cache-eviction.ts` — separate bounded pool (5 entries) for non-saved solutions and unbounded pool for saved-layout solutions; evict LRU non-saved entry when count exceeds 5 (data-model.md: `SolutionCache.maxSize`, `SolutionCache.entries`)
- [ ] T008 Define TypeScript types for `CachedSolution`, `Move`, `LayoutSnapshot`, `TileEntry`, `CachedSolutionSummary` in `src/cache/types.ts` — include all constrained fields from data-model.md with their exact types and constraints (data-model.md: `CachedSolution.layoutId`, `CachedSolution.solution`, `CachedSolution.timestamp`, `CachedSolution.accessTime`, `CachedSolution.isSaved`, `CachedSolution.version`, `Move.direction`, `Move.from`, `Move.to`, `Move.pushedBox?`, `LayoutSnapshot.dimensions`, `LayoutSnapshot.tiles`, `LayoutSnapshot.playerStart`, `LayoutSnapshot.boxStarts`, `LayoutSnapshot.boxEnds`, `LayoutSnapshot.name`, `TileEntry.row`, `TileEntry.col`, `TileEntry.type`)

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - View Previously Solved Layouts (Priority: P1) 🎯 MVP

**Goal**: Auto-display cached solutions in the solution playback view without recomputation. When a user navigates to a layout with a cached solution, the solution loads immediately (<100ms).

**Independent Test**: A user solves a layout, navigates away, then returns and sees the cached solution displayed automatically in the playback view without any solver loading indicator.

### Implementation for User Story 1

- [ ] T009 [US1] Integrate cache `set()` into the solver workflow in `src/services/layout-service.ts` — after solver returns a solution, call `SolutionCache.set()` with the new `CachedSolution` (data-model.md: `CachedSolution.layoutId`, `CachedSolution.solution`, `CachedSolution.layoutSnapshot`, `CachedSolution.timestamp`, `CachedSolution.accessTime`, `CachedSolution.isSaved`, `CachedSolution.version`)
- [ ] T010 [US1] Integrate cache `get()` into the solution playback view in `src/components/solution-view/SolutionView.tsx` — on mount, call `SolutionCache.get(layoutId)`; if result is found, auto-display the solution immediately without triggering solver; if `null`, show "no solution available" prompt per spec.md FR-013
- [ ] T011 [US1] Implement LRU access-time update in `SolutionCache.get()` — update `accessTime` and reorder LRU ordering on every read (data-model.md: `CachedSolution.accessTime`)
- [ ] T012 [US1] Implement `isSaved` flag population — when `SolutionCache.set()` is called, check if the layout exists in the saved layouts list and set `isSaved: true` accordingly (data-model.md: `CachedSolution.isSaved`)

**Checkpoint**: At this point, User Story 1 is fully functional — cached solutions auto-display in the playback view without recomputation.

---

## Phase 4: User Story 2 - Manage Cached Solutions (Priority: P2)

**Goal**: Allow users to view cached solutions, clear individual entries, and clear all cache.

**Independent Test**: A user can clear a specific cached solution or all cached solutions, and the cache reflects these changes immediately.

### Implementation for User Story 2

- [ ] T013 [US2] Implement cache list display in `src/components/solution-view/CacheList.tsx` — show layout name, date solved, and isSaved flag for each cached entry; use `SolutionCache.list()` to populate (data-model.md: `CachedSolutionSummary.layoutId`, `CachedSolutionSummary.layoutName`, `CachedSolutionSummary.timestamp`, `CachedSolutionSummary.isSaved`)
- [ ] T014 [US2] Implement "clear individual" action in `src/components/solution-view/CacheList.tsx` — call `SolutionCache.delete(layoutId)` when user removes an entry; remaining entries shift in LRU order
- [ ] T015 [US2] Implement "clear all" action in `src/components/solution-view/CacheList.tsx` — call `SolutionCache.clear()` to remove all cache entries and metadata from localStorage
- [ ] T016 [US2] Implement quota-exceeded notification in `src/cache/cache-storage.ts` — when `QuotaExceededError` is caught during write, evict LRU entry, retry, and show non-blocking user notification if eviction still fails (data-model.md: `SolutionCache.entries`)

**Checkpoint**: At this point, User Stories 1 AND 2 are both independently functional.

---

## Phase 5: User Story 3 - Layout-Scoped Solution Persistence (Priority: P1)

**Goal**: Ensure saved layouts retain their cached solutions regardless of the LRU limit, and that deleting a saved layout removes its cache entry.

**Independent Test**: A saved layout's solution persists across cache evictions and browser restarts, as long as the layout remains saved.

### Implementation for User Story 3

- [ ] T017 [US3] Implement saved-layout retention in `src/cache/cache-eviction.ts` — during LRU eviction, skip entries where `isSaved === true`; maintain separate tracking for saved vs. non-saved entries (data-model.md: `CachedSolution.isSaved`)
- [ ] T018 [US3] Implement saved-layout deletion hook in `src/services/layout-service.ts` — when `LayoutService.onDelete(savedLayoutId)` is called, call `SolutionCache.delete(savedLayoutId)` to remove the associated cache entry (data-model.md: `CachedSolution.layoutId`)
- [ ] T027 [US3] Implement saved-layout load hook in `src/services/layout-service.ts` — when `LayoutService.onLoad(savedLayoutId)` is called, call `SolutionCache.get(savedLayoutId)` and auto-display the cached solution in the playback view if found (data-model.md: `CachedSolution.layoutId`)
- [ ] T019 [US3] Implement schema version migration in `src/cache/cache-storage.ts` — on `getMeta()`, compare `meta.version` against current schema version (1); **entries with a major version mismatch are incompatible and are selectively invalidated with user notification; entries with matching major version are forward-compatible and retained unchanged** (data-model.md: `CachedSolution.version`)

**Checkpoint**: All user stories are now independently functional.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Validation, storage optimization, and documentation.

- [ ] T020 [P] Implement storage overhead check in `src/cache/cache-storage.ts` — verify total `bos:sol:*` key sizes remain under 100KB; log warning if approaching limit (data-model.md: `CachedSolution` serialized size)
- [ ] T021 [P] Add unit tests for `SolutionCache` in `tests/unit/cache/solution-cache.test.ts` — test get, set, delete, clear, list, has, LRU ordering, and eviction
- [ ] T022 [P] Add unit tests for `CacheStorage` in `tests/unit/cache/cache-storage.test.ts` — test read, write, remove, clearAll, getMeta, setMeta, error handling
- [ ] T023 [P] Add unit tests for LRU eviction in `tests/unit/cache/cache-eviction.test.ts` — test non-saved eviction at 5-entry limit, saved-layout retention
- [ ] T024 [P] Add integration test for cache + solver flow in `tests/integration/cache-flow.test.ts` — verify end-to-end cache write on solve, cache read on load, auto-display in playback view
- [ ] T025 Run quickstart.md validation scenarios (V1–V10) in `quickstart.md` — execute each validation scenario and record pass/fail
- [ ] T026 Update any relevant documentation with the new cache module structure

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — **BLOCKS** all user stories
- **User Stories (Phase 3–5)**: All depend on Foundational phase completion
  - Stories can proceed in parallel (if staffed) or sequentially in priority order (P1 → P1 → P2)
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) — no dependencies on other stories
- **User Story 3 (P1)**: Can start after Foundational (Phase 2) — integrates with US1's cache infrastructure but independently testable
- **User Story 2 (P2)**: Can start after Foundational (Phase 2) — integrates with US1's cache but independently testable

### Within Each User Story

- Models/types before services
- Services before UI components
- Core implementation before integration
- Story complete before moving to next priority

### Parallel Opportunities

- Phase 2 tasks T005, T006, T007, T008 can run in parallel (different files, no interdependencies)
- Once Foundational phase completes, all user stories can start in parallel
- Phase 6 tasks T021–T025 can run in parallel (different test files)

---

## Parallel Example: Phase 2 (Foundational)

```bash
# Launch all foundational tasks together (different files, no dependencies):
Task: "Implement CacheStorage service in src/cache/cache-storage.ts"
Task: "Implement SolutionCache class in src/cache/solution-cache.ts"
Task: "Implement LRU eviction logic in src/cache/cache-eviction.ts"
Task: "Define TypeScript types in src/cache/types.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently (run quickstart.md V1)
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 3 → Test independently → Deploy/Demo
4. Add User Story 2 → Test independently → Deploy/Demo
5. Complete Phase 6: Polish & validation

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1
   - Developer B: User Story 3
   - Developer C: User Story 2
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
- All constrained data-model fields are explicitly cited in implementing task descriptions
