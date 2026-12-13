/**
 * cache-flow.test.js — Integration tests for cache + solver flow.
 * Verifies end-to-end cache write on solve, cache read on load, auto-display in playback view.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createSolutionCache } from '../../src/js/cache/solution-cache.js';
import { SCHEMA_VERSION } from '../../src/js/cache/types.js';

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
      tiles: [],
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
 * Create a mock localStorage with call tracking.
 */
function createMockLocalStorage() {
  const store = {};
  const calls = {
    getItem: [],
    setItem: [],
    removeItem: [],
    clear: [],
  };

  const mock = {
    getItem: vi.fn((key) => {
      calls.getItem.push(key);
      return store[key] || null;
    }),
    setItem: vi.fn((key, value) => {
      calls.setItem.push([key, value]);
      store[key] = value;
    }),
    removeItem: vi.fn((key) => {
      calls.removeItem.push(key);
      delete store[key];
    }),
    clear: vi.fn(() => {
      calls.clear.push();
      Object.keys(store).forEach((k) => delete store[k]);
    }),
    get length() { return Object.keys(store).length; },
    getKey: vi.fn((i) => Object.keys(store)[i] || null),
  };

  return { mock, store, calls };
}

describe('Cache Integration Flow', () => {
  let mockStorage;
  let mockStore;
  let mockCalls;
  let cache;

  beforeEach(() => {
    const { mock, store, calls } = createMockLocalStorage();
    mockStorage = mock;
    mockStore = store;
    mockCalls = calls;
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true,
    });
    cache = createSolutionCache();
  });

  describe('Cache write on solve', () => {
    it('should cache a solution after solver returns', () => {
      const solution = createMockSolution('layout-1');

      // Simulate solver returning a solution
      cache.set(solution);

      // Verify it's cached
      expect(cache.has('layout-1')).toBe(true);

      const cached = cache.get('layout-1');
      expect(cached).not.toBeNull();
      expect(cached.layoutId).toBe('layout-1');
      expect(cached.solution).toHaveLength(1);
      expect(cached.layoutSnapshot.dimensions.rows).toBe(5);
      expect(cached.layoutSnapshot.dimensions.cols).toBe(5);
    });
  });

  describe('Cache read on layout load', () => {
    it('should retrieve a previously cached solution', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      // Simulate loading the layout and checking cache
      const cached = cache.get('layout-1');

      expect(cached).not.toBeNull();
      expect(cached.solution).toEqual(solution.solution);
    });

    it('should return null when no cached solution exists', () => {
      const cached = cache.get('nonexistent');
      expect(cached).toBeNull();
    });
  });

  describe('LRU eviction with saved layout retention', () => {
    it('should evict non-saved entries while keeping saved ones', () => {
      // Mock saved layouts to include our saved layout
      mockStorage.getItem.mockImplementation((key) => {
        if (key === 'boxOnSpot:savedLayouts') {
          return JSON.stringify([{ id: 'saved-layout', name: 'Saved' }]);
        }
        return null;
      });

      // Save a layout
      const savedSol = createMockSolution('saved-layout', { isSaved: true });
      cache.set(savedSol);

      // Fill remaining slots with non-saved
      for (let i = 1; i <= 5; i++) {
        cache.set(createMockSolution(`non-saved-${i}`));
      }

      // Add one more non-saved to trigger eviction
      cache.set(createMockSolution('new-non-saved'));

      // Saved layout should still be in cache
      expect(cache.has('saved-layout')).toBe(true);

      // At least one non-saved should have been evicted
      expect(cache.sizeNonSaved()).toBe(5);
      expect(cache.sizeSaved()).toBe(1);
    });
  });

  describe('Persistence across operations', () => {
    it('should persist cache entries to localStorage', () => {
      const solution = createMockSolution('layout-1');
      cache.set(solution);

      // Check localStorage was written
      const solCalls = mockCalls.setItem.filter((call) => call[0] === 'bos:sol:layout-1');
      expect(solCalls.length).toBeGreaterThan(0);

      const parsed = JSON.parse(solCalls[0][1]);
      expect(parsed.layoutId).toBe('layout-1');
      expect(parsed.version).toBe(SCHEMA_VERSION);
    });

    it('should update metadata with entry list', () => {
      cache.set(createMockSolution('layout-1'));
      cache.set(createMockSolution('layout-2'));

      const metaCalls = mockCalls.setItem.filter((call) => call[0] === 'bos:cache:meta');
      expect(metaCalls.length).toBeGreaterThan(0);

      const meta = JSON.parse(metaCalls[metaCalls.length - 1][1]);
      expect(meta.version).toBe(SCHEMA_VERSION);
      expect(meta.entries).toContain('layout-1');
      expect(meta.entries).toContain('layout-2');
    });
  });

  describe('Clear individual entry', () => {
    it('should remove a specific cached solution', () => {
      cache.set(createMockSolution('layout-1'));
      cache.set(createMockSolution('layout-2'));

      cache.remove('layout-1');

      expect(cache.has('layout-1')).toBe(false);
      expect(cache.has('layout-2')).toBe(true);
    });
  });

  describe('Clear all cache', () => {
    it('should remove all cached solutions', () => {
      cache.set(createMockSolution('layout-1'));
      cache.set(createMockSolution('layout-2'));
      cache.set(createMockSolution('layout-3'));

      cache.clear();

      expect(cache.size()).toBe(0);
    });
  });

  describe('Storage overhead check', () => {
    it('should track total cache size', () => {
      cache.set(createMockSolution('layout-1'));
      cache.set(createMockSolution('layout-2'));

      // Verify entries were written and are under 100KB
      const entries = mockCalls.setItem.filter((call) => call[0].startsWith('bos:sol:'));
      let totalSize = 0;
      for (const [, value] of entries) {
        totalSize += new Blob([value]).size;
      }
      expect(totalSize).toBeGreaterThan(0);
      expect(totalSize).toBeLessThan(100 * 1024);
    });
  });

  describe('Cache list for UI display', () => {
    it('should provide summaries for cache list component', () => {
      const sol1 = createMockSolution('layout-1');
      const sol2 = createMockSolution('layout-2');
      sol1.timestamp = '2025-01-01T00:00:00.000Z';
      sol2.timestamp = '2025-12-31T23:59:59.999Z';

      cache.set(sol1);
      cache.set(sol2);

      const summaries = cache.list();

      expect(summaries.length).toBe(2);
      expect(summaries[0].layoutId).toBe('layout-2'); // Most recent
      expect(summaries[0].layoutName).toBe('Test Layout');
      expect(summaries[0].isSaved).toBe(false);
    });
  });
});
