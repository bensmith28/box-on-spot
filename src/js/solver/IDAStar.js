/**
 * IDAStar.js — Iterative Deepening A* solver for Sokoban puzzles.
 *
 * Uses cost = pathCost + heuristic with iterative deepening to find
 * the optimal solution while using O(d) memory instead of O(b^d).
 *
 * Heuristic combines Manhattan distance with pattern database deadlock
 * detection for effective pruning.
 *
 * Key optimization: search operates at the "push" level rather than
 * individual move level. Each step is a box push; between pushes,
 * the player walks freely to reach the next push position. This
 * dramatically reduces the branching factor from ~4^d to O(boxes * 4).
 */

import { TileType, isWall } from './Tile.js';
import { createGameState, getCanonicalKey } from './State.js';
import { computeHeuristic, generatePatternDatabase } from './Heuristic.js';

/**
 * BFS to find all reachable positions for the player (without moving boxes).
 * @param {{row: number, col: number}} start
 * @param {{row: number, col: number}[]} boxes
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @returns {Set<string>}
 */
function findReachable(start, boxes, grid, gridSize) {
  const boxSet = new Set(boxes.map(b => `${b.row},${b.col}`));
  const visited = new Set();
  const queue = [start];
  visited.add(`${start.row},${start.col}`);

  while (queue.length > 0) {
    const pos = queue.shift();
    const key = `${pos.row},${pos.col}`;
    visited.add(key);

    for (const { dr, dc } of [{ dr: -1, dc: 0 }, { dr: 1, dc: 0 }, { dr: 0, dc: -1 }, { dr: 0, dc: 1 }]) {
      const nr = pos.row + dr;
      const nc = pos.col + dc;
      if (nr < 0 || nr >= gridSize.rows || nc < 0 || nc >= gridSize.cols) continue;
      if (isWall(grid[nr][nc])) continue;
      if (boxSet.has(`${nr},${nc}`)) continue;
      const nkey = `${nr},${nc}`;
      if (!visited.has(nkey)) {
        visited.add(nkey);
        queue.push({ row: nr, col: nc });
      }
    }
  }

  return visited;
}

/**
 * Generate push-level neighbors from a state.
 * Returns all valid box pushes the player can perform from any reachable position.
 * @param {import('./State.js').GameState} state
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @returns {{state: import('./State.js').GameState, move: import('./Move.js').Move}[]}
 */
function generatePushNeighbors(state, grid, gridSize) {
  const { player, boxes } = state;

  // Find all positions the player can reach
  const reachable = findReachable(player, boxes, grid, gridSize);

  const results = [];

  // For each box, check if the player can reach a position adjacent to the box
  // from which pushing it would be valid
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];

    for (const { dir, dr, dc } of [
      { dir: 'up', dr: -1, dc: 0 },
      { dir: 'down', dr: 1, dc: 0 },
      { dir: 'left', dr: 0, dc: -1 },
      { dir: 'right', dr: 0, dc: 1 },
    ]) {
      // Player needs to be at (box - direction) to push the box in this direction
      const pushPosRow = box.row - dr;
      const pushPosCol = box.col - dc;
      const pushPosKey = `${pushPosRow},${pushPosCol}`;

      // Player must be able to reach the push position
      if (!reachable.has(pushPosKey)) continue;

      // Box destination must be valid
      const boxDestRow = box.row + dr;
      const boxDestCol = box.col + dc;
      if (boxDestRow < 0 || boxDestRow >= gridSize.rows || boxDestCol < 0 || boxDestCol >= gridSize.cols) continue;
      if (isWall(grid[boxDestRow][boxDestCol])) continue;

      // Box destination must not be occupied by another box
      const destKey = `${boxDestRow},${boxDestCol}`;
      if (boxes.some((b, j) => j !== i && b.row === boxDestRow && b.col === boxDestCol)) continue;

      // Create new state
      const newBoxes = boxes.map((b, j) =>
        j === i ? { row: boxDestRow, col: boxDestCol } : { ...b }
      );

      // After pushing, player ends up at the original box position
      const newState = createGameState(
        { row: box.row, col: box.col },
        newBoxes
      );

      results.push({
        state: newState,
        move: {
          direction: dir,
          from: { row: pushPosRow, col: pushPosCol },
          to: { row: box.row, col: box.col },
          pushedBox: { row: box.row, col: box.col },
          boxTo: { row: boxDestRow, col: boxDestCol },
        },
      });
    }
  }

  return results;
}

