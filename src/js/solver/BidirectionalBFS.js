/**
 * BidirectionalBFS.js — Bidirectional BFS solver for Sokoban puzzles.
 *
 * Searches from both the initial state and the goal state simultaneously,
 * reducing the effective state space from O(b^d) to approximately O(b^(d/2)).
 *
 * Meeting-point detection uses box-position-only canonical keys since the
 * Sokoban goal is defined by box positions alone (player position is
 * irrelevant to goal detection).
 */

import { TileType, isWall } from './Tile.js';
import { createGameState, getCanonicalKey } from './State.js';

/** Default memory budget: 500,000 total states (250,000 per frontier). */
const DEFAULT_MEMORY_BUDGET = 500000;
const DEFAULT_PER_FRONTIER = 250000;

/** Generate a box-only canonical key from box positions. */
function getBoxOnlyKey(boxes) {
  return boxes.map(b => `${b.row},${b.col}`).join('|');
}

/** Generate forward neighbor states (pushing boxes forward). */
function generateForwardNeighbors(state, grid, gridSize) {
  const { player, boxes } = state;
  const results = [];
  const directions = [
    { dir: 'up', dr: -1, dc: 0 },
    { dir: 'down', dr: 1, dc: 0 },
    { dir: 'left', dr: 0, dc: -1 },
    { dir: 'right', dr: 0, dc: 1 },
  ];

  for (const { dir, dr, dc } of directions) {
    const pr = player.row + dr;
    const pc = player.col + dc;
    if (pr < 0 || pr >= gridSize.rows || pc < 0 || pc >= gridSize.cols) continue;
    if (isWall(grid[pr][pc])) continue;

    const boxIdx = boxes.findIndex(b => b.row === pr && b.col === pc);
    if (boxIdx < 0) {
      results.push({
        state: createGameState({ row: pr, col: pc }, boxes.map(b => ({ ...b }))),
        move: { direction: dir, from: { ...player }, to: { row: pr, col: pc }, pushedBox: null, boxTo: null },
      });
      continue;
    }

    const boxRow = boxes[boxIdx].row + dr;
    const boxCol = boxes[boxIdx].col + dc;
    if (boxRow < 0 || boxRow >= gridSize.rows || boxCol < 0 || boxCol >= gridSize.cols) continue;
    if (isWall(grid[boxRow][boxCol])) continue;
    if (boxes.some((b, i) => i !== boxIdx && b.row === boxRow && b.col === boxCol)) continue;

    const newBoxes = boxes.map(b =>
      b.row === boxes[boxIdx].row && b.col === boxes[boxIdx].col ? { row: boxRow, col: boxCol } : { ...b }
    );
    results.push({
      state: createGameState({ row: pr, col: pc }, newBoxes),
      move: {
        direction: dir, from: { ...player }, to: { row: pr, col: pc },
        pushedBox: { row: boxes[boxIdx].row, col: boxes[boxIdx].col },
        boxTo: { row: boxRow, col: boxCol },
      },
    });
  }
  return results;
}

/**
 * Generate backward neighbor states (predecessors in the forward search).
 * For each box in the current state, we try to "un-push" it: imagine a forward move
 * where the player pushed this box to its current position. The predecessor state has
 * the box one step back and the player one more step back.
 *
 * For a box at position B that was pushed in direction D:
 *   - Box was at B - D in the predecessor
 *   - Player was at B - 2*D in the predecessor (to push the box)
 *   - In the predecessor, the player moves toward the box (direction D), pushing it to B
 */
