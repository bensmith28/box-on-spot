/**
 * Palette.js — Tile type selector with touch-friendly buttons.
 */

import { TileType } from '../solver/Tile.js';

const TILE_TYPES = [
  { type: TileType.EMPTY, label: 'Empty', icon: '⬜' },
  { type: TileType.WALL, label: 'Wall', icon: '🟫' },
  { type: TileType.BOX_START, label: 'Box Start', icon: '📦' },
  { type: TileType.BOX_END, label: 'Box End', icon: '🎯' },
  { type: TileType.PLAYER_START, label: 'Player', icon: '👤' },
];

/**
 * @param {object} options
 * @param {string} options.containerId - ID of the container element.
 * @param {(tileType: TileType) => void} options.onSelect - Called when a tile type is selected.
 * @returns {Palette}
 */
export function createPalette({ containerId, onSelect }) {
  const container = document.getElementById(containerId);
  let activeType = TileType.EMPTY;

  /**
   * Initialize the palette buttons.
   */
  function init() {
    const buttons = container.querySelectorAll('.palette-btn');
    buttons.forEach((btn) => {
      const tileType = btn.dataset.tileType;

      btn.addEventListener('click', () => {
        setActiveType(tileType);
        onSelect(tileType);
      });

      // Touch support
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        setActiveType(tileType);
        onSelect(tileType);
      }, { passive: false });
    });

    setActiveType(activeType);
  }

  /**
   * Set the active tile type.
   * @param {TileType} type
   */
  function setActiveType(type) {
    activeType = type;
    const buttons = container.querySelectorAll('.palette-btn');
    buttons.forEach((btn) => {
      const isActive = btn.dataset.tileType === type;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive.toString());
    });
  }

  /**
   * Get the currently active tile type.
   * @returns {TileType}
   */
  function getActiveType() {
    return activeType;
  }

  init();

  return {
    getActiveType,
    setActiveType,
  };
}
