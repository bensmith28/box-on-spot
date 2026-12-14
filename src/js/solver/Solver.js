/**
 * Solver.js — Bidirectional BFS solver with IDA* fallback.
 *
 * Primary algorithm: Bidirectional BFS (searches from both initial and goal states).
 * Fallback: IDA* (Iterative Deepening A*) when bidirectional BFS exceeds memory budget.
 * Both algorithms guarantee optimal solutions.
 */

import { TileType, isWall } from './Tile.js';
import { createGameState, getCanonicalKey, isSolved as checkIsSolved } from './State.js';
import { createMove, createNullMove } from './Move.js';
import { createSolution, createUnsolvableSolution } from './Solution.js';
import { bidirectionalBFS } from './BidirectionalBFS.js';
import { idaStar } from './IDAStar.js';

const MAX_STATES = 1000000;

/**
 * BFS solver for the puzzle.
 * @param {Layout} layout
 * @returns {Solution}
 */
export function solvePuzzle(layout) {
  const { grid, gridSize, playerStart, boxStarts, boxEnds } = layout;

  // Handle zero-box puzzle (trivially solved)
  if (boxStarts.length === 0) {
    return createSolution({
      layoutId: layout.id,
      moves: [],
      moveCount: 0,
      states: [createGameState(playerStart, [])],
      solved: true,
      searchedStates: 0,
    });
  }

  // Create initial state
  const initialState = createGameState(playerStart, boxStarts);

  // Create goal state (boxes on goals; player position irrelevant for goal)
  const goalState = createGameState(
    { row: playerStart.row, col: playerStart.col },
    boxEnds.map(g => ({ ...g }))
  );

  // Phase 1: Try bidirectional BFS (primary algorithm)
  const bidirectionalResult = bidirectionalBFS(layout, 500000);
  if (bidirectionalResult) {
    // Reconstruct full state sequence
    const states = reconstructStates(layout, bidirectionalResult.solution.moves);
    return createSolution({
      layoutId: layout.id,
      moves: bidirectionalResult.solution.moves,
      moveCount: bidirectionalResult.solution.totalDepth,
      states,
      solved: true,
      searchedStates: bidirectionalResult.searchedStates,
    });
  }

  // Phase 2: Fallback to IDA* (memory-bound case)
  const idaResult = idaStar(layout);
  if (idaResult) {
    const states = reconstructStates(layout, idaResult.solution.moves);
    return createSolution({
      layoutId: layout.id,
      moves: idaResult.solution.moves,
      moveCount: idaResult.solution.totalDepth,
      states,
      solved: true,
      searchedStates: idaResult.searchedStates,
    });
  }

  // Phase 3: Exhausted — return unsolvable
  return createUnsolvableSolution(layout.id, MAX_STATES);
}

/**
 * Reconstruct full state sequence from moves.
 * @param {Layout} layout
 * @param {import('./Move.js').Move[]} moves
 * @returns {import('./State.js').GameState[]}
 */
function reconstructStates(layout, moves) {
  const { playerStart, boxStarts } = layout;
  let currentState = {
    player: { ...playerStart },
    boxes: boxStarts.map(b => ({ ...b })),
  };

  const states = [];
  // Initial state
  states.push({ player: { ...currentState.player }, boxes: currentState.boxes.map(b => ({ ...b })) });

  for (const move of moves) {
    const { nr, nc, pushedBox, boxTo } = applyMove(currentState, move.direction, layout.grid, layout.gridSize);
    currentState = {
      player: { row: nr, col: nc },
      boxes: pushedBox
        ? currentState.boxes.map(b =>
            b.row === pushedBox.row && b.col === pushedBox.col ? { ...boxTo } : { ...b }
          )
        : currentState.boxes.map(b => ({ ...b })),
    };
    states.push({ player: { ...currentState.player }, boxes: currentState.boxes.map(b => ({ ...b })) });
  }

  return states;
}

/**
 * Apply a move direction to a state, returning the result.
 * @param {import('./State.js').GameState} state
 * @param {string} direction
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @returns {{nr: number, nc: number, pushedBox: {row: number, col: number}|null, boxTo: {row: number, col: number}|null}}
 */
function applyMove(state, direction, grid, gridSize) {
  const dirs = {
    up: { dr: -1, dc: 0 },
    down: { dr: 1, dc: 0 },
    left: { dr: 0, dc: -1 },
    right: { dr: 0, dc: 1 },
  };
  const { dr, dc } = dirs[direction];
  const nr = state.player.row + dr;
  const nc = state.player.col + dc;

  let pushedBox = null;
  let boxTo = null;

  const boxIdx = state.boxes.findIndex(b => b.row === nr && b.col === nc);
  if (boxIdx >= 0) {
    const boxRow = state.boxes[boxIdx].row + dr;
    const boxCol = state.boxes[boxIdx].col + dc;
    pushedBox = { row: state.boxes[boxIdx].row, col: state.boxes[boxIdx].col };
    boxTo = { row: boxRow, col: boxCol };
  }

  return { nr, nc, pushedBox, boxTo };
}

/**
 * Check if a position is in a corner (adjacent to walls on two sides).
 * @param {GridCell[][]} grid
 * @param {{rows: number, cols: number}} gridSize
 * @param {{row: number, col: number}} pos
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {boolean}
 */
function isInCorner(grid, gridSize, pos, boxEnds) {
  const isBoxEnd = boxEnds.some(e => e.row === pos.row && e.col === pos.col);
  if (isBoxEnd) return false;

  const up = pos.row === 0 || isWall(grid[pos.row - 1][pos.col]);
  const down = pos.row === gridSize.rows - 1 || isWall(grid[pos.row + 1][pos.col]);
  const left = pos.col === 0 || isWall(grid[pos.row][pos.col - 1]);
  const right = pos.col === gridSize.cols - 1 || isWall(grid[pos.row][pos.col + 1]);

  return (up || down) && (left || right);
}
