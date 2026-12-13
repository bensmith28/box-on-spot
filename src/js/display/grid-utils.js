/**
 * grid-utils.js — Grid utility functions for cached solution rendering.
 */

/**
 * Build a 2D grid from a flat tiles array.
 * Tiles use 1-indexed row/col; grid uses 0-indexed.
 * @param {Array<{row: number, col: number, type: string}>} tiles
 * @param {{rows: number, cols: number}} dimensions
 * @returns {Array<Array<{type: string}>>}
 */
export function buildGridFromTiles(tiles, dimensions) {
  console.group('🔍 buildGridFromTiles()');
  console.log('  input tiles:', tiles);
  console.log('  input tiles.length:', tiles?.length);
  console.log('  input tiles[0]:', tiles?.[0]);
  console.log('  input tiles[1]:', tiles?.[1]);
  console.log('  input tiles[2]:', tiles?.[2]);
  console.log('  dimensions:', dimensions);

  const { rows, cols } = dimensions;
  // Fill grid with empty cells
  const grid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ type: 'empty' }))
  );
  console.log('  initial grid[0][0]:', grid[0]?.[0]);

  // Place tiles from the flat array (1-indexed → 0-indexed)
  if (Array.isArray(tiles)) {
    for (const tile of tiles) {
      if (tile && tile.row != null && tile.col != null) {
        const r = tile.row - 1;
        const c = tile.col - 1;
        if (r >= 0 && r < rows && c >= 0 && c < cols) {
          console.log(`  placing tile: ${tile.type} at (${r},${c})`);
          grid[r][c] = { type: tile.type };
        } else {
          console.log(`  tile ${tile.type} at (${r},${c}) OUT OF BOUNDS`);
        }
      } else {
        console.log(`  skipping tile (missing row/col):`, tile);
      }
    }
  }

  const wallInGrid = grid.flat().filter(c => c && c.type === 'wall');
  const boxStartInGrid = grid.flat().filter(c => c && c.type === 'box_start');
  const boxEndInGrid = grid.flat().filter(c => c && c.type === 'box_end');
  console.log(`  result: ${wallInGrid.length} walls, ${boxStartInGrid.length} box_starts, ${boxEndInGrid.length} box_ends`);
  console.groupEnd();

  return grid;
}
