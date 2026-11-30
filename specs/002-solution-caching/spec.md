# Feature Specification: Solution Caching

**Feature Branch**: `002-solution-caching`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Store the last 5 most recent solutions locally so that you don't have to recompute. If solving a saved layout, then store for as long as that layout exists."

**GitHub Issue**: [#3](https://github.com/bensmith28/box-on-spot/issues/3)

## Clarifications

### Session 2026-11-29

- Q: What defines a "solution" that gets cached? → A: The complete optimal solution (sequence of moves) returned by the solver for a given layout, including the layout's hash/identifier as the cache key.
- Q: How should the system handle cache eviction when more than 5 solutions exist? → A: Least-recently-used (LRU) eviction — the oldest cached solution is removed when a 6th is added.
- Q: What storage mechanism should be used? → A: Browser localStorage, consistent with the project constitution's "Browser as State" principle.
- Q: How should layout-scoped storage work for saved layouts? → A: Solutions are keyed by layout identifier (name or hash); as long as a saved layout exists in the saved layouts list, its associated solution remains in the cache regardless of the 5-solution limit.
- Q: What happens when a layout is modified and re-solved? → A: The new solution replaces the existing cached solution for that layout; the layout's access time is updated in the LRU ordering.
- Q: When a user navigates to a layout that has a cached solution, where in the UI does the cached solution appear and how is it presented? → A: The cached solution is auto-displayed in the solution playback view, loading immediately as if freshly computed.
- Q: How does the 5-solution LRU limit interact with the saved-layout exemption? → A: The 5-solution LRU limit applies only to non-saved solutions; saved-layout solutions have unlimited retention and are not counted toward the 5-solution cap.
- Q: When the application is updated to a new version, how should cached solutions from previous versions be handled? → A: Cached solutions are preserved; only incompatible entries are selectively invalidated with user notification.
- Q: If a layout's cached solution was already evicted, and the user then saves that layout, what happens? → A: Saving the layout does not affect the cache; the solution is only cached when the layout is solved.

## User Scenarios & Testing

### User Story 1 - View Previously Solved Layouts (Priority: P1)

The user can see a list of their most recently solved layouts and reload the cached solution for any of them **with a load time of <100ms** without recomputing. This saves time and avoids redundant solver work.

**Why this priority**: This is the core value proposition of caching — eliminating unnecessary computation for layouts the user has already solved.

**Independent Test**: A user solves a layout, navigates away, then returns and sees the cached solution displayed automatically in the playback view without recomputation.

**Acceptance Scenarios**:

1. **Given** a layout has been solved and the solution cached, **When** the user navigates to the solution playback view for that layout, **Then** the cached solution is auto-displayed immediately without recomputation
2. **Given** 5 solutions are cached, **When** the user solves a 6th distinct layout, **Then** the least-recently-used solution is evicted and the new solution is stored
3. **Given** a saved layout with a cached solution, **When** the user loads the saved layout, **Then** the cached solution is restored and available for playback

### User Story 2 - Manage Cached Solutions (Priority: P2)

The user can view which solutions are cached, clear individual cached solutions, or clear all cached solutions. This gives the user control over storage usage and stale data.

**Why this priority**: Users need to manage their cache, especially when storage fills up or when layouts are no longer relevant.

**Independent Test**: A user can clear a specific cached solution or all cached solutions, and the cache reflects these changes immediately.

**Acceptance Scenarios**:

1. **Given** multiple cached solutions, **When** the user clears one, **Then** that solution is removed and the remaining solutions shift in the LRU order
2. **Given** cached solutions, **When** the user clears all cache, **Then** all cached solutions are removed and the cache is empty
3. **Given** a layout with a cached solution, **When** the user modifies the layout and resubmits, **Then** the old cached solution is replaced by the new one

### User Story 3 - Layout-Scoped Solution Persistence (Priority: P1)

When a layout is saved, its associated solution remains cached as long as the layout exists, regardless of the 5-solution LRU limit. This ensures that saved layouts always have their solution available.

**Why this priority**: Saved layouts are the user's puzzle collection; each should retain its solution for immediate access.

**Independent Test**: A saved layout's solution persists across cache evictions and browser restarts, as long as the layout remains saved.

**Acceptance Scenarios**:

1. **Given** a saved layout with a cached solution, **When** the cache evicts other solutions due to the 5-solution limit, **Then** the saved layout's solution is preserved
2. **Given** a saved layout, **When** the user deletes the saved layout, **Then** its associated cached solution is also removed
3. **Given** a saved layout, **When** the browser is closed and reopened, **Then** the cached solution for the saved layout is restored from localStorage

---

### Edge Cases

- What happens when localStorage is full? The system should gracefully handle storage errors by evicting the least-recently-used **non-saved** solution and notifying the user. **If no non-saved entries are available to evict, the user is notified that caching is temporarily unavailable.**
- What happens when a layout is renamed? The cached solution should follow the layout under its new name; the cache key should be based on the layout's internal identifier, not its display name.
- What happens when the solver produces a different solution for the same layout (e.g., multiple optimal solutions of equal length)? The new solution replaces the old one; the layout's access time is updated.
- What happens when the user clears their browser data? All cached solutions are lost; the next solve will recompute and re-cache.
- What happens when the application is updated to a new version? Cached solutions are preserved; only incompatible entries are selectively invalidated with user notification.
- What happens when a layout has no cached solution but the user tries to display it? The system should indicate that no solution is available and prompt the user to solve the layout.

## Requirements

### Functional Requirements

- **FR-001**: System MUST cache up to 5 most recently used solutions in browser localStorage
- **FR-002**: System MUST use least-recently-used (LRU) eviction on non-saved solutions when the 5-solution limit is exceeded; saved-layout solutions are exempt from this limit and retain unlimited retention
- **FR-003**: System MUST key cached solutions by layout identifier **that is stable across layout renames and edits** so that each layout maps to its own solution
- **FR-004**: System MUST persist cached solutions to localStorage so they survive browser restarts
- **FR-005**: System MUST retain a cached solution for any layout that exists in the saved layouts list, regardless of the 5-solution LRU limit; **(Note: saving a layout does not create a cache entry — the entry is created only when the layout is solved.)** saving a layout does not automatically affect the cache
- **FR-006**: System MUST remove a cached solution when its associated saved layout is deleted
- **FR-007**: System MUST update the access time of a cached solution when its layout is loaded or modified, maintaining correct LRU ordering
- **FR-008**: System MUST replace an existing cached solution when a layout is re-solved with a new solution
- **FR-009**: System MUST display a list of cached solutions to the user, showing layout name and date solved
- **FR-010**: System MUST allow the user to clear individual cached solutions or all cached solutions
- **FR-011**: System MUST gracefully handle localStorage quota exceeded errors by evicting the LRU solution and notifying the user
- **FR-012**: System MUST restore a cached solution automatically when a saved layout is loaded, without recomputation
- **FR-013**: System MUST indicate when no solution is available for a layout and offer to compute one
- **FR-014**: A cached solution includes the complete move sequence, the layout state at the time of solving, and metadata (timestamp, layout name)

### Key Entities

- **CachedSolution**: A persisted solution entry containing the move sequence, layout state snapshot, layout identifier, timestamp, and access metadata. Stored in localStorage under a structured key.
- **SolutionCache**: The in-memory and persisted collection of up to 5 cached solutions, implementing LRU ordering. Manages eviction, access updates, and layout-scoped retention.
- **LayoutIdentifier**: A unique identifier for a puzzle layout (internal ID), used as the cache key. Separate from the user-assigned layout name.

## Success Criteria

### Measurable Outcomes

- **SC-001**: Cached solutions load instantly (< 100ms) without triggering solver recomputation
- **SC-002**: 100% of saved layouts retain their cached solutions across browser restarts
- **SC-003**: LRU eviction removes the non-saved entry with the **oldest `accessTime`** when the 5-solution limit is exceeded; saved-layout entries are **never evicted** by LRU.
- **SC-004**: Users can view and manage all cached solutions **without unintended data loss during standard cache operations** (clear, evict, replace).
- **SC-005**: localStorage storage overhead for 5 cached solutions remains under 100KB total

## Assumptions

- Browser localStorage is available and has sufficient quota (typically 5-10MB per origin) for caching 5 solutions
- The layout identifier remains stable across layout renames and edits (internal ID, not name-based)
- Cached solutions are browser-specific; there is no cross-device or cross-user synchronization
- The solver produces deterministic results for the same layout (same input → same output), so cache invalidation by layout ID is sufficient
- Solutions are stored as serializable data structures that can be safely stored in localStorage strings
- The project constitution's "Browser as State" principle governs this feature's storage approach