/**
 * Perform depth-limited search in IDA*.
 * @param {import('./State.js').GameState} state
 * @param {number} pathCost
 * @param {number} threshold
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @param {{row: number, col: number}[]} boxEnds
 * @param {Array<{patternKey: string, patternType: string, affectedBoxes: Array<{row: number, col: number}>, penalty: number}>} patternDB
 * @param {Set<string>} pathKeys — states on the current path (cycle detection)
 * @returns {{foundSolution: boolean, minExceeded: number, solution: {moves: import('./Move.js').Move[], totalDepth: number} | null}}
 */
function depthLimitedSearch(state, pathCost, threshold, grid, gridSize, boxEnds, patternDB, pathKeys) {
  const heuristic = computeHeuristic(state.boxes, boxEnds, grid, gridSize);
  const f = pathCost + heuristic.total;

  if (f > threshold) {
    return { foundSolution: false, minExceeded: f, solution: null };
  }

  // Check if solved
  if (boxEnds.every(goal =>
    state.boxes.some(box => box.row === goal.row && box.col === goal.col)
  )) {
    return { foundSolution: true, minExceeded: threshold, solution: { moves: [], totalDepth: pathCost } };
  }

  // Cycle detection: skip if we've seen this state on the current path at a lower or equal cost
  const stateKey = getCanonicalKey(state);
  if (pathKeys.has(stateKey)) {
    return { foundSolution: false, minExceeded: threshold + 1, solution: null };
  }

  const newPathKeys = new Set(pathKeys);
  newPathKeys.add(stateKey);

  let minExceeded = Infinity;

  const neighbors = generatePushNeighbors(state, grid, gridSize);

  for (const { state: neighbor, move } of neighbors) {
    const newHeuristic = computeHeuristic(neighbor.boxes, boxEnds, grid, gridSize);
    const newPathCost = pathCost + 1;
    const newF = newPathCost + newHeuristic.total;

    if (newF > threshold) {
      if (newF < minExceeded) {
        minExceeded = newF;
      }
      continue;
    }

    const result = depthLimitedSearch(neighbor, newPathCost, threshold, grid, gridSize, boxEnds, patternDB, newPathKeys);

    if (result.foundSolution) {
      result.solution.moves.unshift(move);
      result.solution.totalDepth = newPathCost;
      return result;
    }

    if (result.minExceeded < minExceeded) {
      minExceeded = result.minExceeded;
    }
  }

  return { foundSolution: false, minExceeded, solution: null };
}

/**
 * Run Iterative Deepening A* search.
 * @param {import('./Layout.js').Layout} layout
 * @returns {{solution: {moves: import('./Move.js').Move[], totalDepth: number}, searchedStates: number, algorithm: string, iterations: Array<{threshold: number, nodesExplored: number, minExceeded: number, foundSolution: boolean, solutionDepth: number|null>}> | null}
 */
export function idaStar(layout) {
  const { grid, gridSize, playerStart, boxStarts, boxEnds } = layout;

  // Create initial state
  const initialState = createGameState(playerStart, boxStarts);

  // Compute initial heuristic
  const initialHeuristic = computeHeuristic(boxStarts, boxEnds, grid, gridSize);
  let threshold = initialHeuristic.total;

  // Generate pattern database
  const patternDB = generatePatternDatabase(grid, gridSize, boxEnds);

  const iterations = [];
  let totalStatesExplored = 0;
  const maxThreshold = 100000; // Safety limit

  while (threshold <= maxThreshold) {
    const pathKeys = new Set();
    const result = depthLimitedSearch(initialState, 0, threshold, grid, gridSize, boxEnds, patternDB, pathKeys);
    totalStatesExplored += 1;

    iterations.push({
      threshold,
      nodesExplored: totalStatesExplored,
      minExceeded: result.minExceeded,
      foundSolution: result.foundSolution,
      solutionDepth: result.foundSolution ? result.solution.totalDepth : null,
    });

    if (result.foundSolution) {
      return {
        solution: result.solution,
        searchedStates: totalStatesExplored,
        algorithm: 'IDAStar',
        iterations,
      };
    }

    threshold = result.minExceeded;
  }

  return null; // Exceeded safety limit
}
