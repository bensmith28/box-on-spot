/**
 * Solver.js — BFS solver with corner-box stuck detection and sprite-position deduplication.
 */

import { TileType, isWall } from './Tile.js';
import { createGameState, getCanonicalKey, isSolved as checkIsSolved } from './State.js';
import { createMove, createNullMove } from './Move.js';
import { createSolution, createUnsolvableSolution } from './Solution.js';

const MAX_STATES = 1000000;

/**
 * BFS solver for the puzzle.
 * @param {Layout} layout
 * @returns {Solution}
 */
export function solvePuzzle(layout) {
  const { grid, gridSize, playerStart, boxStarts, boxEnds } = layout;

  // Create initial game state
  const initialState = createGameState(playerStart, boxStarts);

  // BFS
  const visited = new Map(); // canonicalKey -> GameState
  const queue = []; // [{ state, moves }]
  const initialKey = getCanonicalKey(initialState);
  visited.set(initialKey, initialState);
  queue.push({ state: initialState, moves: [] });

  let searchedStates = 0;
  let foundSolution = null;

  const directions = [
    { dir: 'up', dr: -1, dc: 0 },
    { dir: 'down', dr: 1, dc: 0 },
    { dir: 'left', dr: 0, dc: -1 },
    { dir: 'right', dr: 0, dc: 1 },
  ];

  while (queue.length > 0) {
    // Check max states
    if (searchedStates >= MAX_STATES) {
      return createUnsolvableSolution(layout.id, searchedStates);
    }

    const { state, moves } = queue.shift();
    searchedStates++;

    // Check if solved
    if (checkIsSolved(state, boxEnds)) {
      // Reconstruct full state sequence from initial to final
      const states = [];
      let currentState = { player: { ...initialState.player }, boxes: initialState.boxes.map(b => ({ ...b })) };
      for (const move of moves) {
        states.push({ player: { ...currentState.player }, boxes: currentState.boxes.map(b => ({ ...b })) });
        const { nr, nc, pushedBox, boxTo } = applyMove(currentState, move.direction, grid, gridSize);
        currentState = {
          player: { row: nr, col: nc },
          boxes: pushedBox
            ? currentState.boxes.map(b =>
                b.row === pushedBox.row && b.col === pushedBox.col ? { ...boxTo } : { ...b }
              )
            : currentState.boxes.map(b => ({ ...b })),
        };
      }
      states.push({ player: { ...currentState.player }, boxes: currentState.boxes.map(b => ({ ...b })) });

      foundSolution = createSolution({
        layoutId: layout.id,
        moves,
        moveCount: moves.length,
        states,
        solved: true,
        searchedStates,
      });
      break;
    }

    // Generate next states
    for (const { dir, dr, dc } of directions) {
      const playerRow = state.player.row + dr;
      const playerCol = state.player.col + dc;

      // Check bounds
      if (playerRow < 0 || playerRow >= gridSize.rows || playerCol < 0 || playerCol >= gridSize.cols) continue;

      // Check wall
      if (isWall(grid[playerRow][playerCol])) continue;

      // Check if there's a box at the target position
      const boxIdx = state.boxes.findIndex(b => b.row === playerRow && b.col === playerCol);
      let pushedBox = null;
      let boxToPos = null;

      if (boxIdx >= 0) {
        // Push the box
        const boxRow = state.boxes[boxIdx].row + dr;
        const boxCol = state.boxes[boxIdx].col + dc;

        // Check box destination bounds
        if (boxRow < 0 || boxRow >= gridSize.rows || boxCol < 0 || boxCol >= gridSize.cols) continue;

        // Check box destination is not a wall
        if (isWall(grid[boxRow][boxCol])) continue;

        // Check box destination is not occupied by another box
        const boxOccupied = state.boxes.some(
          (b, i) => i !== boxIdx && b.row === boxRow && b.col === boxCol
        );
        if (boxOccupied) continue;

        pushedBox = { row: state.boxes[boxIdx].row, col: state.boxes[boxIdx].col };
        boxToPos = { row: boxRow, col: boxCol };
      }

      // Create new state
      const newState = {
        player: { row: playerRow, col: playerCol },
        boxes: pushedBox
          ? state.boxes.map(b =>
              b.row === pushedBox.row && b.col === pushedBox.col ? boxToPos : b
            )
          : state.boxes,
      };

      // Corner-box stuck detection
      if (pushedBox && isInCorner(grid, gridSize, boxToPos, boxEnds)) {
        continue; // Box would be stuck in a corner
      }

      // Sprite-position deduplication
      const key = getCanonicalKey(newState);
      if (visited.has(key)) continue;

      visited.set(key, newState);

      // Create move
      const move = boxToPos
        ? createMove(dir, state.player, { row: playerRow, col: playerCol }, pushedBox, boxToPos)
        : createNullMove(dir, state.player, { row: playerRow, col: playerCol });

      queue.push({
        state: newState,
        moves: [...moves, move],
      });
    }
  }

  if (!foundSolution) {
    return createUnsolvableSolution(layout.id, searchedStates);
  }

  return foundSolution;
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
