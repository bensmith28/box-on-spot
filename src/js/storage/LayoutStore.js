/**
 * LayoutStore.js — localStorage wrapper for SavedLayout persistence.
 */

const STORAGE_KEY = 'boxOnSpot:savedLayouts';

/**
 * @returns {LayoutStore}
 */
export function createLayoutStore() {
  /**
   * Get all saved layouts.
   * @returns {SavedLayout[]}
   */
  function getAll() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return [];
      return JSON.parse(data);
    } catch (e) {
      console.error('Failed to read saved layouts:', e);
      return [];
    }
  }

  /**
   * Save a layout.
   * @param {Layout} layout
   */
  function save(layout) {
    const savedLayout = {
      id: layout.id,
      name: layout.name,
      createdAt: layout.createdAt || Date.now(),
      updatedAt: Date.now(),
      layout: {
        gridSize: layout.gridSize,
        grid: layout.grid,
        playerStart: layout.playerStart,
        boxStarts: layout.boxStarts,
        boxEnds: layout.boxEnds,
      },
    };

    const layouts = getAll();
    const existingIdx = layouts.findIndex((l) => l.id === savedLayout.id);

    if (existingIdx >= 0) {
      layouts[existingIdx] = savedLayout;
    } else {
      layouts.push(savedLayout);
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layouts));
      return true;
    } catch (e) {
      console.error('Failed to save layout:', e);
      return false;
    }
  }

  /**
   * Load a layout by ID.
   * @param {string} id
   * @returns {Layout|null}
   */
  function load(id) {
    const layouts = getAll();
    const entry = layouts.find((l) => l.id === id);
    if (!entry) return null;

    return {
      id: entry.id,
      name: entry.name,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      gridSize: entry.layout.gridSize,
      grid: entry.layout.grid,
      playerStart: entry.layout.playerStart,
      boxStarts: entry.layout.boxStarts,
      boxEnds: entry.layout.boxEnds,
    };
  }

  /**
   * Delete a layout by ID.
   * @param {string} id
   * @returns {boolean}
   */
  function remove(id) {
    const layouts = getAll();
    const filtered = layouts.filter((l) => l.id !== id);
    if (filtered.length === layouts.length) return false;

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
      return true;
    } catch (e) {
      console.error('Failed to delete layout:', e);
      return false;
    }
  }

  /**
   * Update a layout's name.
   * @param {string} id
   * @param {string} name
   * @returns {boolean}
   */
  function updateName(id, name) {
    const layouts = getAll();
    const entry = layouts.find((l) => l.id === id);
    if (!entry) return false;

    entry.name = name;
    entry.updatedAt = Date.now();

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layouts));
      return true;
    } catch (e) {
      console.error('Failed to update layout name:', e);
      return false;
    }
  }

  return { getAll, save, load, remove, updateName };
}
