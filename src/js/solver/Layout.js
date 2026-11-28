/**
 * Layout model — the complete puzzle configuration.
 */

import { createGridCell, createEmptyCell, TileType } from './Tile.js';

/**
 * Create a new Layout.
 * @param {object} params
 * @param {string} params.id - Unique identifier.
 * @param {string} params.name - User-assigned name.
 * @param {number} params.createdAt - Unix timestamp (ms).
 * @param {number} params.updatedAt - Unix timestamp (ms).
 * @param {{rows: number, cols: number}} params.gridSize - Grid dimensions.
 * @param {GridCell[][]} params.grid - 2D array of cells.
 * @param {{row: number, col: number}} params.playerStart - Player start position.
 * @param {{row: number, col: number}[]} params.boxStarts - Box start positions.
 * @param {{row: number, col: number}[]} params.boxEnds - Box end positions.
 * @param {LayoutSnapshot[]} [params.history=[]] - Undo/redo stack.
 * @returns {Layout}
 */
export function createLayout({
  id,
  name = '',
  createdAt = Date.now(),
  updatedAt = Date.now(),
  gridSize,
  grid,
  playerStart,
  boxStarts = [],
  boxEnds = [],
  history = [],
}) {
  return {
    id,
    name,
    createdAt,
    updatedAt,
    gridSize,
    grid,
    playerStart,
    boxStarts,
    boxEnds,
    history,
  };
}

/**
 * Create an empty grid of the given size.
 * @param {number} rows
 * @param {number} cols
 * @returns {GridCell[][]}
 */
export function createEmptyGrid(rows, cols) {
  const grid = [];
  for (let r = 0; r < rows; r++) {
    grid[r] = [];
    for (let c = 0; c < cols; c++) {
      grid[r][c] = createEmptyCell();
    }
  }
  return grid;
}

/**
 * Create a LayoutSnapshot for undo/redo.
 * @param {object} params
 * @param {{rows: number, cols: number}} params.gridSize
 * @param {GridCell[][]} params.grid
 * @param {{row: number, col: number}} params.playerStart
 * @param {{row: number, col: number}[]} params.boxStarts
 * @param {{row: number, col: number}[]} params.boxEnds
 * @returns {LayoutSnapshot}
 */
export function createSnapshot({ gridSize, grid, playerStart, boxStarts, boxEnds }) {
  return {
    gridSize: { ...gridSize },
    grid: grid.map(row => row.map(cell => ({ ...cell }))),
    playerStart: { ...playerStart },
    boxStarts: boxStarts.map(pos => ({ ...pos })),
    boxEnds: boxEnds.map(pos => ({ ...pos })),
  };
}

/**
 * Deep clone a Layout.
 * @param {Layout} layout
 * @returns {Layout}
 */
export function cloneLayout(layout) {
  return createLayout({
    id: layout.id,
    name: layout.name,
    createdAt: layout.createdAt,
    updatedAt: layout.updatedAt,
    gridSize: { ...layout.gridSize },
    grid: layout.grid.map(row => row.map(cell => ({ ...cell }))),
    playerStart: { ...layout.playerStart },
    boxStarts: layout.boxStarts.map(pos => ({ ...pos })),
    boxEnds: layout.boxEnds.map(pos => ({ ...pos })),
    history: [],
  });
}
