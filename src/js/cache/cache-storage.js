/**
 * cache-storage.js — localStorage read/write abstraction for cache entries.
 * Handles QuotaExceededError, SecurityError, and JSONParseError with graceful recovery.
 */

import { CACHE_META_KEY, SCHEMA_VERSION } from './types.js';
import { deriveCacheKey } from './cache-key.js';

/**
 * Create a CacheStorage instance.
 * @returns {CacheStorage}
 */
export function createCacheStorage() {
  /**
   * Read a single cached entry from localStorage.
   * @param {string} layoutId
   * @returns {CachedSolution | null}
   */
  function read(layoutId) {
    try {
      const key = deriveCacheKey(layoutId);
      console.log('🔍 cache-storage.read() — looking up key:', key);
      const data = localStorage.getItem(key);
      if (!data) {
        console.log('🔍 cache-storage.read() — localStorage returned null');
        return null;
      }

      const entry = JSON.parse(data);
      console.log('🔍 cache-storage.read() — parsed entry:', {
        layoutId: entry.layoutId,
        tilesLength: entry.layoutSnapshot?.tiles?.length,
        tiles0: entry.layoutSnapshot?.tiles?.[0],
        tiles1: entry.layoutSnapshot?.tiles?.[1],
        tiles2: entry.layoutSnapshot?.tiles?.[2],
      });

      // Validate required fields
      if (!entry.layoutId || !entry.solution || !entry.timestamp) {
        console.warn(`Corrupted cache entry for ${layoutId}, removing`);
        remove(layoutId);
        return null;
      }

      return entry;
    } catch (e) {
      if (e instanceof SyntaxError) {
        console.error(`JSONParseError reading cache for ${layoutId}:`, e);
        // Try to clean up corrupted entry
        try {
          localStorage.removeItem(deriveCacheKey(layoutId));
        } catch (_) {
          // Ignore cleanup errors
        }
        return null;
      }
      console.error(`Failed to read cache for ${layoutId}:`, e);
      return null;
    }
  }

  /**
   * Write a single cached entry to localStorage.
   * @param {CachedSolution} solution
   * @returns {boolean} True if successful, false on error
   */
  function write(solution) {
    try {
      const key = deriveCacheKey(solution.layoutId);
      console.log('🔍 cache-storage.write() — key:', key);
      console.log('🔍 cache-storage.write() — tiles.length:', solution.layoutSnapshot?.tiles?.length);
      console.log('🔍 cache-storage.write() — tiles[0]:', solution.layoutSnapshot?.tiles?.[0]);
      console.log('🔍 cache-storage.write() — tiles[1]:', solution.layoutSnapshot?.tiles?.[1]);
      console.log('🔍 cache-storage.write() — tiles[2]:', solution.layoutSnapshot?.tiles?.[2]);
      const wallTiles = solution.layoutSnapshot?.tiles?.filter(t => t && t.type === 'wall') || [];
      console.log('🔍 cache-storage.write() — wall tiles:', wallTiles);
      localStorage.setItem(key, JSON.stringify(solution));
      return true;
    } catch (e) {
      if (e.name === 'QuotaExceededError' || e.code === 22) {
        console.warn('QuotaExceededError: localStorage is full');
        throw e;
      }
      if (e.name === 'SecurityError' || e.code === 18) {
        console.warn('SecurityError: localStorage is disabled or blocked');
        return false;
      }
      console.error(`Failed to write cache for ${solution.layoutId}:`, e);
      return false;
    }
  }

  /**
   * Remove a single cached entry from localStorage.
   * @param {string} layoutId
   */
  function remove(layoutId) {
    try {
      localStorage.removeItem(deriveCacheKey(layoutId));
    } catch (e) {
      console.error(`Failed to remove cache for ${layoutId}:`, e);
    }
  }

  /**
   * Clear all cache entries and metadata from localStorage.
   */
  function clearAll() {
    try {
      // Remove all cache entries
      const keys = Object.keys(localStorage);
      for (const key of keys) {
        if (key.startsWith('bos:sol:')) {
          localStorage.removeItem(key);
        }
      }
      // Remove metadata
      localStorage.removeItem(CACHE_META_KEY);
    } catch (e) {
      console.error('Failed to clear cache:', e);
    }
  }

  /**
   * Read cache metadata (version + entry list).
   * Handles schema version migration.
   * @returns {{ version: number, entries: string[] }}
   */
  function getMeta() {
    try {
      const data = localStorage.getItem(CACHE_META_KEY);
      if (!data) {
        return { version: SCHEMA_VERSION, entries: [] };
      }

      const meta = JSON.parse(data);

      if (!meta || typeof meta.version !== 'number' || !Array.isArray(meta.entries)) {
        console.warn('Corrupted cache metadata, resetting');
        return { version: SCHEMA_VERSION, entries: [] };
      }

      // Schema version migration
      // Major version mismatch: incompatible entries are selectively invalidated
      if (Math.floor(meta.version) !== Math.floor(SCHEMA_VERSION)) {
        console.warn(
          `Schema version mismatch: stored=${meta.version}, current=${SCHEMA_VERSION}. Incompatible entries will be invalidated.`
        );
        // Keep entries with matching major version, invalidate the rest
        const majorStored = Math.floor(meta.version);
        const majorCurrent = Math.floor(SCHEMA_VERSION);
        if (majorStored !== majorCurrent) {
          // Different major version: all entries are incompatible
          // Clear metadata but preserve cache entries (they may still be valid)
          return { version: SCHEMA_VERSION, entries: [] };
        }
      }

      return meta;
    } catch (e) {
      if (e instanceof SyntaxError) {
        console.error('JSONParseError reading cache metadata:', e);
        return { version: SCHEMA_VERSION, entries: [] };
      }
      console.error('Failed to read cache metadata:', e);
      return { version: SCHEMA_VERSION, entries: [] };
    }
  }

  /**
   * Write cache metadata.
   * @param {{ version: number, entries: string[] }} meta
   */
  function setMeta(meta) {
    try {
      localStorage.setItem(CACHE_META_KEY, JSON.stringify(meta));
    } catch (e) {
      if (e.name === 'QuotaExceededError' || e.code === 22) {
        console.warn('QuotaExceededError writing cache metadata');
      } else {
        console.error('Failed to write cache metadata:', e);
      }
    }
  }

  /**
   * Check total size of all cache entries in bytes.
   * @returns {number}
   */
  function getTotalSize() {
    let total = 0;
    const keys = Object.keys(localStorage);
    for (const key of keys) {
      if (key.startsWith('bos:sol:')) {
        const value = localStorage.getItem(key);
        if (value) {
          total += new Blob([value]).size;
        }
      }
    }
    return total;
  }

  return { read, write, remove, clearAll, getMeta, setMeta, getTotalSize };
}
