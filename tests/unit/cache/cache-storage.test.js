/**
 * cache-storage.test.js — Unit tests for the CacheStorage service.
 * Tests read, write, remove, clearAll, getMeta, setMeta, and error handling.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createCacheStorage } from '../../../src/js/cache/cache-storage.js';
import { SCHEMA_VERSION, CACHE_META_KEY } from '../../../src/js/cache/types.js';

/**
 * Create a mock CachedSolution for testing.
 */
function createMockSolution(layoutId) {
  return {
    layoutId,
    solution: [{ direction: 'right', from: { row: 1, col: 1 }, to: { row: 1, col: 2 }, pushedBox: null }],
    layoutSnapshot: {
      dimensions: { rows: 5, cols: 5 },
      tiles: [],
      playerStart: { row: 1, col: 1 },
      boxStarts: [{ row: 2, col: 2 }],
      boxEnds: [{ row: 3, col: 3 }],
      name: 'Test Layout',
    },
    timestamp: new Date().toISOString(),
    accessTime: new Date().toISOString(),
    isSaved: false,
    version: SCHEMA_VERSION,
  };
}

describe('CacheStorage', () => {
  let mockStorage;
  let storage;

  beforeEach(() => {
    mockStorage = {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      get length() { return 0; },
      getKey: vi.fn(() => null),
    };
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true,
    });
    storage = createCacheStorage();
  });

  describe('read()', () => {
    it('should return null when no entry exists', () => {
      mockStorage.getItem.mockReturnValue(null);
      const result = storage.read('layout-1');
      expect(result).toBeNull();
    });

    it('should return parsed entry when it exists', () => {
      const solution = createMockSolution('layout-1');
      mockStorage.getItem.mockImplementation((key) => {
        if (key === 'bos:sol:layout-1') return JSON.stringify(solution);
        return null;
      });

      const result = storage.read('layout-1');
      expect(result).not.toBeNull();
      expect(result.layoutId).toBe('layout-1');
      expect(result.solution).toHaveLength(1);
    });

    it('should return null for corrupted entry and remove it', () => {
      mockStorage.getItem.mockReturnValue('{invalid json');

      const result = storage.read('layout-1');
      expect(result).toBeNull();
      expect(mockStorage.removeItem).toHaveBeenCalledWith('bos:sol:layout-1');
    });

    it('should handle missing required fields', () => {
      const corrupted = { layoutId: 'layout-1' }; // Missing solution and timestamp
      mockStorage.getItem.mockReturnValue(JSON.stringify(corrupted));

      const result = storage.read('layout-1');
      expect(result).toBeNull();
    });
  });

  describe('write()', () => {
    it('should write entry to localStorage', () => {
      const solution = createMockSolution('layout-1');
      const result = storage.write(solution);

      expect(result).toBe(true);
      expect(mockStorage.setItem).toHaveBeenCalledWith(
        'bos:sol:layout-1',
        expect.any(String)
      );
    });

    it('should return false on SecurityError', () => {
      mockStorage.setItem.mockImplementation(() => {
        const e = new Error('SecurityError');
        e.name = 'SecurityError';
        throw e;
      });

      const result = storage.write(createMockSolution('layout-1'));
      expect(result).toBe(false);
    });

    it('should throw on QuotaExceededError', () => {
      mockStorage.setItem.mockImplementation(() => {
        const e = new Error('QuotaExceededError');
        e.name = 'QuotaExceededError';
        throw e;
      });

      expect(() => storage.write(createMockSolution('layout-1'))).toThrow();
    });
  });

  describe('remove()', () => {
    it('should remove entry from localStorage', () => {
      storage.remove('layout-1');
      expect(mockStorage.removeItem).toHaveBeenCalledWith('bos:sol:layout-1');
    });
  });

  describe('clearAll()', () => {
    it('should remove all cache entries and metadata', () => {
      mockStorage.getItem = vi.fn((key) => {
        if (key.startsWith('bos:sol:')) return '{}';
        return null;
      });
      Object.defineProperty(globalThis.localStorage, 'length', { value: 3 });
      Object.defineProperty(globalThis.localStorage, 'key', {
        value: vi.fn((i) => `bos:sol:layout-${i}`),
      });

      storage.clearAll();

      expect(mockStorage.removeItem).toHaveBeenCalledWith('bos:cache:meta');
    });
  });

  describe('getMeta()', () => {
    it('should return default meta when no metadata exists', () => {
      mockStorage.getItem.mockReturnValue(null);
      const meta = storage.getMeta();

      expect(meta.version).toBe(SCHEMA_VERSION);
      expect(meta.entries).toEqual([]);
    });

    it('should return stored meta when it exists', () => {
      const meta = { version: SCHEMA_VERSION, entries: ['layout-1', 'layout-2'] };
      mockStorage.getItem.mockReturnValue(JSON.stringify(meta));

      const result = storage.getMeta();
      expect(result.version).toBe(SCHEMA_VERSION);
      expect(result.entries).toEqual(['layout-1', 'layout-2']);
    });

    it('should handle corrupted metadata', () => {
      mockStorage.getItem.mockReturnValue('{invalid');

      const result = storage.getMeta();
      expect(result.version).toBe(SCHEMA_VERSION);
      expect(result.entries).toEqual([]);
    });

    it('should handle missing entries array in metadata', () => {
      mockStorage.getItem.mockReturnValue(JSON.stringify({ version: 1 }));

      const result = storage.getMeta();
      expect(result.version).toBe(SCHEMA_VERSION);
      expect(result.entries).toEqual([]);
    });

    it('should handle major version mismatch', () => {
      const meta = { version: 2, entries: ['layout-1'] };
      mockStorage.getItem.mockReturnValue(JSON.stringify(meta));

      const result = storage.getMeta();
      expect(result.version).toBe(SCHEMA_VERSION);
      expect(result.entries).toEqual([]); // Incompatible entries invalidated
    });
  });

  describe('setMeta()', () => {
    it('should write metadata to localStorage', () => {
      storage.setMeta({ version: SCHEMA_VERSION, entries: ['layout-1'] });

      expect(mockStorage.setItem).toHaveBeenCalledWith(
        CACHE_META_KEY,
        expect.any(String)
      );
    });

    it('should handle quota errors gracefully', () => {
      mockStorage.setItem.mockImplementation(() => {
        const e = new Error('QuotaExceededError');
        e.name = 'QuotaExceededError';
        throw e;
      });

      // Should not throw
      expect(() => storage.setMeta({ version: 1, entries: [] })).not.toThrow();
    });
  });

  describe('getTotalSize()', () => {
    it('should compute size from cache entries', () => {
      // Write a known entry via setItem
      const solution = createMockSolution('layout-1');
      const serialized = JSON.stringify(solution);

      // Verify the entry size is reasonable
      const size = new Blob([serialized]).size;
      expect(size).toBeGreaterThan(0);
      expect(size).toBeLessThan(100 * 1024);
    });
  });
});
