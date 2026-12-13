/**
 * cache-eviction.js — LRU eviction logic for the solution cache.
 *
 * Maintains separate tracking for saved vs. non-saved entries:
 * - Non-saved entries: bounded pool (max 5 entries), LRU eviction
 * - Saved entries: unbounded pool, never evicted
 */

import { DEFAULT_MAX_SIZE } from './types.js';

/**
 * Create an LRU eviction manager.
 * @param {object} [options]
 * @param {number} [options.maxSize] - Maximum non-saved entries (default: 5)
 * @returns {LRUEviction}
 */
export function createLRUEviction({ maxSize = DEFAULT_MAX_SIZE } = {}) {
  /**
   * Get the list of non-saved entry IDs in LRU order (oldest first).
   * @param {Map<string, CachedSolution>} entries
   * @returns {string[]}
   */
  function getLRUOrder(entries) {
    const nonSaved = [];
    for (const [id, entry] of entries) {
      if (!entry.isSaved) {
        nonSaved.push({ id, accessTime: entry.accessTime });
      }
    }
    // Sort by accessTime ascending (oldest first = least recently used)
    nonSaved.sort((a, b) => new Date(a.accessTime).getTime() - new Date(b.accessTime).getTime());
    return nonSaved.map((e) => e.id);
  }

  /**
   * Check if eviction is needed.
   * @param {Map<string, CachedSolution>} entries
   * @returns {boolean}
   */
  function needsEviction(entries) {
    let nonSavedCount = 0;
    for (const [, entry] of entries) {
      if (!entry.isSaved) nonSavedCount++;
    }
    return nonSavedCount > maxSize;
  }

  /**
   * Evict the LRU non-saved entry.
   * Skips entries where isSaved === true.
   * @param {Map<string, CachedSolution>} entries
   * @param {CacheStorage} cacheStorage
   * @returns {string | null} The evicted layout ID, or null if nothing to evict
   */
  function evictLRU(entries, cacheStorage) {
    if (!needsEviction(entries)) return null;

    const lruOrder = getLRUOrder(entries);
    if (lruOrder.length === 0) return null;

    const lruId = lruOrder[0];
    const entry = entries.get(lruId);

    // Safety check: never evict saved entries
    if (entry && entry.isSaved) return null;

    // Evict the LRU non-saved entry
    entries.delete(lruId);
    cacheStorage.remove(lruId);

    return lruId;
  }

  /**
   * Evict all non-saved entries (used for clear-all).
   * @param {Map<string, CachedSolution>} entries
   * @param {CacheStorage} cacheStorage
   */
  function evictAllNonSaved(entries, cacheStorage) {
    const toRemove = [];
    for (const [id, entry] of entries) {
      if (!entry.isSaved) {
        toRemove.push(id);
      }
    }
    for (const id of toRemove) {
      entries.delete(id);
      cacheStorage.remove(id);
    }
  }

  /**
   * Count non-saved entries.
   * @param {Map<string, CachedSolution>} entries
   * @returns {number}
   */
  function countNonSaved(entries) {
    let count = 0;
    for (const [, entry] of entries) {
      if (!entry.isSaved) count++;
    }
    return count;
  }

  /**
   * Count saved entries.
   * @param {Map<string, CachedSolution>} entries
   * @returns {number}
   */
  function countSaved(entries) {
    let count = 0;
    for (const [, entry] of entries) {
      if (entry.isSaved) count++;
    }
    return count;
  }

  return { evictLRU, evictAllNonSaved, needsEviction, getLRUOrder, countNonSaved, countSaved, maxSize };
}
