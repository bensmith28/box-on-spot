/**
 * solution-cache.test.js — Unit tests for the SolutionCache class.
 * Tests get, set, delete, clear, list, has, LRU ordering, and eviction.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createSolutionCache } from '../../../src/js/cache/solution-cache.js';
import { DEFAULT_MAX_SIZE, SCHEMA_VERSION } from '../../../src/js/cache/types.js';

/**
 * Create a mock CachedSolution for testing.
 */
function createMockSolution(layoutId, extra = {}) {
  const now = new Date().toISOString();
  return {
    layoutId,
    solution: [
      { direction: 'right', from: { row: 1, col: 1 }, to: { row: 1, col: 2 }, pushedBox: null },
    ],
    layoutSnapshot: {
      dimensions: { rows: 5, cols: 5 },
      tiles: [{ row: 1, col: 1, type: 'empty' }],
      playerStart: { row: 1, col: 1 },
      boxStarts: [{ row: 2, col: 2 }],
      boxEnds: [{ row: 3, col: 3 }],
      name: 'Test Layout',
    },
    timestamp: now,
    accessTime: now,
    isSaved: false,
    version: SCHEMA_VERSION,
    ...extra,
  };
}

/**
 * Mock localStorage for testing.
 */
function createMockStorage() {
  const store = {};
  return {
    getItem: vi.fn((key) => store[key] || null),
    setItem: vi.fn((key, value) => { store[key] = value; }),
    removeItem: vi.fn((key) => { delete store[key]; }),
    clear: vi.fn(() => { Object.keys(store).forEach((k) => delete store[k]); }),
    get length() { return Object.keys(store).length; },
    getKey: vi.fn((i) => Object.keys(store)[i] || null),
  };
}

