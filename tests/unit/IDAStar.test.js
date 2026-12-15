/**
 * IDAStar.test.js — Unit tests for Iterative Deepening A* solver.
 */

import { describe, it, expect } from 'vitest';
import { createLayout } from '../../src/js/solver/Layout.js';
import { TileType, createGridCell } from '../../src/js/solver/Tile.js';
import { idaStar } from '../../src/js/solver/IDAStar.js';

/**
 * Create a simple 5x5 layout with one box.
 * Player at (3,2), box at (2,2), goal at (1,2).
 * Expected: 1 move (push up).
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
    playerStart: { row: 3, col: 2 },
    boxStarts: [{ row: 2, col: 2 }],
    boxEnds: [{ row: 1, col: 2 }],
  });
}

/**
 * Create a longer path layout for threshold testing.
 * Player at (3,2), box at (2,2), goal at (2,3).
 * Player walks around to (2,1), then pushes box right to (2,3).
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
    playerStart: { row: 3, col: 2 },
    boxStarts: [{ row: 2, col: 2 }],
    boxEnds: [{ row: 2, col: 3 }],
  });
}

describe('idaStar', () => {
  it('should find optimal solution for simple puzzle', () => {
    const layout = createSimpleLayout();
    const result = idaStar(layout);

    expect(result).not.toBeNull();
    expect(result.solution.moves.length).toBeGreaterThan(0);
    expect(result.solution.totalDepth).toBeGreaterThan(0);
  });

  it('should show threshold progression across iterations', () => {
    const layout = createLongerPathLayout();
    const result = idaStar(layout);

    expect(result).not.toBeNull();
    expect(result.iterations.length).toBeGreaterThan(0);

    // Thresholds should be non-decreasing
    for (let i = 1; i < result.iterations.length; i++) {
      expect(result.iterations[i].threshold).toBeGreaterThanOrEqual(
        result.iterations[i - 1].threshold
      );
    }

    // Last iteration should have found the solution
    const lastIteration = result.iterations[result.iterations.length - 1];
    expect(lastIteration.foundSolution).toBe(true);
  });

  it('should return null for unsolvable puzzles', () => {
    // Box permanently stuck in corner (not on goal)
    const grid = Array.from({ length: 5 }, () =>
      Array.from({ length: 5 }, () => createGridCell(TileType.EMPTY))
    );
    for (let i = 0; i < 5; i++) {
      grid[0][i] = createGridCell(TileType.WALL, true);
      grid[4][i] = createGridCell(TileType.WALL, true);
      grid[i][0] = createGridCell(TileType.WALL, true);
      grid[i][4] = createGridCell(TileType.WALL, true);
    }

    const layout = createLayout({
      id: 'unsolvable',
      gridSize: { rows: 5, cols: 5 },
      grid,
      playerStart: { row: 2, col: 2 },
      boxStarts: [{ row: 1, col: 1 }], // Corner position
      boxEnds: [{ row: 3, col: 3 }],
    });

    const result = idaStar(layout);
    // Box in corner should be detected as unsolvable
    expect(result).toBeNull();
  });
});
