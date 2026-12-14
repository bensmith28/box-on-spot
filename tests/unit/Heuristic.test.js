/**
 * Heuristic.test.js — Unit tests for Manhattan distance and pattern database heuristics.
 */

import { describe, it, expect } from 'vitest';
import { createLayout } from '../../src/js/solver/Layout.js';
import { TileType, createGridCell } from '../../src/js/solver/Tile.js';
import { computeHeuristic, generatePatternDatabase } from '../../src/js/solver/Heuristic.js';

/**
 * Create a 5x5 grid with perimeter walls.
 */
function createWalledGrid() {
  const grid = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => createGridCell(TileType.EMPTY))
  );

  for (let i = 0; i < 5; i++) {
    grid[0][i] = createGridCell(TileType.WALL, true);
    grid[4][i] = createGridCell(TileType.WALL, true);
    grid[i][0] = createGridCell(TileType.WALL, true);
    grid[i][4] = createGridCell(TileType.WALL, true);
  }

  return grid;
}

describe('computeHeuristic', () => {
  it('should compute correct Manhattan distance for two boxes with optimal assignment', () => {
    const grid = createWalledGrid();
    // Use boxes that are not in corners to avoid pattern penalties
    const boxes = [
      { row: 2, col: 2 },
      { row: 2, col: 3 },
    ];
    const boxEnds = [
      { row: 3, col: 3 },
      { row: 3, col: 4 },
    ];

    const result = computeHeuristic(boxes, boxEnds, grid, { rows: 5, cols: 5 });

    // Optimal assignment (permutation matching):
    // Box (2,2) → (3,3): |2-3| + |2-3| = 2
    // Box (2,3) → (3,4): |2-3| + |3-4| = 2
    // Total Manhattan = 4 (greedy would also give 4 here)
    expect(result.manhattanDistance).toBe(4);
    expect(result.total).toBe(result.manhattanDistance); // No deadlocks in this config
  });
});

describe('pattern database detection', () => {
  it('should detect corner deadlock pattern', () => {
    const grid = Array.from({ length: 5 }, () =>
      Array.from({ length: 5 }, () => createGridCell(TileType.EMPTY))
    );

    for (let i = 0; i < 5; i++) {
      grid[0][i] = createGridCell(TileType.WALL, true);
      grid[4][i] = createGridCell(TileType.WALL, true);
      grid[i][0] = createGridCell(TileType.WALL, true);
      grid[i][4] = createGridCell(TileType.WALL, true);
    }

    const boxes = [{ row: 1, col: 1 }]; // Top-left corner
    const boxEnds = [{ row: 3, col: 3 }];

    const result = computeHeuristic(boxes, boxEnds, grid, { rows: 5, cols: 5 });

    // Manhattan: |1-3| + |1-3| = 4
    // Corner penalty: 1 (box at (1,1) is in corner)
    expect(result.manhattanDistance).toBe(4);
    expect(result.patternPenalty).toBe(1);
    expect(result.total).toBe(5);
  });

  it('should detect double-box corridor deadlock', () => {
    const grid = Array.from({ length: 5 }, () =>
      Array.from({ length: 5 }, () => createGridCell(TileType.EMPTY))
    );

    for (let i = 0; i < 5; i++) {
      grid[0][i] = createGridCell(TileType.WALL, true);
      grid[4][i] = createGridCell(TileType.WALL, true);
      grid[i][0] = createGridCell(TileType.WALL, true);
      grid[i][4] = createGridCell(TileType.WALL, true);
    }

    // Two boxes in corridor end
    const boxes = [
      { row: 1, col: 1 },
      { row: 1, col: 2 },
    ];
    const boxEnds = [{ row: 3, col: 3 }];

    const result = computeHeuristic(boxes, boxEnds, grid, { rows: 5, cols: 5 });

    // Should detect double-box-corridor deadlock
    expect(result.patternPenalty).toBeGreaterThan(0);
  });

  it('should detect wall-chain deadlock', () => {
    const grid = Array.from({ length: 5 }, () =>
      Array.from({ length: 5 }, () => createGridCell(TileType.EMPTY))
    );

    for (let i = 0; i < 5; i++) {
      grid[0][i] = createGridCell(TileType.WALL, true);
      grid[4][i] = createGridCell(TileType.WALL, true);
      grid[i][0] = createGridCell(TileType.WALL, true);
      grid[i][4] = createGridCell(TileType.WALL, true);
    }

    // Boxes pushed along top wall
    const boxes = [
      { row: 1, col: 1 },
      { row: 1, col: 2 },
      { row: 1, col: 3 },
    ];
    const boxEnds = [{ row: 3, col: 3 }];

    const result = computeHeuristic(boxes, boxEnds, grid, { rows: 5, cols: 5 });

    // Should detect wall-chain deadlock
    expect(result.patternPenalty).toBeGreaterThan(0);
  });

  it('should return zero heuristic for boxes already on goals', () => {
    const grid = createWalledGrid();
    const boxes = [
      { row: 3, col: 3 },
    ];
    const boxEnds = [
      { row: 3, col: 3 },
    ];

    const result = computeHeuristic(boxes, boxEnds, grid, { rows: 5, cols: 5 });

    expect(result.manhattanDistance).toBe(0);
    expect(result.patternPenalty).toBe(0);
    expect(result.total).toBe(0);
  });
});

describe('generatePatternDatabase', () => {
  it('should generate corner pattern entries', () => {
    const grid = createWalledGrid();
    const boxEnds = [{ row: 3, col: 3 }];
    const entries = generatePatternDatabase(grid, { rows: 5, cols: 5 }, boxEnds);

    const cornerEntries = entries.filter(e => e.patternType === 'corner');
    expect(cornerEntries.length).toBeGreaterThan(0);
  });

  it('should generate double-box-corridor pattern entries', () => {
    const grid = createWalledGrid();
    const boxEnds = [{ row: 3, col: 3 }];
    const entries = generatePatternDatabase(grid, { rows: 5, cols: 5 }, boxEnds);

    const corridorEntries = entries.filter(e => e.patternType === 'double-box-corridor');
    expect(corridorEntries.length).toBeGreaterThan(0);
  });

  it('should generate wall-chain pattern entries', () => {
    const grid = createWalledGrid();
    const boxEnds = [{ row: 3, col: 3 }];
    const entries = generatePatternDatabase(grid, { rows: 5, cols: 5 }, boxEnds);

    const wallChainEntries = entries.filter(e => e.patternType === 'wall-chain');
    expect(wallChainEntries.length).toBeGreaterThan(0);
  });
});
