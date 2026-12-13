/**
 * cache-key.js — Cache key derivation from layout identifier.
 */

import { CACHE_KEY_PREFIX } from './types.js';

/**
 * Derive a cache key from a layout ID.
 * The key is stable across layout renames because it uses the internal ID.
 * @param {string} layoutId
 * @returns {string}
 */
export function deriveCacheKey(layoutId) {
  return `${CACHE_KEY_PREFIX}${layoutId}`;
}

/**
 * Extract a layout ID from a cache key.
 * @param {string} cacheKey
 * @returns {string | null}
 */
export function extractLayoutId(cacheKey) {
  if (!cacheKey.startsWith(CACHE_KEY_PREFIX)) return null;
  return cacheKey.slice(CACHE_KEY_PREFIX.length);
}

/**
 * Check if a localStorage key is a cache entry key.
 * @param {string} key
 * @returns {boolean}
 */
export function isCacheKey(key) {
  return key.startsWith(CACHE_KEY_PREFIX);
}
