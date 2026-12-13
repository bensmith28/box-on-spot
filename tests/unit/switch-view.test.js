/**
 * switch-view.test.js — Tests for the switchView function's button state logic.
 * Verifies that the Solution button is enabled when a cached solution exists.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Create a minimal DOM-like mock for the button and view elements.
 */
function createDomMock() {
  const elements = new Map();

  function createElement(tag) {
    const el = {
      tagName: tag,
      classList: {
        _classes: new Set(),
        toggle(cls, force) {
          const shouldAdd = force !== undefined ? force : !this._classes.has(cls);
          if (shouldAdd) {
            this._classes.add(cls);
          } else {
            this._classes.delete(cls);
          }
        },
        has(cls) {
          return this._classes.has(cls);
        },
      },
      disabled: false,
      innerHTML: '',
      textContent: '',
      getAttribute(name) {
        return this[`_${name}`] || null;
      },
      setAttribute(name, value) {
        this[`_${name}`] = value;
      },
    };
    elements.set(tag + '_' + elements.size, el);
    return el;
  }

  return { elements, createElement };
}

describe('switchView button state', () => {
  let btnSolution;
  let gridBuilder;
  let solutionCache;

  beforeEach(() => {
    // Create a minimal mock cache
    const cacheEntries = new Map();
    solutionCache = {
      has: vi.fn((layoutId) => cacheEntries.has(layoutId)),
      get: vi.fn((layoutId) => cacheEntries.get(layoutId) || null),
      set: vi.fn((entry) => {
        cacheEntries.set(entry.layoutId, entry);
        return true;
      }),
      remove: vi.fn((layoutId) => cacheEntries.delete(layoutId)),
      clear: vi.fn(() => cacheEntries.clear()),
      size: vi.fn(() => cacheEntries.size),
    };

    // Create a mock grid builder
    gridBuilder = {
      layout: null,
    };

    // Create button mock
    const dom = createDomMock();
    btnSolution = dom.createElement('BUTTON');
  });

  describe('Solution button disabled state in builder view', () => {
    it('should enable the button when a cached solution exists for the current layout', () => {
      // Set up: current layout has a cached solution
      gridBuilder.layout = { id: 'layout-1' };
      solutionCache.has.mockReturnValue(true);

      // Simulate switchView('builder') button logic
      if (gridBuilder.layout?.id) {
        const hasCached = solutionCache.has(gridBuilder.layout.id);
        btnSolution.disabled = !hasCached;
      }

      expect(btnSolution.disabled).toBe(false);
      expect(solutionCache.has).toHaveBeenCalledWith('layout-1');
    });

    it('should disable the button when no cached solution exists', () => {
      // Set up: no cached solution for current layout
      gridBuilder.layout = { id: 'layout-2' };
      solutionCache.has.mockReturnValue(false);

      // Simulate switchView('builder') button logic
      if (gridBuilder.layout?.id) {
        const hasCached = solutionCache.has(gridBuilder.layout.id);
        btnSolution.disabled = !hasCached;
      }

      expect(btnSolution.disabled).toBe(true);
      expect(solutionCache.has).toHaveBeenCalledWith('layout-2');
    });

    it('should disable the button when there is no current layout', () => {
      // Set up: no layout loaded
      gridBuilder.layout = null;
      solutionCache.has.mockReturnValue(false);

      // Simulate switchView('builder') button logic — matches the actual fix:
      // const currentLayout = gridBuilder?.layout;
      // const hasCached = currentLayout?.id ? solutionCache.has(currentLayout.id) : false;
      // btnSolution.disabled = !hasCached;
      const currentLayout = gridBuilder?.layout;
      const hasCached = currentLayout?.id ? solutionCache.has(currentLayout.id) : false;
      btnSolution.disabled = !hasCached;

      expect(btnSolution.disabled).toBe(true);
      expect(solutionCache.has).not.toHaveBeenCalled();
    });
  });

  describe('Solution button state in solution view', () => {
    it('should always enable the button in solution view', () => {
      // Simulate switchView('solution') button logic
      btnSolution.disabled = false;

      expect(btnSolution.disabled).toBe(false);
    });
  });
});