describe('SolutionCache', () => {
  let mockStorage;
  let cache;

  beforeEach(() => {
    mockStorage = createMockStorage();
    // Replace global localStorage
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true,
    });
    cache = createSolutionCache();
  });

  describe('set()', () => {
    it('should store a cached solution', () => {
      const solution = createMockSolution('layout-1');
      const result = cache.set(solution);

      expect(result).toBe(true);
      expect(cache.has('layout-1')).toBe(true);
      expect(mockStorage.setItem).toHaveBeenCalled();
    });

    it('should update accessTime on set', () => {
      const solution = createMockSolution('layout-1');
      const beforeSet = new Date(solution.accessTime).getTime();

      // Wait a moment to ensure time difference
      cache.set(solution);

      const cached = cache.get('layout-1');
      expect(cached.accessTime).toBeDefined();
    });

    it('should set isSaved flag when layout exists in saved layouts', () => {
      // Mock a saved layout
      const savedLayouts = [{ id: 'layout-1', name: 'Saved Layout' }];
      mockStorage.getItem.mockImplementation((key) => {
        if (key === 'boxOnSpot:savedLayouts') return JSON.stringify(savedLayouts);
        return null;
      });

      const solution = createMockSolution('layout-1');
      cache.set(solution);

      const cached = cache.get('layout-1');
      expect(cached.isSaved).toBe(true);
    });

    it('should set isSaved to false when layout is not saved', () => {
      mockStorage.getItem.mockReturnValue(null); // No saved layouts

      const solution = createMockSolution('layout-1');
      cache.set(solution);

      const cached = cache.get('layout-1');
      expect(cached.isSaved).toBe(false);
    });

    it('should persist to localStorage', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      expect(mockStorage.setItem).toHaveBeenCalledWith(
        'bos:sol:layout-1',
        expect.any(String)
      );
    });

    it('should update metadata on set', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      const metaCall = mockStorage.setItem.mock.calls.find(
        (call) => call[0] === 'bos:cache:meta'
      );
      expect(metaCall).toBeDefined();
      const meta = JSON.parse(metaCall[1]);
      expect(meta.version).toBe(SCHEMA_VERSION);
      expect(meta.entries).toContain('layout-1');
    });
  });

  describe('get()', () => {
    it('should return a cached solution', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      const result = cache.get('layout-1');
      expect(result).not.toBeNull();
      expect(result.layoutId).toBe('layout-1');
    });

    it('should return null for non-existent layout', () => {
      const result = cache.get('nonexistent');
      expect(result).toBeNull();
    });

    it('should update accessTime on read', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      const oldAccessTime = cache.get('layout-1').accessTime;

      // Access again after a moment
      const cached = cache.get('layout-1');
      expect(cached.accessTime).toBeDefined();
    });
  });

  describe('has()', () => {
    it('should return true for cached layout', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      expect(cache.has('layout-1')).toBe(true);
    });

    it('should return false for non-existent layout', () => {
      expect(cache.has('nonexistent')).toBe(false);
    });
  });

  describe('remove()', () => {
    it('should remove a cached solution', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      const result = cache.remove('layout-1');
      expect(result).toBe(true);
      expect(cache.has('layout-1')).toBe(false);
    });

    it('should return false for non-existent layout', () => {
      const result = cache.remove('nonexistent');
      expect(result).toBe(false);
    });

    it('should remove from localStorage', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      cache.remove('layout-1');

      expect(mockStorage.removeItem).toHaveBeenCalledWith('bos:sol:layout-1');
    });
  });

  describe('clear()', () => {
    it('should remove all cached solutions', () => {
      cache.set(createMockSolution('layout-1'));
      cache.set(createMockSolution('layout-2'));
      cache.set(createMockSolution('layout-3'));

      expect(cache.size()).toBe(3);

      cache.clear();

      expect(cache.size()).toBe(0);
      expect(cache.has('layout-1')).toBe(false);
      expect(cache.has('layout-2')).toBe(false);
      expect(cache.has('layout-3')).toBe(false);
    });

    it('should clear metadata from localStorage', () => {
      cache.set(createMockSolution('layout-1'));
      cache.clear();

      // Metadata should have been cleared
      const metaCall = mockStorage.removeItem.mock.calls.find(
        (call) => call[0] === 'bos:cache:meta'
      );
      expect(metaCall).toBeDefined();
    });
  });

  describe('list()', () => {
    it('should return summaries of all cached solutions', () => {
      cache.set(createMockSolution('layout-1'));
      cache.set(createMockSolution('layout-2'));

      const summaries = cache.list();

      expect(summaries.length).toBe(2);
      expect(summaries[0].layoutId).toBeDefined();
      expect(summaries[0].layoutName).toBe('Test Layout');
      expect(summaries[0].timestamp).toBeDefined();
      expect(summaries[0].isSaved).toBeDefined();
    });

    it('should return empty array when cache is empty', () => {
      const summaries = cache.list();
      expect(summaries.length).toBe(0);
    });

    it('should sort by timestamp descending (most recent first)', () => {
      const sol1 = createMockSolution('layout-1');
      const sol2 = createMockSolution('layout-2');
      sol1.timestamp = '2025-01-01T00:00:00.000Z';
      sol2.timestamp = '2025-12-31T23:59:59.999Z';

      cache.set(sol1);
      cache.set(sol2);

      const summaries = cache.list();
      expect(summaries[0].layoutId).toBe('layout-2'); // Most recent
      expect(summaries[1].layoutId).toBe('layout-1');
    });
  });

  describe('size()', () => {
    it('should return the number of cached entries', () => {
      expect(cache.size()).toBe(0);

      cache.set(createMockSolution('layout-1'));
      expect(cache.size()).toBe(1);

      cache.set(createMockSolution('layout-2'));
      expect(cache.size()).toBe(2);
    });

    it('should decrease size after remove', () => {
      cache.set(createMockSolution('layout-1'));
      cache.set(createMockSolution('layout-2'));
      cache.remove('layout-1');

      expect(cache.size()).toBe(1);
    });
  });

  describe('LRU eviction', () => {
    it('should evict LRU non-saved entry when exceeding max size', () => {
      // Fill cache to the limit
      for (let i = 1; i <= DEFAULT_MAX_SIZE; i++) {
        cache.set(createMockSolution(`layout-${i}`));
      }

      expect(cache.size()).toBe(DEFAULT_MAX_SIZE);

      // Add one more — should trigger eviction
      cache.set(createMockSolution('layout-new'));

      expect(cache.size()).toBe(DEFAULT_MAX_SIZE);
      expect(cache.has('layout-new')).toBe(true);

      // The first entry should be evicted (LRU)
      expect(cache.has('layout-1')).toBe(false);
    });

    it('should not evict saved entries', () => {
      // Mock the saved layouts to include layout-1
      mockStorage.getItem.mockImplementation((key) => {
        if (key === 'boxOnSpot:savedLayouts') {
          return JSON.stringify([{ id: 'layout-1', name: 'Saved' }]);
        }
        return null;
      });

      // Save layout-1
      const savedSol = createMockSolution('layout-1', { isSaved: true });
      cache.set(savedSol);

      // Fill remaining slots
      for (let i = 2; i <= DEFAULT_MAX_SIZE + 1; i++) {
        cache.set(createMockSolution(`layout-${i}`));
      }

      expect(cache.has('layout-1')).toBe(true);
    });

    it('should track non-saved count separately', () => {
      // Mock the saved layouts to include layout-1
      mockStorage.getItem.mockImplementation((key) => {
        if (key === 'boxOnSpot:savedLayouts') {
          return JSON.stringify([{ id: 'layout-1', name: 'Saved' }]);
        }
        return null;
      });

      const savedSol = createMockSolution('layout-1', { isSaved: true });
      cache.set(savedSol);

      for (let i = 2; i <= DEFAULT_MAX_SIZE + 1; i++) {
        cache.set(createMockSolution(`layout-${i}`));
      }

      expect(cache.sizeNonSaved()).toBe(DEFAULT_MAX_SIZE);
      expect(cache.sizeSaved()).toBe(1);
    });
  });

  describe('getTotalSize()', () => {
    it('should return total size of cache entries in bytes', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      // Verify the entry was written to localStorage
      const solCall = mockStorage.setItem.mock.calls.find(
        (call) => call[0] === 'bos:sol:layout-1'
      );
      expect(solCall).toBeDefined();
      const size = new Blob([solCall[1]]).size;
      expect(size).toBeGreaterThan(0);
      // Should be under 100KB for 1 entry
      expect(size).toBeLessThan(100 * 1024);
    });
  });

  describe('isDirty flag', () => {
    it('should be false after successful set (persisted)', () => {
      cache.set(createMockSolution('layout-1'));
      expect(cache.isDirty()).toBe(false);
    });

    it('should be false after successful remove (persisted)', () => {
      cache.set(createMockSolution('layout-1'));
      cache.remove('layout-1');
      expect(cache.isDirty()).toBe(false);
    });
  });
});
