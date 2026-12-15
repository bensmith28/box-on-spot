/**
 * Heuristic.js — Manhattan distance heuristic and pattern database for IDA*.
 *
 * Computes an admissible heuristic combining:
 * 1. Manhattan distance: sum of per-box minimum distance to any box goal
 * 2. Pattern database penalty: deadlock pattern detection (corner, double-box-corridor, wall-chain)
 *
 * The total heuristic is guaranteed admissible: total ≥ 0 and total ≤ actual remaining moves.
 */

import { isWall } from './Tile.js';

/**
 * Compute the Manhattan distance heuristic for a game state using optimal
 * assignment (brute-force permutation matching). This ensures the heuristic
 * is admissible: it never overestimates the true cost.
 * For each box, compute the minimum Manhattan distance to any box goal position.
 * Sum across all boxes.
 * @param {{row: number, col: number}[]} boxes
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {number}
 */
function computeManhattanDistance(boxes, boxEnds) {
  if (boxes.length === 0) return 0;
  if (boxes.length !== boxEnds.length) {
    // Fallback to greedy when box/goal counts differ (shouldn't happen in valid puzzles)
    let total = 0;
    for (const box of boxes) {
      let minDist = Infinity;
      for (const goal of boxEnds) {
        const dist = Math.abs(box.row - goal.row) + Math.abs(box.col - goal.col);
        if (dist < minDist) minDist = dist;
      }
      total += minDist;
    }
    return total;
  }

  const n = boxes.length;

  // Generate all permutations of boxEnds indices
  const perms = generatePermutations(n);

  let minTotal = Infinity;
  for (const perm of perms) {
    let total = 0;
    for (let i = 0; i < n; i++) {
      const dist = Math.abs(boxes[i].row - boxEnds[perm[i]].row) +
                   Math.abs(boxes[i].col - boxEnds[perm[i]].col);
      total += dist;
    }
    if (total < minTotal) minTotal = total;
  }

  return minTotal;
}

/**
 * Generate all permutations of [0, 1, ..., n-1].
 * @param {number} n
 * @returns {number[][]}
 */
function generatePermutations(n) {
  const results = [];
  const a = Array.from({ length: n }, (_, i) => i);

  function permute(arr, m = []) {
    if (arr.length === 0) {
      results.push(m);
      return;
    }
    for (let i = 0; i < arr.length; i++) {
      const curr = arr.slice();
      const next = curr.splice(i, 1);
      permute(curr, m.concat(next));
    }
  }

  permute(a);
  return results;
}

/**
 * Detect corner deadlock patterns in the current state.
 * A corner deadlock occurs when a box is in a corner (not on a goal) with
 * walls or boundaries on two adjacent sides.
 * @param {{row: number, col: number}[]} boxes
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {number} Penalty count (number of boxes in corner deadlocks)
 */
function detectCornerDeadlocks(boxes, grid, gridSize, boxEnds) {
  let penalty = 0;
  for (const box of boxes) {
    // Skip boxes already on goals
    if (boxEnds.some(g => g.row === box.row && g.col === box.col)) continue;

    const up = box.row === 0 || isWall(grid[box.row - 1][box.col]);
    const down = box.row === gridSize.rows - 1 || isWall(grid[box.row + 1][box.col]);
    const left = box.col === 0 || isWall(grid[box.row][box.col - 1]);
    const right = box.col === gridSize.cols - 1 || isWall(grid[box.row][box.col + 1]);

    if ((up || down) && (left || right)) {
      penalty++;
    }
  }
  return penalty;
}

/**
 * Detect double-box corridor deadlock patterns.
 * Two adjacent boxes in a corridor end where both are against walls on their
 * outer sides, and neither can move back because they block each other.
 * @param {{row: number, col: number}[]} boxes
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {number} Penalty count (number of double-box-corridor deadlocks)
 */
