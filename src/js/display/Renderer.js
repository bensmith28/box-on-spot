/**
 * Renderer.js — Grid rendering via CSS Grid DOM.
 */

import { TileType, isWall } from '../solver/Tile.js';

/**
 * @param {string} containerId - ID of the grid container element.
 * @param {{rows: number, cols: number}} gridSize
 * @returns {Renderer}
 */
export function createGridRenderer(containerId, gridSize) {
  const container = document.getElementById(containerId);
  let focusedCell = null;

  /**
   * Update tabindex on the focused cell.
   */
  function updateRovingTabindex() {
    if (focusedCell) {
      focusedCell.setAttribute('tabindex', focusedCell === document.activeElement ? '0' : '-1');
    }
  }

  /**
   * Render the grid with the given cells.
   * @param {GridCell[][]} grid
   * @param {{row: number, col: number}} [playerPos]
   * @param {{row: number, col: number}[]} [boxPositions]
   * @param {{row: number, col: number}[]} [boxEndPositions]
   */
  function render(grid, playerPos, boxPositions, boxEndPositions) {
    const { rows, cols } = grid.length > 0 ? { rows: grid.length, cols: grid[0].length } : gridSize;

    container.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    container.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    container.innerHTML = '';

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = document.createElement('div');
        cell.className = 'grid-cell';
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('tabindex', '-1');
        cell.dataset.row = r;
        cell.dataset.col = c;

        const gridCell = grid[r] && grid[r][c];
        if (gridCell) {
          cell.dataset.type = gridCell.type;
        } else {
          cell.dataset.type = TileType.EMPTY;
        }

        // DIAGNOSTIC: log first few cells' types
        if (r === 0 && c < 3) {
          console.log(`🔍 Renderer: cell[${r}][${c}] type="${cell.dataset.type}" gridCell=`, gridCell);
        }

        // Apply sprite overlays
        if (playerPos && playerPos.row === r && playerPos.col === c) {
          cell.dataset.sprite = 'player';
        }
        if (boxPositions && boxPositions.some(b => b.row === r && b.col === c)) {
          const onGoal = boxEndPositions && boxEndPositions.some(e => e.row === r && e.col === c);
          cell.dataset.sprite = onGoal ? 'box-on-goal' : 'box';
        }

        // Track focus for roving tabindex
        cell.addEventListener('focus', () => {
          if (focusedCell) {
            focusedCell.setAttribute('tabindex', '-1');
          }
          focusedCell = cell;
          cell.setAttribute('tabindex', '0');
        });

        cell.addEventListener('blur', () => {
          if (focusedCell === cell) {
            cell.setAttribute('tabindex', '-1');
            focusedCell = null;
          }
        });

        container.appendChild(cell);
      }
    }
  }

  /**
   * Update the grid size (for resize).
   * @param {{rows: number, cols: number}} newSize
   */
  function updateSize(newSize) {
    container.style.gridTemplateColumns = `repeat(${newSize.cols}, 1fr)`;
    container.style.gridTemplateRows = `repeat(${newSize.rows}, 1fr)`;
  }

  /**
   * Clear the grid container.
   */
  function clear() {
    container.innerHTML = '';
  }

  return { render, updateSize, clear };
}
