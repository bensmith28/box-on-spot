/**
 * BidirectionalBFS.test.js — Unit tests for bidirectional BFS solver.
 */

import { describe, it, expect } from 'vitest';
import { createLayout } from '../../src/js/solver/Layout.js';
import { TileType, createGridCell } from '../../src/js/solver/Tile.js';
import { bidirectionalBFS } from '../../src/js/solver/BidirectionalBFS.js';

/**
 * Create a simple 5x5 layout with one box.
 * Player at (1,2), box at (2,2), goal at (3,2).
 * Expected: 1 move (down).
 */
function createSimpleLayout() {
  const grid = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => createGridCell(TileType.EMPTY))
  );

  // Perimeter walls
  for (let i = 0; i < 5; i++) {
    grid[0][i] = createGridCell(TileType.WALL, true);
    grid[4][i] = createGridCell(TileType.WALL, true);
    grid[i][0] = createGridCell(TileType.WALL, true);
    grid[i][4] = createGridCell(TileType.WALL, true);
  }

  return createLayout({
    id: 'simple-1',
    gridSize: { rows: 5, cols: 5 },
    grid,
    playerStart: { row: 1, col: 2 },
    boxStarts: [{ row: 2, col: 2 }],
    boxEnds: [{ row: 3, col: 2 }],
  });
}

/**
 * Create a layout where the box must travel a longer path.
 * Player at (2,1), box at (2,2), goal at (2,4).
 * Expected: 2 moves (right, right).
 * Player pushes box right from (2,2) to (2,3), then to (2,4).
 */
function createLongerPathLayout() {
  const grid = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => createGridCell(TileType.EMPTY))
  );

  // Perimeter walls
  for (let i = 0; i < 5; i++) {
    grid[0][i] = createGridCell(TileType.WALL, true);
    grid[4][i] = createGridCell(TileType.WALL, true);
    grid[i][0] = createGridCell(TileType.WALL, true);
    grid[i][4] = createGridCell(TileType.WALL, true);
  }

  return createLayout({
    id: 'longer-1',
    gridSize: { rows: 5, cols: 5 },
    grid,
    playerStart: { row: 2, col: 1 },
    boxStarts: [{ row: 2, col: 2 }],
    boxEnds: [{ row: 2, col: 4 }],
  });
}

describe('bidirectionalBFS', () => {
  describe('meeting-point detection', () => {
    it('should find the meeting point for a simple one-box puzzle', () => {
      const layout = createSimpleLayout();
      const result = bidirectionalBFS(layout);

      expect(result).not.toBeNull();
      expect(result.solution.moves.length).toBe(1);
      expect(result.solution.totalDepth).toBe(1);
    });

    it('should find optimal solution with correct total depth for longer path', () => {
      const layout = createLongerPathLayout();
      const result = bidirectionalBFS(layout);

      expect(result).not.toBeNull();
      expect(result.solution.moves.length).toBe(2);
      expect(result.solution.totalDepth).toBe(2);
    });
  });

  describe('memory budget enforcement', () => {
    it('should respect the memory budget limit', () => {
      // Create a layout that would require many states without the budget
      const grid = Array.from({ length: 10 }, () =>
        Array.from({ length: 10 }, () => createGridCell(TileType.EMPTY))
      );

      // Set perimeter walls
      for (let i = 0; i < 10; i++) {
        grid[0][i] = createGridCell(TileType.WALL, true);
        grid[9][i] = createGridCell(TileType.WALL, true);
        grid[i][0] = createGridCell(TileType.WALL, true);
        grid[i][9] = createGridCell(TileType.WALL, true);
      }

      const layout = createLayout({
        id: 'budget-test',
        gridSize: { rows: 10, cols: 10 },
        grid,
        playerStart: { row: 1, col: 1 },
        boxStarts: [{ row: 1, col: 2 }],
        boxEnds: [{ row: 1, col: 8 }],
      });

      // Use a generous budget — should find the solution
      const result = bidirectionalBFS(layout, 500000);

      expect(result).not.toBeNull();
      expect(result.solution.moves.length).toBe(6);
      expect(result.searchedStates).toBeLessThanOrEqual(500000);
    });
  });
});