function detectDoubleBoxCorridorDeadlocks(boxes, grid, gridSize, boxEnds) {
  let penalty = 0;
  const boxSet = new Set(boxes.map(b => `${b.row},${b.col}`));

  for (const box of boxes) {
    // Skip boxes already on goals
    if (boxEnds.some(g => g.row === box.row && g.col === box.col)) continue;

    // Check if this box has an adjacent box
    const adjacentBoxes = boxes.filter(b => {
      const dr = Math.abs(b.row - box.row);
      const dc = Math.abs(b.col - box.col);
      return dr + dc === 1;
    });

    for (const adj of adjacentBoxes) {
      // Determine the direction from box to adjacent box
      const dr = adj.row - box.row;
      const dc = adj.col - box.col;

      // Check the outer side of both boxes for walls
      const boxOuterRow = box.row - dr;
      const boxOuterCol = box.col - dc;
      const adjOuterRow = adj.row + dr;
      const adjOuterCol = adj.col + dc;

      const boxOuterWall = boxOuterRow < 0 || boxOuterRow >= gridSize.rows || boxOuterCol < 0 || boxOuterCol >= gridSize.cols
        || isWall(grid[boxOuterRow][boxOuterCol]);
      const adjOuterWall = adjOuterRow < 0 || adjOuterRow >= gridSize.rows || adjOuterCol < 0 || adjOuterCol >= gridSize.cols
        || isWall(grid[adjOuterRow][adjOuterCol]);

      if (boxOuterWall && adjOuterWall) {
        // Check perpendicular walls
        const perpDirs = dr !== 0 ? [
          { r: 0, c: -1 },
          { r: 0, c: 1 },
        ] : [
          { r: -1, c: 0 },
          { r: 1, c: 0 },
        ];

        let perpBlocked = false;
        for (const p of perpDirs) {
          const pr = box.row + p.r;
          const pc = box.col + p.c;
          const ar = adj.row + p.r;
          const ac = adj.col + p.c;
          const inBounds = pr >= 0 && pr < gridSize.rows && pc >= 0 && pc < gridSize.cols
            && ar >= 0 && ar < gridSize.rows && ac >= 0 && ac < gridSize.cols;
          if (inBounds && (isWall(grid[pr][pc]) || isWall(grid[ar][ac]))) {
            perpBlocked = true;
            break;
          }
        }

        if (perpBlocked) {
          penalty++;
        }
      }
    }
  }

  // Each deadlock is counted twice (once per box), so divide by 2
  return Math.floor(penalty / 2);
}

/**
 * Detect wall-chain deadlock patterns.
 * Boxes pushed along a wall where no box has a perpendicular escape.
 * @param {{row: number, col: number}[]} boxes
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {number} Penalty count (number of wall-chain deadlocks)
 */
function detectWallChainDeadlocks(boxes, grid, gridSize, boxEnds) {
  let penalty = 0;
  const boxSet = new Set(boxes.map(b => `${b.row},${b.col}`));

  for (const box of boxes) {
    // Skip boxes already on goals
    if (boxEnds.some(g => g.row === box.row && g.col === box.col)) continue;

    // Check if box is adjacent to a wall
    const wallDirs = [];
    if (box.row === 0 || isWall(grid[box.row - 1][box.col])) wallDirs.push({ r: -1, c: 0 });
    if (box.row === gridSize.rows - 1 || isWall(grid[box.row + 1][box.col])) wallDirs.push({ r: 1, c: 0 });
    if (box.col === 0 || isWall(grid[box.row][box.col - 1])) wallDirs.push({ r: 0, c: -1 });
    if (box.col === gridSize.cols - 1 || isWall(grid[box.row][box.col + 1])) wallDirs.push({ r: 0, c: 1 });

    if (wallDirs.length < 2) continue;

    // Check if there's a chain of boxes along the wall
    for (const wallDir of wallDirs) {
      let chainLength = 1;
      let r = box.row + wallDir.r;
      let c = box.col + wallDir.c;

      while (r >= 0 && r < gridSize.rows && c >= 0 && c < gridSize.cols
        && boxSet.has(`${r},${c}`)) {
        chainLength++;
        r += wallDir.r;
        c += wallDir.c;
      }

      if (chainLength >= 2) {
        // Check if the chain has no perpendicular escape
        let hasEscape = false;
        for (let i = 0; i < chainLength; i++) {
          const cr = box.row + wallDir.r * i;
          const cc = box.col + wallDir.c * i;
          // Check perpendicular directions (not toward the wall)
          const perpR = wallDir.c !== 0 ? -wallDir.r : 0;
          const perpC = wallDir.r !== 0 ? -wallDir.c : 0;

          const pr1 = cr + perpR;
          const pc1 = cc + perpC;
          const pr2 = cr - perpR;
          const pc2 = cc - perpC;

          const inBounds1 = pr1 >= 0 && pr1 < gridSize.rows && pc1 >= 0 && pc1 < gridSize.cols;
          const inBounds2 = pr2 >= 0 && pr2 < gridSize.rows && pc2 >= 0 && pc2 < gridSize.cols;

          if (inBounds1 && !isWall(grid[pr1][pc1])) { hasEscape = true; break; }
          if (inBounds2 && !isWall(grid[pr2][pc2])) { hasEscape = true; break; }
        }

        if (!hasEscape) {
          penalty++;
        }
      }
    }
  }

  return penalty;
}

/**
 * Compute the full heuristic result for a game state.
 * @param {{row: number, col: number}[]} boxes
 * @param {{row: number, col: number}[]} boxEnds
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @returns {{manhattanDistance: number, patternPenalty: number, total: number}}
 */
export function computeHeuristic(boxes, boxEnds, grid, gridSize) {
  const manhattanDistance = computeManhattanDistance(boxes, boxEnds);
  const patternPenalty =
    detectCornerDeadlocks(boxes, grid, gridSize, boxEnds) +
    detectDoubleBoxCorridorDeadlocks(boxes, grid, gridSize, boxEnds) +
    detectWallChainDeadlocks(boxes, grid, gridSize, boxEnds);

  return {
    manhattanDistance,
    patternPenalty,
    total: manhattanDistance + patternPenalty,
  };
}

