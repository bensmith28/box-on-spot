/**
 * cache-eviction.test.js — Unit tests for LRU eviction logic.
 * Tests non-saved eviction at 5-entry limit, saved-layout retention.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createLRUEviction } from '../../../src/js/cache/cache-eviction.js';
import { DEFAULT_MAX_SIZE } from '../../../src/js/cache/types.js';

/**
 * Create a mock CachedSolution for testing.
 */
function createMockSolution(layoutId, isSaved = false) {
  return {
    layoutId,
    solution: [],
    layoutSnapshot: {
      dimensions: { rows: 5, cols: 5 },
      tiles: [],
      playerStart: { row: 1, col: 1 },
      boxStarts: [],
      boxEnds: [],
      name: 'Test',
    },
    timestamp: new Date().toISOString(),
    accessTime: new Date().toISOString(),
    isSaved,
    version: 1,
  };
}

describe('LRUEviction', () => {
  let eviction;
  let mockStorage;
  let entries;

  beforeEach(() => {
    eviction = createLRUEviction({ maxSize: DEFAULT_MAX_SIZE });

    mockStorage = {
      remove: vi.fn(),
    };

    entries = new Map();
  });

  describe('evictLRU()', () => {
    it('should return null when no eviction needed', () => {
      entries.set('layout-1', createMockSolution('layout-1'));
      entries.set('layout-2', createMockSolution('layout-2'));

      const result = eviction.evictLRU(entries, mockStorage);
      expect(result).toBeNull();
      expect(mockStorage.remove).not.toHaveBeenCalled();
    });

    it('should evict the LRU non-saved entry', () => {
      // Add 5 non-saved entries with different access times
      const baseTime = new Date('2025-01-01T00:00:00.000Z');
      for (let i = 1; i <= 5; i++) {
        const entry = createMockSolution(`layout-${i}`);
        entry.accessTime = new Date(baseTime.getTime() + i * 1000).toISOString();
        entries.set(`layout-${i}`, entry);
      }

      // Add 6th entry — should trigger eviction
      const newEntry = createMockSolution('layout-6');
      newEntry.accessTime = new Date(baseTime.getTime() + 6000).toISOString();
      entries.set('layout-6', newEntry);

      const evictedId = eviction.evictLRU(entries, mockStorage);

      expect(evictedId).toBe('layout-1'); // Oldest access time
      expect(eviction.needsEviction(entries)).toBe(false);
      expect(mockStorage.remove).toHaveBeenCalledWith('layout-1');
    });

    it('should not evict saved entries', () => {
      // Add 5 non-saved entries
      for (let i = 1; i <= 5; i++) {
        const entry = createMockSolution(`layout-${i}`);
        entry.accessTime = new Date().toISOString();
        entries.set(`layout-${i}`, entry);
      }

      // Add a saved entry
      const savedEntry = createMockSolution('saved-layout', true);
      savedEntry.accessTime = new Date('2025-01-01T00:00:00.000Z').toISOString(); // Oldest
      entries.set('saved-layout', savedEntry);

      // Add one more non-saved to trigger eviction
      const newEntry = createMockSolution('new-layout');
      newEntry.accessTime = new Date().toISOString();
      entries.set('new-layout', newEntry);

      const evictedId = eviction.evictLRU(entries, mockStorage);

      // Should evict a non-saved entry, not the saved one
      expect(evictedId).not.toBe('saved-layout');
      expect(entries.has('saved-layout')).toBe(true);
    });

    it('should return null when only saved entries exist', () => {
      entries.set('saved-1', createMockSolution('saved-1', true));
      entries.set('saved-2', createMockSolution('saved-2', true));

      const evictedId = eviction.evictLRU(entries, mockStorage);
      expect(evictedId).toBeNull();
    });

    it('should return null when no entries exist', () => {
      const evictedId = eviction.evictLRU(entries, mockStorage);
      expect(evictedId).toBeNull();
    });
  });

  describe('needsEviction()', () => {
    it('should return false when under max size', () => {
      for (let i = 1; i <= 4; i++) {
        entries.set(`layout-${i}`, createMockSolution(`layout-${i}`));
      }
      expect(eviction.needsEviction(entries)).toBe(false);
    });

    it('should return true when at max size + 1', () => {
      for (let i = 1; i <= 6; i++) {
        entries.set(`layout-${i}`, createMockSolution(`layout-${i}`));
      }
      expect(eviction.needsEviction(entries)).toBe(true);
    });

    it('should not count saved entries toward the limit', () => {
      // Add 5 non-saved + 5 saved = 10 total, but only 5 non-saved
      for (let i = 1; i <= 5; i++) {
        entries.set(`non-saved-${i}`, createMockSolution(`non-saved-${i}`));
      }
      for (let i = 1; i <= 5; i++) {
        entries.set(`saved-${i}`, createMockSolution(`saved-${i}`, true));
      }

      expect(eviction.needsEviction(entries)).toBe(false);
    });
  });

  describe('evictAllNonSaved()', () => {
    it('should remove all non-saved entries', () => {
      entries.set('saved-1', createMockSolution('saved-1', true));
      entries.set('non-saved-1', createMockSolution('non-saved-1'));
      entries.set('non-saved-2', createMockSolution('non-saved-2'));

      eviction.evictAllNonSaved(entries, mockStorage);

      expect(entries.has('saved-1')).toBe(true);
      expect(entries.has('non-saved-1')).toBe(false);
      expect(entries.has('non-saved-2')).toBe(false);
      expect(mockStorage.remove).toHaveBeenCalledWith('non-saved-1');
      expect(mockStorage.remove).toHaveBeenCalledWith('non-saved-2');
    });
  });

  describe('getLRUOrder()', () => {
    it('should return non-saved entries in LRU order (oldest first)', () => {
      const baseTime = new Date('2025-01-01T00:00:00.000Z');
      const order = ['c', 'a', 'b']; // Insert in this order

      for (const id of order) {
        const entry = createMockSolution(id);
        entry.accessTime = new Date(baseTime.getTime() + order.indexOf(id) * 1000).toISOString();
        entries.set(id, entry);
      }

      // Add saved entry that should be excluded
      const savedEntry = createMockSolution('saved');
      savedEntry.accessTime = new Date(baseTime.getTime() - 1000).toISOString(); // Oldest
      savedEntry.isSaved = true;
      entries.set('saved', savedEntry);

      const lruOrder = eviction.getLRUOrder(entries);

      expect(lruOrder).toEqual(['c', 'a', 'b']); // Oldest non-saved first
    });

    it('should return empty array when no non-saved entries', () => {
      entries.set('saved-1', createMockSolution('saved-1', true));
      const lruOrder = eviction.getLRUOrder(entries);
      expect(lruOrder).toEqual([]);
    });
  });

  describe('countNonSaved() / countSaved()', () => {
    it('should correctly count non-saved entries', () => {
      entries.set('a', createMockSolution('a'));
      entries.set('b', createMockSolution('b'));
      entries.set('c', createMockSolution('c', true));

      expect(eviction.countNonSaved(entries)).toBe(2);
      expect(eviction.countSaved(entries)).toBe(1);
    });

    it('should return zero for empty map', () => {
      expect(eviction.countNonSaved(entries)).toBe(0);
      expect(eviction.countSaved(entries)).toBe(0);
    });
  });
});