function generateBackwardNeighbors(state, grid, gridSize, boxEnds) {
  const { player, boxes } = state;
  const results = [];
  const boxSet = new Set(boxes.map(b => `${b.row},${b.col}`));

  // Try each box and each direction to find valid "un-pushes"
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];

    for (const { dir, dr, dc } of [
      { dir: 'up', dr: -1, dc: 0 },
      { dir: 'down', dr: 1, dc: 0 },
      { dir: 'left', dr: 0, dc: -1 },
      { dir: 'right', dr: 0, dc: 1 },
    ]) {
      // The box was pushed from (box - D) to (box)
      const boxPrevRow = box.row - dr;
      const boxPrevCol = box.col - dc;

      // The player was at (box - 2*D) to push the box
      const playerPrevRow = box.row - 2 * dr;
      const playerPrevCol = box.col - 2 * dc;

      // Check player previous position bounds
      if (playerPrevRow < 0 || playerPrevRow >= gridSize.rows || playerPrevCol < 0 || playerPrevCol >= gridSize.cols) continue;
      // Check player previous position is not a wall
      if (isWall(grid[playerPrevRow][playerPrevCol])) continue;
      // Check box previous position bounds
      if (boxPrevRow < 0 || boxPrevRow >= gridSize.rows || boxPrevCol < 0 || boxPrevCol >= gridSize.cols) continue;
      // Check box previous position is not a wall
      if (isWall(grid[boxPrevRow][boxPrevCol])) continue;
      // Check box previous position is not occupied by another box
      if (boxSet.has(`${boxPrevRow},${boxPrevCol}`)) continue;
      // Check player previous position is not occupied by another box
      if (boxSet.has(`${playerPrevRow},${playerPrevCol}`)) continue;

      // Create predecessor state: box moves from (boxPrev) to (box), player moves from (playerPrev) to (boxPrev)
      const newBoxes = boxes.map((b, j) =>
        j === i ? { row: boxPrevRow, col: boxPrevCol } : { ...b }
      );

      results.push({
        state: createGameState({ row: boxPrevRow, col: boxPrevCol }, newBoxes),
        move: {
          direction: dir,
          from: { row: playerPrevRow, col: playerPrevCol },
          to: { row: boxPrevRow, col: boxPrevCol },
          pushedBox: { row: boxPrevRow, col: boxPrevCol },
          boxTo: { ...box },
        },
      });
    }
  }

  return results;
}

/** BFS node: state + depth + parent reference + move from parent. */
function createNode(state, depth, parent, moveFromParent) {
  return { state, depth, parent, moveFromParent };
}

/** Reconstruct the solution path from the meeting point. */
function reconstructSolution(meetingPoint) {
  const forwardMoves = [];
  let current = meetingPoint.forwardState;
  const seen = new Set();
  while (current.parent !== null) {
    if (seen.has(current.state)) break;
    seen.add(current.state);
    forwardMoves.push(current.moveFromParent);
    current = current.parent;
  }
  forwardMoves.reverse();

  const backwardMoves = [];
  current = meetingPoint.backwardState;
  const seen2 = new Set();
  while (current.parent !== null) {
    if (seen2.has(current.state)) break;
    seen2.add(current.state);
    backwardMoves.push(current.moveFromParent);
    current = current.parent;
  }
  backwardMoves.reverse();

  return {
    moves: [...forwardMoves, ...backwardMoves],
    totalDepth: meetingPoint.totalDepth,
  };
}

