# Research: Solution Caching

**Feature**: 002-solution-caching
**Date**: 2026-11-29

## Research Findings

### Decision: Use browser `localStorage` for cache persistence

**Rationale**: The project constitution's "Browser as State" principle (Principle III) mandates browser-native storage for persistent data. `localStorage` is the simplest API that satisfies this — no dependencies, no build complexity, no server required. The 5-solution cache with metadata is well within the ~5MB per-origin quota (estimated ~100KB total).

**Alternatives considered**:
- `IndexedDB`: More capacity, async API, but adds complexity for a small-cache use case. Overkill for 5 entries.
- `sessionStorage`: Would not survive browser restarts, conflicting with SC-002 (100% retention across restarts).
- In-memory only: Would not survive page reloads, defeating the purpose of caching.

### Decision: LRU eviction with separate saved-layout pool

**Rationale**: The user clarified that the 5-solution limit applies only to non-saved solutions. This creates two pools: a bounded LRU cache (5 entries) and an unbounded saved-layout cache. This prevents saved layouts from filling the cache while ensuring the user's puzzle collection always retains its solutions.

**Alternatives considered**:
- Single combined pool with saved-layout exemption from eviction: Simpler but could allow the cache to grow unbounded if the user saves many layouts.
- Separate key namespaces: Cleaner isolation but adds complexity to the eviction logic.

### Decision: Layout identifier as cache key

**Rationale**: The cache key is the layout's internal ID (not its display name), ensuring stability across layout renames and edits. The layout identifier is already part of the existing `Layout` entity (from 001-puzzle-solver spec), so no new identifier scheme is needed.

**Alternatives considered**:
- Layout hash (hash of layout data): Would detect layout changes but would break cache on rename (same layout, different hash). Internal ID is more stable.
- Layout name: Fragile — names change; not unique if user creates layouts with the same name.

### Decision: Cache key format: `bos:sol:<layoutId>`

**Rationale**: Namespaced keys prevent collision with other app data (saved layouts, settings, etc.). The `bos:` prefix ("Box on Spot") is a simple, consistent namespace convention.

**Alternatives considered**:
- `bos:solution:cache:<layoutId>`: More explicit but longer; the extra depth adds no practical value.
- JSON value as key: Overly complex; localStorage keys should be simple strings.

### Decision: Selective invalidation on app version update

**Rationale**: The user chose option D: preserve cached solutions; only invalidate incompatible entries. This requires a version field in each cached entry to detect format changes. Incompatible entries are removed with user notification.

**Alternatives considered**:
- Invalidate all on version change: Simpler but loses all user data during routine updates.
- Auto-migrate all entries: More complex migration code; low value since solution data format is unlikely to change.

### Decision: Cached solution data format

**Rationale**: Each cached entry stores a serializable object containing:
- `layoutId`: The layout's internal identifier
- `solution`: The move sequence (array of `{from, to, direction}` objects)
- `layoutSnapshot`: The layout state at time of solving (grid, tiles, dimensions)
- `timestamp`: ISO 8601 timestamp of when the solution was computed
- `accessTime`: ISO 8601 timestamp of last access (for LRU ordering)
- `isSaved`: Boolean flag indicating whether the layout is in the saved list
- `version`: Schema version for future migration

**Alternatives considered**:
- Store only the move sequence without layout snapshot: Less data but prevents independent validation of the cached solution.
- Compress the layout snapshot: Unnecessary complexity for entries under 100KB.

### Decision: Auto-display cached solution in playback view

**Rationale**: The user chose option A — the cached solution is auto-displayed in the solution playback view. This delivers the core value (instant access) with minimal user interaction. The component loads the cache on mount and displays the solution if found, or shows a "no solution available" prompt.

**Alternatives considered**:
- Manual load via banner/link: Adds friction; the user expects the solution to be available immediately.
- Cache-only (no auto-display): Defeats the user story of "seeing the cached solution available instantly."
