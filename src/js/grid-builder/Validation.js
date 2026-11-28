/**
 * Validation rules for puzzle layouts.
 * Implements all validation constraints from data-model.md.
 */

import { TileType, isWall } from '../solver/Tile.js';

/**
 * Validate a layout and return results for each rule.
 * @param {Layout} layout
 * @returns {ValidationResult[]}
 */
export function validateLayout(layout) {
  const { grid, gridSize, playerStart, boxStarts, boxEnds } = layout;
  const results = [];

  results.push(checkPlayerCount(grid, gridSize, playerStart));
  results.push(checkBoxCount(boxStarts));
  results.push(checkBoxEndCount(boxStarts, boxEnds));
  results.push(checkReachability(grid, gridSize, playerStart));
  results.push(checkCornerBoxes(grid, gridSize, boxStarts, boxEnds));

  return results;
}

/**
 * Check: exactly one player start tile.
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @returns {ValidationResult}
 */
function checkPlayerCount(grid, gridSize, playerStart) {
  // Count unique player positions: playerStart + grid PLAYER_START tiles that don't match playerStart
  let totalCount = 0;
  if (playerStart) totalCount++;
  for (let r = 0; r < gridSize.rows; r++) {
    for (let c = 0; c < gridSize.cols; c++) {
      if (grid[r][c].type === TileType.PLAYER_START) {
        // Only count if it doesn't match playerStart (avoid double-counting)
        if (!playerStart || playerStart.row !== r || playerStart.col !== c) {
          totalCount++;
        }
      }
    }
  }
  return {
    rule: 'player-count',
    pass: totalCount === 1,
    message: totalCount === 0
      ? 'No player start tile'
      : totalCount === 1
        ? 'Exactly one player start'
        : `${totalCount} player start tiles (expected 1)`,
  };
}

/**
 * Check: at least one box start tile.
 * @param {{row: number, col: number}[]} boxStarts
 * @returns {ValidationResult}
 */
function checkBoxCount(boxStarts) {
  const pass = boxStarts.length >= 1;
  return {
    rule: 'box-count',
    pass,
    message: pass
      ? `${boxStarts.length} box start(s)`
      : 'No box start tiles',
  };
}

/**
 * Check: equal box start and end counts.
 * @param {{row: number, col: number}[]} boxStarts
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {ValidationResult}
 */
function checkBoxEndCount(boxStarts, boxEnds) {
  const pass = boxStarts.length === boxEnds.length;
  return {
    rule: 'box-end-count',
    pass,
    message: pass
      ? `${boxStarts.length} box start(s) and ${boxEnds.length} box end(s)`
      : `${boxStarts.length} box start(s) vs ${boxEnds.length} box end(s)`,
  };
}

/**
 * Check: player can reach all non-wall tiles via flood fill.
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @param {{row: number, col: number}} playerStart
 * @returns {ValidationResult}
 */
function checkReachability(grid, gridSize, playerStart) {
  if (!playerStart) {
    return {
      rule: 'reachability',
      pass: false,
      message: 'No player start position',
    };
  }

  const visited = new Set();
  const queue = [playerStart];
  visited.add(`${playerStart.row},${playerStart.col}`);

  const directions = [
    { dr: -1, dc: 0 }, // up
    { dr: 1, dc: 0 },  // down
    { dr: 0, dc: -1 }, // left
    { dr: 0, dc: 1 },  // right
  ];

  while (queue.length > 0) {
    const current = queue.shift();
    for (const { dr, dc } of directions) {
      const nr = current.row + dr;
      const nc = current.col + dc;

      if (nr < 0 || nr >= gridSize.rows || nc < 0 || nc >= gridSize.cols) continue;
      if (isWall(grid[nr][nc])) continue;

      const key = `${nr},${nc}`;
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ row: nr, col: nc });
      }
    }
  }

  // Count non-wall tiles (excluding implied perimeter)
  let nonWallCount = 0;
  for (let r = 0; r < gridSize.rows; r++) {
    for (let c = 0; c < gridSize.cols; c++) {
      if (!isWall(grid[r][c])) nonWallCount++;
    }
  }

  // Player start counts as reachable (it's the starting point)
  const reachableCount = visited.size;
  const pass = reachableCount >= nonWallCount;

  return {
    rule: 'reachability',
    pass,
    message: pass
      ? 'All tiles reachable'
      : `${nonWallCount - reachableCount} tile(s) unreachable`,
  };
}

/**
 * Check: no box start tile in a corner (adjacent to walls on two sides, including implied perimeter).
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @param {{row: number, col: number}[]} boxStarts
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {ValidationResult}
 */
function checkCornerBoxes(grid, gridSize, boxStarts, boxEnds) {
  const cornerBoxes = [];

  for (const box of boxStarts) {
    if (isInCorner(grid, gridSize, box, boxEnds)) {
      cornerBoxes.push(box);
    }
  }

  const pass = cornerBoxes.length === 0;
  return {
    rule: 'corner-box',
    pass,
    message: pass
      ? 'No boxes in corners'
      : `${cornerBoxes.length} box(es) in corner(s)`,
  };
}

/**
 * Check if a position is in a corner (adjacent to walls on two orthogonal sides).
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @param {{row: number, col: number}} pos
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {boolean}
 */
function isInCorner(grid, gridSize, pos, boxEnds) {
  // Check if this position is a box end (if so, it's acceptable)
  const isBoxEnd = boxEnds.some(
    (e) => e.row === pos.row && e.col === pos.col
  );
  if (isBoxEnd) return false;

  // Check for walls in two orthogonal directions
  const up = pos.row === 0 || isWall(grid[pos.row - 1][pos.col]);
  const down = pos.row === gridSize.rows - 1 || isWall(grid[pos.row + 1][pos.col]);
  const left = pos.col === 0 || isWall(grid[pos.row][pos.col - 1]);
  const right = pos.col === gridSize.cols - 1 || isWall(grid[pos.row][pos.col + 1]);

  // Corner = walls on two orthogonal sides
  const verticalWalls = up || down;
  const horizontalWalls = left || right;

  return verticalWalls && horizontalWalls;
}

/**
 * Get all validation results as a single pass/fail status.
 * @param {ValidationResult[]} results
 * @returns {boolean}
 */
export function allRulesPass(results) {
  return results.every((r) => r.pass);
}
