# Contract: Solution Cache Service API

**Feature**: 002-solution-caching
**Date**: 2026-11-29

## Overview

This contract defines the public API of the `SolutionCache` service that other components interact with.

## Interface: `SolutionCache`

### `get(layoutId: string): CachedSolution \| null`

Retrieve a cached solution for a given layout.

- **Parameters**: `layoutId` — the layout's internal identifier
- **Returns**: `CachedSolution` object if found and valid, `null` otherwise
- **Side effects**: Updates `accessTime` of returned entry; updates LRU order

### `set(solution: CachedSolution): void`

Cache a new or updated solution.

- **Parameters**: `solution` — the `CachedSolution` object to store
- **Returns**: `void`
- **Side effects**: Evicts LRU non-saved entry if non-saved count exceeds 5; persists to localStorage

### `delete(layoutId: string): boolean`

Remove a cached solution.

- **Parameters**: `layoutId` — the layout's internal identifier
- **Returns**: `true` if an entry was removed, `false` if no entry existed

### `clear(): void`

Remove all cached solutions.

- **Returns**: `void`
- **Side effects**: Clears all cache entries and metadata from localStorage

### `list(): CachedSolutionSummary[]`

List all cached solutions.

- **Returns**: Array of `CachedSolutionSummary` objects (layout name, timestamp, isSaved flag)
- **Side effects**: None (read-only)

### `has(layoutId: string): boolean`

Check if a solution is cached for a layout.

- **Parameters**: `layoutId` — the layout's internal identifier
- **Returns**: `true` if a valid cached solution exists

## Interface: `CachedSolutionSummary`

| Field | Type | Description |
|---|---|---|
| `layoutId` | `string` | Internal layout identifier |
| `layoutName` | `string` | User-assigned layout name |
| `timestamp` | `string` | ISO 8601 timestamp of solution computation |
| `isSaved` | `boolean` | Whether the layout is in the saved list |

## Interface: `CacheStorage`

### `read(layoutId: string): CachedSolution \| null`

Read a single cached entry from localStorage.

### `write(solution: CachedSolution): void`

Write a single cached entry to localStorage.

### `remove(layoutId: string): void`

Remove a single cached entry from localStorage.

### `clearAll(): void`

Clear all cache entries and metadata from localStorage.

### `getMeta(): { version: number; entries: string[] }`

Read cache metadata (version + entry list).

### `setMeta(meta: { version: number; entries: string[] }): void`

Write cache metadata.

## Error Handling

| Error | Condition | Recovery |
|---|---|---|
| `QuotaExceededError` | localStorage full during write | Evict LRU entry, retry; notify user if still failing |
| `SecurityError` | localStorage disabled or blocked | Graceful degradation: cache operations become no-ops; cache list shows empty |
| `JSONParseError` | Corrupted localStorage data | Remove corrupted entry; notify user if metadata is corrupted |
