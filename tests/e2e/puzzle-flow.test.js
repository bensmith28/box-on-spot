/**
 * puzzle-flow.test.js — E2E-style integration test for full user journey.
 */

import { describe, it, expect } from 'vitest';
import { createGridBuilder } from '../../src/js/grid-builder/Grid.js';
import { validateLayout, allRulesPass } from '../../src/js/grid-builder/Validation.js';
import { solvePuzzle } from '../../src/js/solver/Solver.js';
import { TileType } from '../../src/js/solver/Tile.js';

describe('Full Puzzle Flow', () => {
  it('should complete the build → solve → display flow', () => {
    // Step 1: Create builder
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    // Step 2: Place perimeter walls
    for (let i = 0; i < 5; i++) {
      builder.selectedTile = TileType.WALL;
      builder.placeTile(0, i);
      builder.placeTile(4, i);
      builder.placeTile(i, 0);
      builder.placeTile(i, 4);
    }

    // Step 3: Place player (above the box so it can push down)
    builder.selectedTile = TileType.PLAYER_START;
    builder.placeTile(1, 2);

    // Step 4: Place box and goal (box below player, goal below box)
    builder.selectedTile = TileType.BOX_START;
    builder.placeTile(2, 2);

    builder.selectedTile = TileType.BOX_END;
    builder.placeTile(3, 2);

    // Step 5: Validate
    const results = validateLayout(builder.layout);
    expect(allRulesPass(results)).toBe(true);

    // Step 6: Solve
    const layout = builder.getLayout();
    const solution = solvePuzzle(layout);

    // Step 7: Verify solution
    expect(solution.solved).toBe(true);
    expect(solution.moveCount).toBeGreaterThan(0);
    expect(solution.moves.length).toBe(solution.moveCount);
    expect(solution.searchedStates).toBeGreaterThan(0);

    // Step 8: Verify solution states
    expect(solution.states.length).toBeGreaterThan(0);
    expect(solution.states[0].player.row).toBe(layout.playerStart.row);
    expect(solution.states[0].player.col).toBe(layout.playerStart.col);

    // Final state should have all boxes on goals
    const finalState = solution.states[solution.states.length - 1];
    for (const box of finalState.boxes) {
      const onGoal = layout.boxEnds.some(
        (goal) => goal.row === box.row && goal.col === box.col
      );
      expect(onGoal).toBe(true);
    }
  });

  it('should handle undo/redo during layout creation', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    // Place some tiles
    builder.selectedTile = TileType.WALL;
    builder.placeTile(1, 1);
    builder.placeTile(1, 2);
    builder.placeTile(1, 3);

    expect(builder.layout.grid[1][1].type).toBe(TileType.WALL);
    expect(builder.layout.grid[1][2].type).toBe(TileType.WALL);
    expect(builder.layout.grid[1][3].type).toBe(TileType.WALL);

    // Undo last placement
    builder.undo();
    expect(builder.layout.grid[1][3].type).not.toBe(TileType.WALL);

    // Redo
    builder.redo();
    expect(builder.layout.grid[1][3].type).toBe(TileType.WALL);
  });

  it('should handle resize during layout creation', () => {
    const builder = createGridBuilder({ rows: 5, cols: 5 });

    // Place some tiles
    builder.selectedTile = TileType.WALL;
    builder.placeTile(1, 1);

    builder.selectedTile = TileType.EMPTY;
    builder.placeTile(2, 2);

    // Expand
    builder.resize(10, 10);

    // Tiles should be preserved
    expect(builder.layout.grid[1][1].type).toBe(TileType.WALL);
    expect(builder.layout.grid[2][2].type).toBe(TileType.EMPTY);

    // Shrink
    builder.resize(5, 5);
    expect(builder.layout.gridSize.rows).toBe(5);
    expect(builder.layout.gridSize.cols).toBe(5);
  });
});
