/**
 * Solution model — the computed solution to a puzzle.
 */

/**
 * Create a Solution.
 * @param {object} params
 * @param {string} params.layoutId
 * @param {import('./Move.js').Move[]} params.moves
 * @param {number} params.moveCount
 * @param {import('./State.js').GameState[]} params.states
 * @param {boolean} params.solved
 * @param {number} params.searchedStates
 * @returns {Solution}
 */
export function createSolution({
  layoutId,
  moves = [],
  moveCount = 0,
  states = [],
  solved = false,
  searchedStates = 0,
}) {
  return {
    layoutId,
    moves,
    moveCount,
    states,
    solved,
    searchedStates,
  };
}

/**
 * Create an unsolvable Solution result.
 * @param {string} layoutId
 * @param {number} searchedStates
 * @returns {Solution}
 */
export function createUnsolvableSolution(layoutId, searchedStates) {
  return createSolution({
    layoutId,
    moves: [],
    moveCount: 0,
    states: [],
    solved: false,
    searchedStates,
  });
}
