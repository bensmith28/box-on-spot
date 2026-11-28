/**
 * validation.test.js — Unit tests for validation rules.
 */

import { describe, it, expect } from 'vitest';
import { createLayout } from '../../src/js/solver/Layout.js';
import { TileType, createGridCell } from '../../src/js/solver/Tile.js';
import { validateLayout, allRulesPass } from '../../src/js/grid-builder/Validation.js';

/**
 * Create a valid 5x5 grid with perimeter walls.
 */
function createValidGrid() {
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

/**
 * Create a valid layout for testing.
 */
function createValidLayout() {
  return createLayout({
    id: 'valid',
    gridSize: { rows: 5, cols: 5 },
    grid: createValidGrid(),
    playerStart: { row: 2, col: 2 },
    boxStarts: [{ row: 2, col: 1 }],
    boxEnds: [{ row: 2, col: 3 }],
  });
}

describe('validateLayout', () => {
  it('should pass all rules for a valid layout', () => {
    const layout = createValidLayout();
    const results = validateLayout(layout);

    expect(allRulesPass(results)).toBe(true);
    expect(results.filter((r) => r.pass).length).toBe(results.length);
  });

  it('should fail player-count rule with no player', () => {
    const layout = createLayout({
      id: 'no-player',
      gridSize: { rows: 5, cols: 5 },
      grid: createValidGrid(),
      playerStart: null,
      boxStarts: [{ row: 2, col: 1 }],
      boxEnds: [{ row: 2, col: 3 }],
    });

    const results = validateLayout(layout);
    const playerRule = results.find((r) => r.rule === 'player-count');
    expect(playerRule.pass).toBe(false);
  });

  it('should fail player-count rule with multiple players', () => {
    const grid = createValidGrid();
    grid[1][1] = createGridCell(TileType.PLAYER_START, true);
    grid[2][2] = createGridCell(TileType.PLAYER_START, true);

    const layout = createLayout({
      id: 'multi-player',
      gridSize: { rows: 5, cols: 5 },
      grid,
      playerStart: { row: 2, col: 2 },
      boxStarts: [{ row: 2, col: 1 }],
      boxEnds: [{ row: 2, col: 3 }],
    });

    const results = validateLayout(layout);
    const playerRule = results.find((r) => r.rule === 'player-count');
    expect(playerRule.pass).toBe(false);
  });

  it('should fail box-count rule with no boxes', () => {
    const layout = createLayout({
      id: 'no-boxes',
      gridSize: { rows: 5, cols: 5 },
      grid: createValidGrid(),
      playerStart: { row: 2, col: 2 },
      boxStarts: [],
      boxEnds: [],
    });

    const results = validateLayout(layout);
    const boxRule = results.find((r) => r.rule === 'box-count');
    expect(boxRule.pass).toBe(false);
  });

  it('should fail box-end-count rule with unequal counts', () => {
    const layout = createLayout({
      id: 'unequal-boxes',
      gridSize: { rows: 5, cols: 5 },
      grid: createValidGrid(),
      playerStart: { row: 2, col: 2 },
      boxStarts: [{ row: 2, col: 1 }],
      boxEnds: [],
    });

    const results = validateLayout(layout);
    const boxEndRule = results.find((r) => r.rule === 'box-end-count');
    expect(boxEndRule.pass).toBe(false);
  });

  it('should fail reachability rule with unreachable tiles', () => {
    const grid = createValidGrid();
    // Add internal walls creating a barrier
    grid[2][1] = createGridCell(TileType.WALL, true);
    grid[2][2] = createGridCell(TileType.WALL, true);
    grid[2][3] = createGridCell(TileType.WALL, true);

    const layout = createLayout({
      id: 'unreachable',
      gridSize: { rows: 5, cols: 5 },
      grid,
      playerStart: { row: 1, col: 1 },
      boxStarts: [{ row: 3, col: 3 }],
      boxEnds: [{ row: 3, col: 3 }],
    });

    const results = validateLayout(layout);
    const reachRule = results.find((r) => r.rule === 'reachability');
    expect(reachRule.pass).toBe(false);
  });

  it('should fail corner-box rule', () => {
    const grid = createValidGrid();

    const layout = createLayout({
      id: 'corner-box',
      gridSize: { rows: 5, cols: 5 },
      grid,
      playerStart: { row: 2, col: 2 },
      boxStarts: [{ row: 1, col: 1 }], // Corner
      boxEnds: [{ row: 3, col: 3 }],
    });

    const results = validateLayout(layout);
    const cornerRule = results.find((r) => r.rule === 'corner-box');
    expect(cornerRule.pass).toBe(false);
  });

  it('should pass corner-box rule when corner is a goal', () => {
    const grid = createValidGrid();

    const layout = createLayout({
      id: 'corner-goal',
      gridSize: { rows: 5, cols: 5 },
      grid,
      playerStart: { row: 2, col: 2 },
      boxStarts: [{ row: 2, col: 1 }],
      boxEnds: [{ row: 1, col: 1 }], // Corner is a goal
    });

    const results = validateLayout(layout);
    const cornerRule = results.find((r) => r.rule === 'corner-box');
    expect(cornerRule.pass).toBe(true);
  });
});

describe('allRulesPass', () => {
  it('should return true when all rules pass', () => {
    const results = [
      { rule: 'a', pass: true },
      { rule: 'b', pass: true },
    ];
    expect(allRulesPass(results)).toBe(true);
  });

  it('should return false when any rule fails', () => {
    const results = [
      { rule: 'a', pass: true },
      { rule: 'b', pass: false },
    ];
    expect(allRulesPass(results)).toBe(false);
  });
});
