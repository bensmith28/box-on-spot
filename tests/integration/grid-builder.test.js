/**
 * grid-builder.test.js — Integration tests for grid builder interactions.
 */

import { describe, it, expect } from 'vitest';
import { createGridBuilder } from '../../src/js/grid-builder/Grid.js';
import { TileType, createGridCell } from '../../src/js/solver/Tile.js';
import { validateLayout, allRulesPass } from '../../src/js/grid-builder/Validation.js';

describe('Grid Builder Integration', () => {
  it('should create a valid 15x15 layout', () => {
    const builder = createGridBuilder({ rows: 15, cols: 15 });

    // Place player
    builder.selectedTile = TileType.PLAYER_START;
    builder.placeTile(7, 7);

    // Place boxes
    builder.selectedTile = TileType.BOX_START;
    builder.placeTile(7, 6);
    builder.placeTile(7, 8);

    builder.selectedTile = TileType.BOX_END;
    builder.placeTile(7, 5);
    builder.placeTile(7, 9);

    const results = validateLayout(builder.layout);
    expect(allRulesPass(results)).toBe(true);
  });

  it('should validate a simple solvable puzzle', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    // Perimeter walls are implied, but we need to place them for validation
    for (let i = 0; i < 5; i++) {
      builder.selectedTile = TileType.WALL;
      builder.placeTile(0, i);
      builder.placeTile(4, i);
      builder.placeTile(i, 0);
      builder.placeTile(i, 4);
    }

    builder.selectedTile = TileType.PLAYER_START;
    builder.placeTile(2, 2);

    builder.selectedTile = TileType.BOX_START;
    builder.placeTile(2, 1);

    builder.selectedTile = TileType.BOX_END;
    builder.placeTile(2, 3);

    const results = validateLayout(builder.layout);
    expect(allRulesPass(results)).toBe(true);
  });

  it('should detect corner-box on placement', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    // Place perimeter walls
    for (let i = 0; i < 5; i++) {
      builder.selectedTile = TileType.WALL;
      builder.placeTile(0, i);
      builder.placeTile(4, i);
      builder.placeTile(i, 0);
      builder.placeTile(i, 4);
    }

    builder.selectedTile = TileType.PLAYER_START;
    builder.placeTile(2, 2);

    // Place box in corner
    builder.selectedTile = TileType.BOX_START;
    builder.placeTile(1, 1);

    const results = validateLayout(builder.layout);
    const cornerRule = results.find((r) => r.rule === 'corner-box');
    expect(cornerRule.pass).toBe(false);
  });

  it('should handle grid resize preserving tiles', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    builder.selectedTile = TileType.PLAYER_START;
    builder.placeTile(2, 2);

    builder.selectedTile = TileType.BOX_START;
    builder.placeTile(1, 1);

    // Expand
    builder.resize(10, 10);

    // Verify tiles preserved
    expect(builder.layout.grid[2][2].type).toBe(TileType.PLAYER_START);
    expect(builder.layout.grid[1][1].type).toBe(TileType.BOX_START);
    expect(builder.layout.gridSize.rows).toBe(10);
    expect(builder.layout.gridSize.cols).toBe(10);

    // Shrink back
    builder.resize(5, 5);
    expect(builder.layout.gridSize.rows).toBe(5);
    expect(builder.layout.gridSize.cols).toBe(5);
  });

  it('should validate layout before submission', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    // No player, no boxes — should fail validation
    const results = validateLayout(builder.layout);
    expect(allRulesPass(results)).toBe(false);

    // Add player
    builder.selectedTile = TileType.PLAYER_START;
    builder.placeTile(2, 2);

    // Still no boxes — should fail
    const results2 = validateLayout(builder.layout);
    expect(allRulesPass(results2)).toBe(false);

    // Add box and goal
    builder.selectedTile = TileType.BOX_START;
    builder.placeTile(2, 1);
    builder.selectedTile = TileType.BOX_END;
    builder.placeTile(2, 3);

    // Add perimeter walls
    for (let i = 0; i < 5; i++) {
      builder.selectedTile = TileType.WALL;
      builder.placeTile(0, i);
      builder.placeTile(4, i);
      builder.placeTile(i, 0);
      builder.placeTile(i, 4);
    }

    // Should pass all rules
    const results3 = validateLayout(builder.layout);
    expect(allRulesPass(results3)).toBe(true);
  });

  it('should handle multiple boxes', () => {
    const builder = createGridBuilder({ rows: 7, cols: 7 });

    // Perimeter walls
    for (let i = 0; i < 7; i++) {
      builder.selectedTile = TileType.WALL;
      builder.placeTile(0, i);
      builder.placeTile(6, i);
      builder.placeTile(i, 0);
      builder.placeTile(i, 6);
    }

    builder.selectedTile = TileType.PLAYER_START;
    builder.placeTile(3, 3);

    builder.selectedTile = TileType.BOX_START;
    builder.placeTile(3, 2);
    builder.placeTile(3, 4);

    builder.selectedTile = TileType.BOX_END;
    builder.placeTile(3, 1);
    builder.placeTile(3, 5);

    const results = validateLayout(builder.layout);
    expect(allRulesPass(results)).toBe(true);
  });
});
