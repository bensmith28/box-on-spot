/**
 * types.js — Type definitions for the solution caching module.
 *
 * These types mirror the data-model.md specification.
 * The project uses ES modules with JSDoc annotations (no TypeScript).
 */

/**
 * A single move in a solution sequence.
 * @typedef {{
 *   direction: 'up' | 'down' | 'left' | 'right',
 *   from: { row: number, col: number },
 *   to: { row: number, col: number },
 *   pushedBox: { from: { row: number, col: number }, to: { row: number, col: number } } | null
 * }} Move
 */

/**
 * A snapshot of the puzzle layout at the time of solving.
 * @typedef {{
 *   dimensions: { rows: number, cols: number },
 *   tiles: Array<{ row: number, col: number, type: 'empty' | 'wall' | 'boxStart' | 'boxEnd' | 'playerStart' }>,
 *   playerStart: { row: number, col: number },
 *   boxStarts: Array<{ row: number, col: number }>,
 *   boxEnds: Array<{ row: number, col: number }>,
 *   name: string
 * }} LayoutSnapshot
 */

/**
 * A single cached solution entry stored in localStorage.
 * @typedef {{
 *   layoutId: string,
 *   solution: Move[],
 *   layoutSnapshot: LayoutSnapshot,
 *   timestamp: string,
 *   accessTime: string,
 *   isSaved: boolean,
 *   version: number
 * }} CachedSolution
 */

/**
 * A summary of a cached solution (for display in cache list).
 * @typedef {{
 *   layoutId: string,
 *   layoutName: string,
 *   timestamp: string,
 *   isSaved: boolean
 * }} CachedSolutionSummary
 */

/**
 * The in-memory representation of the active cache.
 * @typedef {{
 *   entries: Map<string, CachedSolution>,
 *   maxSize: number,
 *   isDirty: boolean
 * }} SolutionCache
 */

/**
 * Cache metadata stored in localStorage.
 * @typedef {{
 *   version: number,
 *   entries: string[]
 * }} CacheMeta
 */

// Schema version constant
export const SCHEMA_VERSION = 1;

// Default LRU max size for non-saved entries
export const DEFAULT_MAX_SIZE = 5;

// localStorage key prefix for cache entries
export const CACHE_KEY_PREFIX = 'bos:sol:';

// localStorage key for cache metadata
export const CACHE_META_KEY = 'bos:cache:meta';

// Maximum total cache size in bytes (100KB)
export const MAX_CACHE_SIZE_BYTES = 100 * 1024;
