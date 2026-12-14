/**
 * edge-cases.test.js — Edge case tests for zero-box puzzles, unsolvable puzzles, and large grids.
 */

import { describe, it, expect } from 'vitest';
import { createLayout } from '../../src/js/solver/Layout.js';
import { TileType, createGridCell } from '../../src/js/solver/Tile.js';

describe('edge cases', () => {
  it('should handle zero-box puzzle (trivially solved)', () => {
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

  it('should detect unsolvable puzzle (box in corner)', () => {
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
      id: 'corner-box',
      gridSize: { rows: 5, cols: 5 },
      grid,
      playerStart: { row: 2, col: 2 },
      boxStarts: [{ row: 1, col: 1 }], // Corner position
      boxEnds: [{ row: 3, col: 3 }],
    });

    const solution = solvePuzzle(layout);
    expect(solution.solved).toBe(false);
  });

  it('should handle large grid efficiently', () => {
    const gridSize = 15;
    const grid = Array.from({ length: gridSize }, () =>
      Array.from({ length: gridSize }, () => createGridCell(TileType.EMPTY))
    );

    // Set perimeter walls
    for (let i = 0; i < gridSize; i++) {
      grid[0][i] = createGridCell(TileType.WALL, true);
      grid[gridSize - 1][i] = createGridCell(TileType.WALL, true);
      grid[i][0] = createGridCell(TileType.WALL, true);
      grid[i][gridSize - 1] = createGridCell(TileType.WALL, true);
    }

    const layout = createLayout({
      id: 'large-grid',
      gridSize: { rows: gridSize, cols: gridSize },
      grid,
      playerStart: { row: 1, col: 1 },
      boxStarts: [{ row: 1, col: 2 }],
      boxEnds: [{ row: 1, col: 3 }],
    });

    const solution = solvePuzzle(layout);
    expect(solution.solved).toBe(true);
    expect(solution.moveCount).toBeGreaterThan(0);
  });
});

import { solvePuzzle } from '../../src/js/solver/Solver.js';
