# Data Model: Solution Caching

**Feature**: 002-solution-caching
**Date**: 2026-11-29

## Overview

This document defines the data structures used by the solution caching feature. All data is persisted in browser `localStorage` under a namespaced key prefix (`bos:sol:`).

## Entities

### CachedSolution

A single cached solution entry stored in `localStorage`.

| Field | Type | Description |
|---|---|---|
| `layoutId` | `string` | Internal identifier of the puzzle layout (cache key) |
| `solution` | `Move[]` | Ordered sequence of moves in the solution |
| `layoutSnapshot` | `LayoutSnapshot` | Grid state at time of solving (dimensions, tile placements) |
| `timestamp` | `string` | ISO 8601 timestamp when the solution was computed |
| `accessTime` | `string` | ISO 8601 timestamp of last access (for LRU ordering) |
| `isSaved` | `boolean` | Whether the layout exists in the saved layouts list |
| `version` | `number` | Schema version for future migration |

**Derived key**: `bos:sol:${layoutId}`

### Move

A single move in a solution sequence.

| Field | Type | Description |
|---|---|---|
| `direction` | `"up" \| "down" \| "left" \| "right"` | Direction of the player move |
| `from` | `{ row: number, col: number }` | Player position before the move (1-based) |
| `to` | `{ row: number, col: number }` | Player position after the move (1-based) |
| `pushedBox?` | `{ from: { row: number, col: number }, to: { row: number, col: number } }` | Optional box push details (present only for box pushes) |

### LayoutSnapshot

A snapshot of the puzzle layout at the time of solving.

| Field | Type | Description |
|---|---|---|
| `dimensions` | `{ rows: number, cols: number }` | Grid dimensions |
| `tiles` | `TileEntry[]` | Array of placed tiles within the playable area |
| `playerStart` | `{ row: number, col: number }` | Player start position |
| `boxStarts` | `{ row: number, col: number }[]` | Box start positions |
| `boxEnds` | `{ row: number, col: number }[]` | Box end positions |
| `name` | `string` | User-assigned layout name |

### TileEntry

A single tile placement in the layout snapshot.

| Field | Type | Description |
|---|---|---|
| `row` | `number` | Row position (1-based) |
| `col` | `number` | Column position (1-based) |
| `type` | `"empty" \| "wall" \| "boxStart" \| "boxEnd" \| "playerStart"` | Tile type |

### SolutionCache (In-Memory)

The in-memory representation of the active cache.

| Field | Type | Description |
|---|---|---|
| `entries` | `Map<string, CachedSolution>` | Keyed by `layoutId`; LRU ordering maintained by insertion order |
| `maxSize` | `number` | Maximum non-saved entries (5) |
| `isDirty` | `boolean` | Whether pending writes need to be persisted |

## Persistence Layer

### localStorage Key Schema

| Key Pattern | Value Type | Description |
|---|---|---|
| `bos:cache:meta` | `{ version: number, entries: string[] }` | Metadata: schema version + list of cached layout IDs (for LRU ordering) |
| `bos:sol:${layoutId}` | `string` (JSON) | Serialized `CachedSolution` entry |

### Schema Version

- Current version: `1`
- On version mismatch during read, the cache detects incompatible entries and selectively invalidates them with user notification.
- **Compatibility rules**: Entries with a matching major version (e.g., current 1.x vs stored 1.x) are forward-compatible and retained. Entries with a different major version are incompatible and are selectively invalidated with user notification.

## Relationships

```
SolutionCache (in-memory)
├── entries (Map<layoutId, CachedSolution>)
│   ├── CachedSolution.layoutId → LayoutIdentifier (unique key)
│   ├── CachedSolution.solution → Move[] (ordered sequence)
│   └── CachedSolution.layoutSnapshot → LayoutSnapshot
│       └── LayoutSnapshot.tiles → TileEntry[]
│
├── SavedLayouts (from existing feature 001)
│   └── SavedLayout.id → CachedSolution.layoutId (correlation)
│
└── LayoutService (existing feature 001)
    ├── onDelete(SavedLayout.id) → removes CachedSolution for that id
    └── onLoad(SavedLayout.id) → triggers CachedSolution restore
```

## Lifecycle

1. **Create**: After solver returns a solution → write to cache (LRU update)
2. **Read**: On layout load → check cache, return if found
3. **Update**: On layout re-solve → replace entry, update `accessTime`
4. **Evict**: When non-saved entries exceed 5 → remove LRU entry
5. **Delete**: On saved-layout deletion → remove cache entry
6. **Persist**: On every mutation → write to `localStorage`
