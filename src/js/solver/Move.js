/**
 * Move model — a single player move in the solution.
 */

/**
 * Create a Move.
 * @param {'up'|'down'|'left'|'right'} direction
 * @param {{row: number, col: number}} from
 * @param {{row: number, col: number}} to
 * @param {{row: number, col: number}|null} [pushedBox=null]
 * @param {{row: number, col: number}|null} [boxTo=null]
 * @returns {Move}
 */
export function createMove(direction, from, to, pushedBox = null, boxTo = null) {
  return {
    direction,
    from: { ...from },
    to: { ...to },
    pushedBox: pushedBox ? { ...pushedBox } : null,
    boxTo: boxTo ? { ...boxTo } : null,
  };
}

/**
 * Create a null move (no box pushed).
 * @param {'up'|'down'|'left'|'right'} direction
 * @param {{row: number, col: number}} from
 * @param {{row: number, col: number}} to
 * @returns {Move}
 */
export function createNullMove(direction, from, to) {
  return createMove(direction, from, to, null, null);
}
