/**
 * Grid.js — Grid state management, resize, tile placement.
 */

import { TileType, createEmptyCell, createGridCell } from '../solver/Tile.js';
import { createLayout, createEmptyGrid } from '../solver/Layout.js';
import { createUndoRedo } from './UndoRedo.js';

const GRID_MIN = 5;
const GRID_MAX = 50;

/**
 * @param {{rows: number, cols: number}} [initialSize={rows: 15, cols: 15}]
 * @returns {GridBuilder}
 */
export function createGridBuilder(initialSize = { rows: 15, cols: 15 }) {
  const rows = Math.max(GRID_MIN, Math.min(GRID_MAX, initialSize.rows));
  const cols = Math.max(GRID_MIN, Math.min(GRID_MAX, initialSize.cols));

  const layout = createLayout({
    id: generateId(),
    gridSize: { rows, cols },
    grid: createEmptyGrid(rows, cols),
    playerStart: { row: Math.floor(rows / 2), col: Math.floor(cols / 2) },
    boxStarts: [],
    boxEnds: [],
  });

  const undoRedo = createUndoRedo();

  return {
    layout,
    undoRedo,
    selectedTile: TileType.EMPTY,
    _nextId: Date.now(),
    __redoStack: [],

    /**
     * Place a tile at the given position.
     * @param {number} row
     * @param {number} col
     * @returns {boolean} Whether placement was successful.
     */
    placeTile(row, col) {
      const { gridSize, grid } = this.layout;
      if (row < 0 || row >= gridSize.rows || col < 0 || col >= gridSize.cols) return false;

      // Save state for undo
      undoRedo.pushSnapshot(this.layout);

      // Clear redo stack on new action
      this._redoStack = [];

      const cell = createGridCell(this.selectedTile, true);
      grid[row][col] = cell;

      // Update playerStart if placing player_start
      if (this.selectedTile === TileType.PLAYER_START) {
        this.layout.playerStart = { row, col };
      }

      // Update boxStarts and boxEnds
      if (this.selectedTile === TileType.BOX_START) {
        this.layout.boxStarts.push({ row, col });
      } else if (this.selectedTile === TileType.BOX_END) {
        this.layout.boxEnds.push({ row, col });
      }

      // Remove tile type if placing EMPTY
      if (this.selectedTile === TileType.EMPTY) {
        // Only clear playerStart if we're clearing the player's position
        if (this.layout.playerStart && this.layout.playerStart.row === row && this.layout.playerStart.col === col) {
          this.layout.playerStart = null;
        }
        this.layout.boxStarts = this.layout.boxStarts.filter(
          (p) => !(p.row === row && p.col === col)
        );
        this.layout.boxEnds = this.layout.boxEnds.filter(
          (p) => !(p.row === row && p.col === col)
        );
      }

      return true;
    },

    /**
     * Resize the grid. Tiles outside new bounds are discarded.
     * @param {number} newRows
     * @param {number} newCols
     * @returns {boolean}
     */
    resize(newRows, newCols) {
      const rows = Math.max(GRID_MIN, Math.min(GRID_MAX, newRows));
      const cols = Math.max(GRID_MIN, Math.min(GRID_MAX, newCols));

      if (rows === this.layout.gridSize.rows && cols === this.layout.gridSize.cols) {
        return false;
      }

      undoRedo.pushSnapshot(this.layout);

      const oldGrid = this.layout.grid;
      const oldRows = this.layout.gridSize.rows;
      const oldCols = this.layout.gridSize.cols;

      const newGrid = createEmptyGrid(rows, cols);

      // Preserve tiles that fit in the new grid
      for (let r = 0; r < Math.min(oldRows, rows); r++) {
        for (let c = 0; c < Math.min(oldCols, cols); c++) {
          newGrid[r][c] = oldGrid[r][c];
        }
      }

      this.layout.grid = newGrid;
      this.layout.gridSize = { rows, cols };
      this.layout.updatedAt = Date.now();

      // Adjust playerStart if out of bounds
      if (
        this.layout.playerStart &&
        (this.layout.playerStart.row >= rows || this.layout.playerStart.col >= cols)
      ) {
        this.layout.playerStart = {
          row: Math.min(this.layout.playerStart.row, rows - 1),
          col: Math.min(this.layout.playerStart.col, cols - 1),
        };
      }

      return true;
    },

    /**
     * Undo the last action.
     * @returns {LayoutSnapshot|null}
     */
    undo() {
      const snapshot = undoRedo.undo();
      if (!snapshot) return null;

      this._redoStack.push({
        gridSize: { ...this.layout.gridSize },
        grid: this.layout.grid.map(row => row.map(cell => ({ ...cell }))),
        playerStart: this.layout.playerStart ? { ...this.layout.playerStart } : null,
        boxStarts: this.layout.boxStarts.map(p => ({ ...p })),
        boxEnds: this.layout.boxEnds.map(p => ({ ...p })),
      });

      this.layout.gridSize = snapshot.gridSize;
      this.layout.grid = snapshot.grid;
      this.layout.playerStart = snapshot.playerStart;
      this.layout.boxStarts = snapshot.boxStarts;
      this.layout.boxEnds = snapshot.boxEnds;
      this.layout.updatedAt = Date.now();

      return snapshot;
    },

    /**
     * Redo the last undone action.
     * @returns {LayoutSnapshot|null}
     */
    redo() {
      if (this._redoStack.length === 0) return null;

      const snapshot = this._redoStack.pop();
      undoRedo.pushSnapshot({
        gridSize: { ...this.layout.gridSize },
        grid: this.layout.grid.map(row => row.map(cell => ({ ...cell }))),
        playerStart: this.layout.playerStart ? { ...this.layout.playerStart } : null,
        boxStarts: this.layout.boxStarts.map(p => ({ ...p })),
        boxEnds: this.layout.boxEnds.map(p => ({ ...p })),
      });

      this.layout.gridSize = snapshot.gridSize;
      this.layout.grid = snapshot.grid;
      this.layout.playerStart = snapshot.playerStart;
      this.layout.boxStarts = snapshot.boxStarts;
      this.layout.boxEnds = snapshot.boxEnds;
      this.layout.updatedAt = Date.now();

      return snapshot;
    },

    /**
     * Reset the grid to empty.
     */
    reset() {
      const { rows, cols } = this.layout.gridSize;
      undoRedo.pushSnapshot(this.layout);

      this.layout.grid = createEmptyGrid(rows, cols);
      this.layout.playerStart = { row: Math.floor(rows / 2), col: Math.floor(cols / 2) };
      this.layout.boxStarts = [];
      this.layout.boxEnds = [];
      this.layout.updatedAt = Date.now();
      undoRedo.clear();
    },

    /**
     * Load a layout into this builder.
     * @param {Layout} layout
     */
    loadLayout(layout) {
      undoRedo.clear();
      this.layout = createLayout({
        id: generateId(),
        name: layout.name || '',
        gridSize: layout.gridSize,
        grid: layout.grid.map(row => row.map(cell => ({ ...cell }))),
        playerStart: layout.playerStart,
        boxStarts: layout.boxStarts.map(p => ({ ...p })),
        boxEnds: layout.boxEnds.map(p => ({ ...p })),
      });
      this.layout.updatedAt = Date.now();
    },

    /**
     * Get the current layout (for solver).
     * @returns {Layout}
     */
    getLayout() {
      return {
        id: this.layout.id,
        gridSize: { ...this.layout.gridSize },
        grid: this.layout.grid.map(row => row.map(cell => ({ ...cell }))),
        playerStart: { ...this.layout.playerStart },
        boxStarts: this.layout.boxStarts.map(p => ({ ...p })),
        boxEnds: this.layout.boxEnds.map(p => ({ ...p })),
      };
    },

    get _redoStack() {
      return this.__redoStack;
    },
    set _redoStack(val) {
      this.__redoStack = val;
    },
  };
}

/**
 * Generate a simple unique ID.
 * @returns {string}
 */
function generateId() {
  return `layout_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
