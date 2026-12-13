/**
 * solution-cache.js — Core LRU cache implementation for solution caching.
 *
 * Combines in-memory caching with localStorage persistence.
 * Provides get, set, delete, clear, list, has methods per contracts/cache-api.md.
 */

import { createCacheStorage } from './cache-storage.js';
import { createLRUEviction } from './cache-eviction.js';
import { SCHEMA_VERSION, DEFAULT_MAX_SIZE } from './types.js';

/**
 * Create the SolutionCache singleton.
 * @param {object} [options]
 * @param {number} [options.maxSize] - Maximum non-saved entries (default: 5)
 * @returns {SolutionCache}
 */
export function createSolutionCache({ maxSize = DEFAULT_MAX_SIZE } = {}) {
  const cacheStorage = createCacheStorage();
  const eviction = createLRUEviction({ maxSize });

  /**
   * In-memory entry store: Map<layoutId, CachedSolution>
   * @type {Map<string, CachedSolution>}
   */
  let entries = new Map();

  /**
   * Whether pending writes need to be persisted.
   * @type {boolean}
   */
  let isDirty = false;

  /**
   * Initialize the cache from localStorage.
   */
  function init() {
    try {
      const meta = cacheStorage.getMeta();
      for (const layoutId of meta.entries) {
        const entry = cacheStorage.read(layoutId);
        if (entry) {
          entries.set(layoutId, entry);
        }
      }
    } catch (e) {
      console.error('Failed to initialize cache:', e);
      entries = new Map();
    }
  }

  /**
   * Persist dirty state to localStorage.
   */
  function persist() {
    if (!isDirty) return;

    try {
      // Build entry list in LRU order (most recently used last)
      const entryList = [];
      for (const [id, entry] of entries) {
        entryList.push(id);
      }

      cacheStorage.setMeta({
        version: SCHEMA_VERSION,
        entries: entryList,
      });
      isDirty = false;
    } catch (e) {
      console.error('Failed to persist cache:', e);
    }
  }

  /**
   * Check if the layout is currently saved.
   * @param {string} layoutId
   * @returns {boolean}
   */
  function isLayoutSaved(layoutId) {
    try {
      const STORAGE_KEY = 'boxOnSpot:savedLayouts';
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return false;
      const layouts = JSON.parse(data);
      return layouts.some((l) => l.id === layoutId);
    } catch (e) {
      return false;
    }
  }

  /**
   * Get a cached solution for a given layout.
   * Updates accessTime and LRU order on read.
   * @param {string} layoutId
   * @returns {CachedSolution | null}
   */
  function get(layoutId) {
    console.log('🔍 solutionCache.get() — looking for:', layoutId);
    const entry = entries.get(layoutId);
    if (!entry) {
      console.log('🔍 solutionCache.get() — NOT FOUND in in-memory Map');
      return null;
    }
    console.log('🔍 solutionCache.get() — FOUND in memory');
    console.log('  tiles.length:', entry.layoutSnapshot?.tiles?.length);
    console.log('  tiles[0]:', entry.layoutSnapshot?.tiles?.[0]);
    console.log('  tiles[1]:', entry.layoutSnapshot?.tiles?.[1]);

    // Update access time for LRU ordering
    entry.accessTime = new Date().toISOString();
    isDirty = true;
    persist();

    return entry;
  }

  /**
   * Cache a new or updated solution.
   * Evicts LRU non-saved entry if non-saved count exceeds maxSize.
   * @param {CachedSolution} solution
   * @returns {boolean} True if successful
   */
  function set(solution) {
    try {
      // Check if layout is saved to set isSaved flag
      solution.isSaved = isLayoutSaved(solution.layoutId);

      // Update access time
      solution.accessTime = new Date().toISOString();
      if (!solution.timestamp) {
        solution.timestamp = new Date().toISOString();
      }

      // Add to in-memory cache
      entries.set(solution.layoutId, solution);
      isDirty = true;

      // Evict LRU non-saved entry if needed (after adding, check if over limit)
      if (eviction.needsEviction(entries)) {
        const evictedId = eviction.evictLRU(entries, cacheStorage);
        if (evictedId) {
          console.debug(`Evicted non-saved cache entry: ${evictedId}`);
        }
      }

      // Check storage quota before writing
      const totalSize = cacheStorage.getTotalSize();
      const estimatedNewSize = new Blob([JSON.stringify(solution)]).size;
      if (totalSize + estimatedNewSize > 100 * 1024) {
        console.warn('Cache storage approaching 100KB limit');
      }

      // Add to in-memory cache
      entries.set(solution.layoutId, solution);
      isDirty = true;

      // Persist to localStorage
      const success = cacheStorage.write(solution);
      if (success) {
        persist();
      }

      return success;
    } catch (e) {
      if (e.name === 'QuotaExceededError' || e.code === 22) {
        // Try to evict LRU and retry
        console.warn('QuotaExceededError during set, attempting eviction');
        const evictedId = eviction.evictLRU(entries, cacheStorage);
        if (evictedId) {
          console.debug(`Evicted on quota error: ${evictedId}`);
          // Retry write
          const retrySuccess = cacheStorage.write(solution);
          if (retrySuccess) {
            persist();
            return true;
          }
        }
        // If eviction still fails, return false (cache unavailable)
        return false;
      }
      console.error('Failed to cache solution:', e);
      return false;
    }
  }

  /**
   * Remove a cached solution.
   * @param {string} layoutId
   * @returns {boolean} True if an entry was removed
   */
  function remove(layoutId) {
    if (!entries.has(layoutId)) return false;

    entries.delete(layoutId);
    cacheStorage.remove(layoutId);
    isDirty = true;
    persist();

    return true;
  }

  /**
   * Remove all cached solutions.
   */
  function clear() {
    entries.clear();
    cacheStorage.clearAll();
    isDirty = true;
  }

  /**
   * List all cached solutions (summaries only).
   * @returns {CachedSolutionSummary[]}
   */
  function list() {
    const summaries = [];
    for (const [id, entry] of entries) {
      summaries.push({
        layoutId: entry.layoutId,
        layoutName: entry.layoutSnapshot?.name || 'Untitled',
        timestamp: entry.timestamp,
        isSaved: entry.isSaved,
      });
    }
    // Sort by accessTime descending (most recent first)
    summaries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return summaries;
  }

  /**
   * Check if a solution is cached for a layout.
   * @param {string} layoutId
   * @returns {boolean}
   */
  function has(layoutId) {
    return entries.has(layoutId);
  }

  /**
   * Get the number of entries in the cache.
   * @returns {number}
   */
  function size() {
    return entries.size;
  }

  /**
   * Get the number of non-saved entries.
   * @returns {number}
   */
  function sizeNonSaved() {
    return eviction.countNonSaved(entries);
  }

  /**
   * Get the number of saved entries.
   * @returns {number}
   */
  function sizeSaved() {
    return eviction.countSaved(entries);
  }

  /**
   * Get total cache size in bytes.
   * @returns {number}
   */
  function getTotalSize() {
    return cacheStorage.getTotalSize();
  }

  // Initialize cache from localStorage on creation
  init();

  return {
    get,
    set,
    remove,
    clear,
    list,
    has,
    size,
    sizeNonSaved,
    sizeSaved,
    getTotalSize,
    isDirty: () => isDirty,
    getEntries: () => entries,
    isLayoutSaved,
  };
}
