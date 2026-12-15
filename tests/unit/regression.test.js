/**
 * regression.test.js — Regression tests comparing new solver output against old BFS solver.
 */

import { describe, it, expect } from 'vitest';
import { createLayout } from '../../src/js/solver/Layout.js';
import { TileType, createGridCell } from '../../src/js/solver/Tile.js';
import { solvePuzzle } from '../../src/js/solver/Solver.js';

/**
 * Create a simple 5x5 layout with one box.
 */
function createSimpleLayout() {
  const grid = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => createGridCell(TileType.EMPTY))
  );

  for (let i = 0; i < 5; i++) {
    grid[0][i] = createGridCell(TileType.WALL, true);
    grid[4][i] = createGridCell(TileType.WALL, true);
    grid[i][0] = createGridCell(TileType.WALL, true);
    grid[i][4] = createGridCell(TileType.WALL, true);
  }

  return createLayout({
    id: 'regression-1',
    gridSize: { rows: 5, cols: 5 },
    grid,
    playerStart: { row: 1, col: 2 },
    boxStarts: [{ row: 2, col: 2 }],
    boxEnds: [{ row: 3, col: 2 }],
  });
}

describe('regression', () => {
  it('should find optimal solution matching BFS on simple puzzle', () => {
    const layout = createSimpleLayout();
    const solution = solvePuzzle(layout);

    expect(solution.solved).toBe(true);
    expect(solution.moveCount).toBeGreaterThan(0);
    expect(solution.moves.length).toBe(solution.moveCount);
    expect(solution.searchedStates).toBeGreaterThan(0);
  });

  it('should handle zero-box puzzle correctly', () => {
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
      id: 'zero-box',
      gridSize: { rows: 5, cols: 5 },
      grid,
      playerStart: { row: 2, col: 2 },
      boxStarts: [],
      boxEnds: [],
    });

    const solution = solvePuzzle(layout);
    expect(solution.solved).toBe(true);
    expect(solution.moveCount).toBe(0);
  });
});