/**
 * Generate pattern database entries for the current puzzle layout.
 * Returns an array of PatternDatabaseEntry objects.
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {Array<{patternKey: string, patternType: string, affectedBoxes: Array<{row: number, col: number}>, penalty: number}>}
 */
export function generatePatternDatabase(grid, gridSize, boxEnds) {
  const entries = [];

  // Detect corner deadlock patterns
  for (let r = 0; r < gridSize.rows; r++) {
    for (let c = 0; c < gridSize.cols; c++) {
      if (boxEnds.some(g => g.row === r && g.col === c)) continue;

      const up = r === 0 || isWall(grid[r - 1][c]);
      const down = r === gridSize.rows - 1 || isWall(grid[r + 1][c]);
      const left = c === 0 || isWall(grid[r][c - 1]);
      const right = c === gridSize.cols - 1 || isWall(grid[r][c + 1]);

      if ((up || down) && (left || right)) {
        entries.push({
          patternKey: `corner:${r},${c}`,
          patternType: 'corner',
          affectedBoxes: [{ row: r, col: c }],
          penalty: 1,
        });
      }
    }
  }

  // Detect double-box corridor patterns
  for (let r = 0; r < gridSize.rows; r++) {
    for (let c = 0; c < gridSize.cols; c++) {
      if (boxEnds.some(g => g.row === r && g.col === c)) continue;

      // Horizontal corridor
      if (c + 1 < gridSize.cols) {
        const box1OuterLeft = c === 0 || isWall(grid[r][c - 1]);
        const box2OuterRight = c + 1 === gridSize.cols - 1 || isWall(grid[r][c + 2]);
        const perpUp1 = r === 0 || isWall(grid[r - 1][c]);
        const perpDown1 = r === gridSize.rows - 1 || isWall(grid[r + 1][c]);
        const perpUp2 = r === 0 || isWall(grid[r - 1][c + 1]);
        const perpDown2 = r === gridSize.rows - 1 || isWall(grid[r + 1][c + 1]);

        if (box1OuterLeft && box2OuterRight && (perpUp1 || perpDown1) && (perpUp2 || perpDown2)) {
          entries.push({
            patternKey: `double-box-corridor:${r},${c}-${r},${c + 1}`,
            patternType: 'double-box-corridor',
            affectedBoxes: [{ row: r, col: c }, { row: r, col: c + 1 }],
            penalty: 2,
          });
        }
      }

      // Vertical corridor
      if (r + 1 < gridSize.rows) {
        const box1OuterTop = r === 0 || isWall(grid[r - 1][c]);
        const box2OuterBottom = r + 1 === gridSize.rows - 1 || isWall(grid[r + 2][c]);
        const perpLeft1 = c === 0 || isWall(grid[r][c - 1]);
        const perpRight1 = c === gridSize.cols - 1 || isWall(grid[r][c + 1]);
        const perpLeft2 = c === 0 || isWall(grid[r + 1][c - 1]);
        const perpRight2 = c === gridSize.cols - 1 || isWall(grid[r + 1][c + 1]);

        if (box1OuterTop && box2OuterBottom && (perpLeft1 || perpRight1) && (perpLeft2 || perpRight2)) {
          entries.push({
            patternKey: `double-box-corridor:${r},${c}-${r + 1},${c}`,
            patternType: 'double-box-corridor',
            affectedBoxes: [{ row: r, col: c }, { row: r + 1, col: c }],
            penalty: 2,
          });
        }
      }
    }
  }

  // Detect wall-chain patterns (simplified: chains of 2+ along a wall)
  for (let r = 0; r < gridSize.rows; r++) {
    for (let c = 0; c < gridSize.cols; c++) {
      if (boxEnds.some(g => g.row === r && g.col === c)) continue;

      // Horizontal wall chain
      if (c + 1 < gridSize.cols) {
        const wallAbove = r === 0 || isWall(grid[r - 1][c]);
        const wallAbove2 = r === 0 || isWall(grid[r - 1][c + 1]);
        if (wallAbove && wallAbove2) {
          // Check if there's a chain of boxes along this wall
          let chainLen = 0;
          for (let k = c; k < gridSize.cols; k++) {
            if (boxEnds.some(g => g.row === r && g.col === k)) break;
            chainLen++;
          }
          if (chainLen >= 2) {
            const affected = [];
            for (let k = 0; k < chainLen && c + k < gridSize.cols; k++) {
              affected.push({ row: r, col: c + k });
            }
            entries.push({
              patternKey: `wall-chain:h:${r},${c}-${r},${c + chainLen - 1}`,
              patternType: 'wall-chain',
              affectedBoxes: affected,
              penalty: chainLen,
            });
          }
        }
      }
    }
  }

  return entries;
}
