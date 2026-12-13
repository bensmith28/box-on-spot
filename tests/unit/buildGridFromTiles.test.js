/**
 * buildGridFromTiles.test.js — Unit tests for the grid reconstruction helper.
 */

import { describe, it, expect } from 'vitest';
import { buildGridFromTiles } from '../../src/js/display/grid-utils.js';

describe('buildGridFromTiles', () => {
  it('should return an empty grid when tiles is empty', () => {
    const grid = buildGridFromTiles([], { rows: 3, cols: 3 });
    expect(grid).toHaveLength(3);
    expect(grid[0]).toHaveLength(3);
    expect(grid[0][0].type).toBe('empty');
    expect(grid[1][1].type).toBe('empty');
    expect(grid[2][2].type).toBe('empty');
  });

  it('should place a wall tile at the correct position (1-indexed → 0-indexed)', () => {
    const tiles = [{ row: 1, col: 1, type: 'wall' }];
    const grid = buildGridFromTiles(tiles, { rows: 3, cols: 3 });
    expect(grid[0][0].type).toBe('wall');
    expect(grid[0][1].type).toBe('empty');
    expect(grid[1][0].type).toBe('empty');
  });

  it('should place a box_start tile at the correct position', () => {
    const tiles = [{ row: 2, col: 2, type: 'box_start' }];
    const grid = buildGridFromTiles(tiles, { rows: 3, cols: 3 });
    expect(grid[1][1].type).toBe('box_start');
  });

  it('should place a box_end tile at the correct position', () => {
    const tiles = [{ row: 3, col: 3, type: 'box_end' }];
    const grid = buildGridFromTiles(tiles, { rows: 3, cols: 3 });
    expect(grid[2][2].type).toBe('box_end');
  });

  it('should place player_start tile at the correct position', () => {
    const tiles = [{ row: 1, col: 3, type: 'player_start' }];
    const grid = buildGridFromTiles(tiles, { rows: 3, cols: 3 });
    expect(grid[0][2].type).toBe('player_start');
  });

  it('should correctly place multiple tiles of different types', () => {
    const tiles = [
      { row: 1, col: 1, type: 'wall' },
      { row: 1, col: 3, type: 'wall' },
      { row: 2, col: 2, type: 'box_start' },
      { row: 3, col: 2, type: 'box_end' },
      { row: 2, col: 1, type: 'player_start' },
    ];
    const grid = buildGridFromTiles(tiles, { rows: 3, cols: 3 });

    expect(grid[0][0].type).toBe('wall');
    expect(grid[0][1].type).toBe('empty');
    expect(grid[0][2].type).toBe('wall');
    expect(grid[1][0].type).toBe('player_start');
    expect(grid[1][1].type).toBe('box_start');
    expect(grid[1][2].type).toBe('empty');
    expect(grid[2][0].type).toBe('empty');
    expect(grid[2][1].type).toBe('box_end');
    expect(grid[2][2].type).toBe('empty');
  });

  it('should clamp out-of-bounds tiles gracefully', () => {
    const tiles = [
      { row: 0, col: 0, type: 'wall' },       // 0-indexed → row - 1 = -1
      { row: 4, col: 4, type: 'wall' },         // out of bounds for 3x3
      { row: 1, col: 1, type: 'box_start' },    // valid
    ];
    const grid = buildGridFromTiles(tiles, { rows: 3, cols: 3 });

    // Out-of-bounds tiles should not crash; they are silently ignored
    expect(grid[0][0].type).toBe('box_start');
    expect(grid[0][1].type).toBe('empty');
    expect(grid[1][0].type).toBe('empty');
  });

  it('should handle tiles with null/undefined row or col', () => {
    const tiles = [
      { row: null, col: 1, type: 'wall' },
      { row: 2, col: null, type: 'wall' },
      { row: 1, col: 1, type: 'box_start' },
    ];
    const grid = buildGridFromTiles(tiles, { rows: 3, cols: 3 });
    expect(grid[0][0].type).toBe('box_start');
    expect(grid[0][1].type).toBe('empty');
    expect(grid[1][0].type).toBe('empty');
  });

  it('should handle null tiles array', () => {
    const grid = buildGridFromTiles(null, { rows: 3, cols: 3 });
    expect(grid).toHaveLength(3);
    expect(grid[0][0].type).toBe('empty');
  });

  it('should produce a grid matching the dimensions', () => {
    const tiles = [{ row: 5, col: 10, type: 'wall' }];
    const grid = buildGridFromTiles(tiles, { rows: 5, cols: 10 });
    expect(grid).toHaveLength(5);
    expect(grid[0]).toHaveLength(10);
    expect(grid[4][9].type).toBe('wall');
  });
});
