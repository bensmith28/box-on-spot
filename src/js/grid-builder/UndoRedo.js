/**
 * UndoRedo stack for grid builder — stores ≥50 levels of LayoutSnapshots.
 */

import { createSnapshot } from '../solver/Layout.js';

const MAX_HISTORY = 50;

/**
 * @returns {UndoRedo}
 */
export function createUndoRedo() {
  const instance = {
    _undoStack: [],
    _redoStack: [],
    _maxLevels: MAX_HISTORY,
  };

  /**
   * Push a snapshot onto the undo stack.
   * @param {Layout} layout
   */
  instance.pushSnapshot = function (layout) {
    const snapshot = createSnapshot({
      gridSize: layout.gridSize,
      grid: layout.grid,
      playerStart: layout.playerStart,
      boxStarts: layout.boxStarts,
      boxEnds: layout.boxEnds,
    });
    instance._undoStack.push(snapshot);

    // Truncate undo stack if it exceeds max levels
    if (instance._undoStack.length > instance._maxLevels) {
      instance._undoStack.shift();
    }

    // Clear redo stack on new action
    instance._redoStack = [];
  };

  /**
   * Undo the last action.
   * @returns {LayoutSnapshot|null}
   */
  instance.undo = function () {
    if (instance._undoStack.length === 0) return null;

    const snapshot = instance._undoStack.pop();
    instance._redoStack.push(snapshot);
    return snapshot;
  };

  /**
   * Redo the last undone action.
   * @returns {LayoutSnapshot|null}
   */
  instance.redo = function () {
    if (instance._redoStack.length === 0) return null;

    const snapshot = instance._redoStack.pop();
    instance._undoStack.push(snapshot);
    return snapshot;
  };

  /**
   * Check if undo is available.
   * @returns {boolean}
   */
  instance.canUndo = function () {
    return instance._undoStack.length > 0;
  };

  /**
   * Check if redo is available.
   * @returns {boolean}
   */
  instance.canRedo = function () {
    return instance._redoStack.length > 0;
  };

  /**
   * Clear the undo/redo stacks.
   */
  instance.clear = function () {
    instance._undoStack = [];
    instance._redoStack = [];
  };

  /**
   * Get the current undo depth.
   * @returns {number}
   */
  instance.getUndoDepth = function () {
    return instance._undoStack.length;
  };

  /**
   * Get the current redo depth.
   * @returns {number}
   */
  instance.getRedoDepth = function () {
    return instance._redoStack.length;
  };

  return instance;
}
