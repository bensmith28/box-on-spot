/**
 * TileType enum and GridCell type definitions.
 * 
 * TileType: The type of tile in the puzzle grid.
 * GridCell: A single cell with its type and whether it was explicitly placed.
 */

export const TileType = {
  EMPTY: 'empty',
  WALL: 'wall',
  BOX_START: 'box_start',
  BOX_END: 'box_end',
  PLAYER_START: 'player_start',
};

/**
 * Create a GridCell.
 * @param {TileType} type - The tile type.
 * @param {boolean} [explicit=true] - Whether this tile was explicitly placed by the user.
 * @returns {GridCell}
 */
export function createGridCell(type, explicit = true) {
  return { type, explicit: Boolean(explicit) };
}

/**
 * Create a default empty GridCell.
 * @returns {GridCell}
 */
export function createEmptyCell() {
  return createGridCell(TileType.EMPTY, false);
}

export { createEmptyCell as emptyCell };

/**
 * Check if a cell type is a wall (explicit or implied).
 * @param {GridCell} cell
 * @returns {boolean}
 */
export function isWall(cell) {
  return cell.type === TileType.WALL;
}

/**
 * Check if a cell type is a box-related tile.
 * @param {GridCell} cell
 * @returns {boolean}
 */
export function isBoxTile(cell) {
  return cell.type === TileType.BOX_START || cell.type === TileType.BOX_END;
}

/**
 * Check if a cell type is a player-related tile.
 * @param {GridCell} cell
 * @returns {boolean}
 */
export function isPlayerTile(cell) {
  return cell.type === TileType.PLAYER_START;
}

/**
 * Check if a cell is empty (floor).
 * @param {GridCell} cell
 * @returns {boolean}
 */
export function isEmpty(cell) {
  return cell.type === TileType.EMPTY;
}
