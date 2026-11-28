/**
 * GameState model — the state of the puzzle at any point.
 */

/**
 * Create a GameState.
 * @param {{row: number, col: number}} player - Player position.
 * @param {{row: number, col: number}[]} boxes - Box positions (will be sorted).
 * @returns {GameState}
 */
export function createGameState(player, boxes) {
  // Sort boxes lexicographically by (row, col) for canonical comparison
  const sortedBoxes = [...boxes].sort((a, b) => {
    if (a.row !== b.row) return a.row - b.row;
    return a.col - b.col;
  });
  return {
    player: { ...player },
    boxes: sortedBoxes,
  };
}

/**
 * Create a canonical key for BFS deduplication.
 * @param {GameState} state
 * @returns {string}
 */
export function getCanonicalKey(state) {
  const boxKey = state.boxes.map(b => `${b.row},${b.col}`).join('|');
  return `${state.player.row},${state.player.col}|${boxKey}`;
}

/**
 * Check if a GameState is solved (all boxes on boxEnd positions).
 * @param {GameState} state
 * @param {{row: number, col: number}[]} boxEnds
 * @returns {boolean}
 */
export function isSolved(state, boxEnds) {
  for (const box of state.boxes) {
    const onGoal = boxEnds.some(
      (goal) => goal.row === box.row && goal.col === box.col
    );
    if (!onGoal) return false;
  }
  return true;
}

/**
 * Deep clone a GameState.
 * @param {GameState} state
 * @returns {GameState}
 */
export function cloneGameState(state) {
  return createGameState({ ...state.player }, state.boxes.map(b => ({ ...b })));
}