/** Run bidirectional BFS to find the optimal solution. */
export function bidirectionalBFS(layout, memoryBudget = DEFAULT_MEMORY_BUDGET) {
  const { grid, gridSize, playerStart, boxStarts, boxEnds } = layout;

  const initialState = createGameState(playerStart, boxStarts);
  const goalState = createGameState(
    { row: playerStart.row, col: playerStart.col },
    boxEnds.map(g => ({ ...g }))
  );

  // Forward: full key -> node, box key -> node (for meeting point detection)
  const forwardFullKeyMap = new Map();
  const forwardBoxKeyMap = new Map();
  // Backward: box key -> node
  const backwardBoxKeyMap = new Map();

  const initialKey = getCanonicalKey(initialState);
  const initialBoxKey = getBoxOnlyKey(initialState.boxes);
  const goalBoxKey = getBoxOnlyKey(goalState.boxes);

  const forwardRoot = createNode(initialState, 0, null, null);
  const backwardRoot = createNode(goalState, 0, null, null);

  forwardFullKeyMap.set(initialKey, forwardRoot);
  forwardBoxKeyMap.set(initialBoxKey, forwardRoot);
  backwardBoxKeyMap.set(goalBoxKey, backwardRoot);

  // Check for immediate meeting
  if (forwardBoxKeyMap.has(goalBoxKey)) {
    return {
      solution: { moves: [], totalDepth: 0 },
      searchedStates: 2,
      algorithm: 'bidirectionalBFS',
    };
  }
  if (backwardBoxKeyMap.has(initialBoxKey)) {
    return {
      solution: { moves: [], totalDepth: 0 },
      searchedStates: 2,
      algorithm: 'bidirectionalBFS',
    };
  }

  // BFS layers
  let forwardLayer = [forwardRoot];
  let backwardLayer = [backwardRoot];
  let totalStatesExplored = 2;
  const perFrontierLimit = Math.floor(memoryBudget / 2);
  const maxIterations = 10000;
  let iterations = 0;

  while (totalStatesExplored < memoryBudget && iterations < maxIterations) {
    iterations++;

    // Expand the smaller frontier
    let layer, isForward;
    if (forwardLayer.length <= backwardLayer.length) {
      layer = forwardLayer;
      isForward = true;
    } else {
      layer = backwardLayer;
      isForward = false;
    }

    const newLayer = [];
    let statesExplored = 0;

    for (const node of layer) {
      if (totalStatesExplored >= memoryBudget) break;
      if ((isForward ? forwardFullKeyMap : backwardBoxKeyMap).size >= perFrontierLimit) break;

      const neighbors = isForward
        ? generateForwardNeighbors(node.state, grid, gridSize)
        : generateBackwardNeighbors(node.state, grid, gridSize, boxEnds);

      for (const { state: neighbor, move } of neighbors) {
        if (totalStatesExplored >= memoryBudget) break;
        if ((isForward ? forwardFullKeyMap : backwardBoxKeyMap).size >= perFrontierLimit) break;

        const key = isForward ? getCanonicalKey(neighbor) : getBoxOnlyKey(neighbor.boxes);
        const visitedMap = isForward ? forwardFullKeyMap : backwardBoxKeyMap;
        if (visitedMap.has(key)) continue;

        const childNode = createNode(neighbor, node.depth + 1, node, move);
        visitedMap.set(key, childNode);

        if (isForward) {
          const boxKey = getBoxOnlyKey(neighbor.boxes);
          forwardBoxKeyMap.set(boxKey, childNode);
        }

        newLayer.push(childNode);
        statesExplored++;
      }
    }

    totalStatesExplored += statesExplored;

    // Check for meeting point
    let meetingPoint = null;
    if (isForward) {
      for (const [boxKey, forwardNode] of forwardBoxKeyMap) {
        const backwardNode = backwardBoxKeyMap.get(boxKey);
        if (backwardNode) {
          const totalDepth = forwardNode.depth + backwardNode.depth;
          if (!meetingPoint || totalDepth < meetingPoint.totalDepth) {
            meetingPoint = { forwardState: forwardNode, backwardState: backwardNode, boxKey, totalDepth };
          }
        }
      }
    } else {
      for (const [boxKey, backwardNode] of backwardBoxKeyMap) {
        const forwardNode = forwardBoxKeyMap.get(boxKey);
        if (forwardNode) {
          const totalDepth = forwardNode.depth + backwardNode.depth;
          if (!meetingPoint || totalDepth < meetingPoint.totalDepth) {
            meetingPoint = { forwardState: forwardNode, backwardState: backwardNode, boxKey, totalDepth };
          }
        }
      }
    }

    if (meetingPoint) {
      const solution = reconstructSolution(meetingPoint);
      if (solution) {
        return {
          solution,
          searchedStates: totalStatesExplored,
          algorithm: 'bidirectionalBFS',
        };
      }
    }

    if (isForward) {
      forwardLayer = newLayer;
    } else {
      backwardLayer = newLayer;
    }
  }

  return null;
}
