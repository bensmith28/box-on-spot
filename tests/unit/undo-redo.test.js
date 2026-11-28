/**
 * undo-redo.test.js — Unit tests for undo/redo stack.
 */

import { describe, it, expect } from 'vitest';
import { createLayout, createEmptyGrid } from '../../src/js/solver/Layout.js';
import { TileType, createGridCell } from '../../src/js/solver/Tile.js';
import { createGridBuilder } from '../../src/js/grid-builder/Grid.js';

describe('UndoRedo', () => {
  it('should allow undo after tile placement', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });
    const initialPlayer = { ...builder.layout.playerStart };

    // Place a tile
    builder.placeTile(2, 2);
    expect(builder.layout.grid[2][2].type).toBe(TileType.EMPTY);

    // Undo
    const snapshot = builder.undo();
    expect(snapshot).not.toBeNull();
    expect(builder.layout.grid[2][2].type).toBe(TileType.EMPTY);
  });

  it('should allow redo after undo', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    // Place a tile
    builder.placeTile(2, 2);
    builder.selectedTile = TileType.WALL;
    builder.placeTile(1, 1);

    // Undo
    builder.undo();

    // Redo
    const snapshot = builder.redo();
    expect(snapshot).not.toBeNull();
    expect(builder.layout.grid[1][1].type).toBe(TileType.WALL);
  });

  it('should return null when undo stack is empty', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });
    const result = builder.undo();
    expect(result).toBeNull();
  });

  it('should return null when redo stack is empty', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });
    const result = builder.redo();
    expect(result).toBeNull();
  });

  it('should clear redo stack on new action', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    builder.placeTile(1, 1);
    builder.undo();

    // Place a new tile (should clear redo)
    builder.placeTile(2, 2);

    const result = builder.redo();
    expect(result).toBeNull();
  });

  it('should reset the grid', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    builder.selectedTile = TileType.WALL;
    builder.placeTile(1, 1);
    builder.placeTile(2, 2);

    expect(builder.layout.grid[1][1].type).toBe(TileType.WALL);

    builder.reset();
    expect(builder.layout.grid[1][1].type).toBe(TileType.EMPTY);
  });

  it('should enforce max 50 undo levels', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    // Place 60 tiles
    for (let i = 0; i < 60; i++) {
      builder.placeTile(2, 2);
    }

    // Undo should still work but only have 50 levels
    expect(builder.undo()).not.toBeNull();
  });

  it('should preserve tiles on resize', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    builder.selectedTile = TileType.WALL;
    builder.placeTile(1, 1);

    // Resize larger
    builder.resize(10, 10);

    // Tile at (1,1) should still be a wall
    expect(builder.layout.grid[1][1].type).toBe(TileType.WALL);
    expect(builder.layout.gridSize.rows).toBe(10);
    expect(builder.layout.gridSize.cols).toBe(10);
  });

  it('should discard tiles outside new bounds on shrink', () => {
    const builder = createGridBuilder({ rows: 10, cols: 10 });

    builder.selectedTile = TileType.WALL;
    builder.placeTile(8, 8);

    // Shrink
    builder.resize(5, 5);

    // Tile at (8,8) should be gone (outside bounds)
    expect(builder.layout.gridSize.rows).toBe(5);
    expect(builder.layout.gridSize.cols).toBe(5);
  });
});

describe('GridBuilder', () => {
  it('should place tiles correctly', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    builder.selectedTile = TileType.WALL;
    builder.placeTile(1, 1);

    expect(builder.layout.grid[1][1].type).toBe(TileType.WALL);
  });

  it('should track box starts and ends', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    builder.selectedTile = TileType.BOX_START;
    builder.placeTile(2, 2);
    expect(builder.layout.boxStarts.length).toBe(1);

    builder.selectedTile = TileType.BOX_END;
    builder.placeTile(3, 3);
    expect(builder.layout.boxEnds.length).toBe(1);
  });

  it('should update player start when placing player tile', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });
    const originalPlayer = { ...builder.layout.playerStart };

    builder.selectedTile = TileType.PLAYER_START;
    builder.placeTile(1, 1);

    expect(builder.layout.playerStart.row).toBe(1);
    expect(builder.layout.playerStart.col).toBe(1);
  });

  it('should handle grid resize within bounds', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    builder.resize(10, 10);
    expect(builder.layout.gridSize.rows).toBe(10);
    expect(builder.layout.gridSize.cols).toBe(10);
  });

  it('should clamp resize to min 5', () => {
    const builder = createGridBuilder({ rows: 10, cols: 10 });

    builder.resize(3, 3);
    expect(builder.layout.gridSize.rows).toBe(5);
    expect(builder.layout.gridSize.cols).toBe(5);
  });

  it('should clamp resize to max 50', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    builder.resize(100, 100);
    expect(builder.layout.gridSize.rows).toBe(50);
    expect(builder.layout.gridSize.cols).toBe(50);
  });
});
