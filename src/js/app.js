/**
 * app.js — Application bootstrap, grid builder UI wiring, and solver integration.
 */

import { TileType } from './solver/Tile.js';
import { createGridBuilder } from './grid-builder/Grid.js';
import { createPalette } from './grid-builder/Palette.js';
import { validateLayout, allRulesPass } from './grid-builder/Validation.js';
import { createGridRenderer } from './display/Renderer.js';
import { createPlayback } from './display/Playback.js';
import { createLayoutStore } from './storage/LayoutStore.js';


// State
let gridBuilder;
let palette;
let builderRenderer;
let solutionRenderer;
let playback = null;
let solverWorker = null;
let currentSolution = null;
let currentView = 'builder';

// DOM elements
const btnBuilder = document.getElementById('btn-builder');
const btnSolution = document.getElementById('btn-solution');
const viewBuilder = document.getElementById('view-builder');
const viewSolution = document.getElementById('view-solution');
const btnSubmit = document.getElementById('btn-submit');
const btnReset = document.getElementById('btn-reset');
const btnSave = document.getElementById('btn-save');
const btnResize = document.getElementById('btn-resize');
const gridRowsInput = document.getElementById('grid-rows');
const gridColsInput = document.getElementById('grid-cols');
const layoutNameInput = document.getElementById('layout-name');
const validationStatus = document.getElementById('validation-status');
const modalReset = document.getElementById('modal-reset');
const btnConfirmReset = document.getElementById('btn-confirm-reset');
const btnCancelReset = document.getElementById('btn-cancel-reset');
const savedLayoutsList = document.getElementById('saved-layouts-list');
const solutionStatus = document.getElementById('solution-status');
const solutionStats = document.getElementById('solution-stats');
const btnPlay = document.getElementById('btn-play');
const btnPause = document.getElementById('btn-pause');
const btnStepForward = document.getElementById('btn-step-forward');
const btnStepBack = document.getElementById('btn-step-back');
const btnResetSolution = document.getElementById('btn-reset-solution');

const layoutStore = createLayoutStore();

/**
 * Initialize the application.
 */
function init() {
  // Create grid builder (15x15 default)
  gridBuilder = createGridBuilder({ rows: 15, cols: 15 });

  // Create palette
  palette = createPalette({
    containerId: 'palette-buttons',
    onSelect: handlePaletteSelect,
  });

  // Create renderers
  builderRenderer = createGridRenderer('grid-container', { rows: 15, cols: 15 });
  solutionRenderer = createGridRenderer('solution-grid-container', { rows: 15, cols: 15 });

  // Wire up events
  wireEvents();

  // Initial render
  renderBuilderGrid();
  updateValidationPanel();
  loadSavedLayoutsList();
}

/**
 * Wire up event listeners.
 */
function wireEvents() {
  // View navigation
  btnBuilder.addEventListener('click', () => switchView('builder'));
  btnSolution.addEventListener('click', () => switchView('solution'));

  // Grid resize
  btnResize.addEventListener('click', handleResize);

  // Submit
  btnSubmit.addEventListener('click', handleSubmit);

  // Reset
  btnReset.addEventListener('click', () => showModal('reset'));
  btnConfirmReset.addEventListener('click', handleConfirmReset);
  btnCancelReset.addEventListener('click', hideModal);

  // Save
  btnSave.addEventListener('click', handleSaveLayout);

  // Playback controls
  btnPlay.addEventListener('click', () => playback?.play());
  btnPause.addEventListener('click', () => playback?.pause());
  btnStepForward.addEventListener('click', () => playback?.stepForward());
  btnStepBack.addEventListener('click', () => playback?.stepBack());
  btnResetSolution.addEventListener('click', () => {
    playback?.reset();
    enablePlaybackControls();
  });

  // Keyboard support for grid
  document.getElementById('grid-container').addEventListener('keydown', handleGridKeydown);

  // Modal close on backdrop click
  modalReset.addEventListener('click', (e) => {
    if (e.target === modalReset) hideModal();
  });
}

/**
 * Handle palette tile type selection.
 * @param {TileType} tileType
 */
function handlePaletteSelect(tileType) {
  gridBuilder.selectedTile = tileType;
}

/**
 * Render the builder grid.
 */
function renderBuilderGrid() {
  const { layout } = gridBuilder;
  builderRenderer.render(layout.grid, layout.playerStart, layout.boxStarts, layout.boxEnds);
}

/**
 * Update the validation panel.
 */
function updateValidationPanel() {
  const results = validateLayout(gridBuilder.layout);
  const ruleElements = document.querySelectorAll('.rule');

  let allPass = true;

  results.forEach((result) => {
    const el = document.querySelector(`.rule[data-rule="${result.rule}"]`);
    if (!el) return;

    el.classList.toggle('pass', result.pass);
    el.classList.toggle('fail', !result.pass);

    const icon = el.querySelector('.rule-icon');
    if (icon) {
      icon.textContent = result.pass ? '✅' : '❌';
    }

    if (!result.pass) allPass = false;
  });

  // Update summary
  if (allPass) {
    validationStatus.textContent = '✅ All rules pass';
    validationStatus.style.color = 'var(--color-success)';
  } else {
    validationStatus.textContent = '❌ Fix validation errors';
    validationStatus.style.color = 'var(--color-error)';
  }

  // Enable/disable submit
  btnSubmit.disabled = !allPass;
}

/**
 * Handle grid resize.
 */
function handleResize() {
  const newRows = parseInt(gridRowsInput.value, 10);
  const newCols = parseInt(gridColsInput.value, 10);

  if (isNaN(newRows) || isNaN(newCols)) return;

  gridBuilder.resize(newRows, newCols);
  builderRenderer.updateSize(gridBuilder.layout.gridSize);
  renderBuilderGrid();
  updateValidationPanel();
}

/**
 * Handle grid cell click/touch.
 */
function handleGridInteraction(e) {
  const cell = e.target.closest('.grid-cell');
  if (!cell) return;

  const row = parseInt(cell.dataset.row, 10);
  const col = parseInt(cell.dataset.col, 10);

  if (isNaN(row) || isNaN(col)) return;

  gridBuilder.placeTile(row, col);
  renderBuilderGrid();
  updateValidationPanel();
}

/**
 * Handle keyboard navigation on the grid.
 * @param {KeyboardEvent} e
 */
function handleGridKeydown(e) {
  if (e.key === 'Enter' || e.key === ' ') {
    const cell = e.target.closest('.grid-cell');
    if (cell) {
      e.preventDefault();
      handleGridInteraction(e);
    }
  }
}

/**
 * Handle submit — send layout to solver worker.
 */
function handleSubmit() {
  if (!gridBuilder.layout.playerStart || gridBuilder.layout.boxStarts.length === 0) return;

  const layout = gridBuilder.getLayout();

  // Initialize worker if needed
  if (!solverWorker) {
    const workerUrl = new URL('../worker/solver-worker.js', import.meta.url);
    solverWorker = new Worker(workerUrl, { type: 'module' });
    solverWorker.onmessage = handleSolveResult;
    solverWorker.onerror = handleSolveError;
  }

  // Clear stale solution display from any previous solve
  solutionRenderer.clear();
  solutionStatus.textContent = 'Solving...';
  solutionStats.textContent = '';

  if (playback) {
    playback.destroy();
    playback = null;
  }
  btnPlay.disabled = true;
  btnPause.disabled = true;
  btnStepForward.disabled = true;
  btnStepBack.disabled = true;
  btnResetSolution.disabled = true;

  switchView('solution');
  disablePlaybackControls();

  solverWorker.postMessage({
    type: 'solve-request',
    payload: {
      gridSize: layout.gridSize,
      grid: layout.grid,
      playerStart: layout.playerStart,
      boxStarts: layout.boxStarts,
      boxEnds: layout.boxEnds,
      maxStates: 1000000,
    },
  });
}

/**
 * Handle solve result from worker.
 * @param {MessageEvent} event
 */
function handleSolveResult(event) {
  const { type, payload } = event.data;
  if (type !== 'solve-result') return;

  if (payload.solved) {
    currentSolution = payload;
    solutionStatus.textContent = `✅ Solved in ${payload.moveCount} moves`;
    solutionStats.textContent = `Explored ${payload.searchedStates} states`;

    // Render solution grid
    renderSolution(payload);

    // Enable playback controls
    enablePlaybackControls();
  } else {
    solutionStatus.textContent = '❌ No solution found';
    solutionStats.textContent = `Explored ${payload.searchedStates} states (state limit reached)`;
    solutionRenderer.clear();
    disablePlaybackControls();
  }
}

/**
 * Handle solve error.
 * @param {ErrorEvent} error
 */
function handleSolveError(error) {
  solutionStatus.textContent = '❌ Solver error';
  solutionStats.textContent = error.message;
  solutionRenderer.clear();
  disablePlaybackControls();
}

/**
 * Render the solution display.
 * @param {object} payload
 */
function renderSolution(payload) {
  const { initialState, finalState, states } = payload.solution;

  // Render initial state
  solutionRenderer.render(
    gridBuilder.layout.grid,
    initialState.player,
    initialState.boxes,
    gridBuilder.layout.boxEnds
  );

  // Create playback
  if (playback) playback.destroy();

  playback = createPlayback({
    moves: payload.solution.moves,
    states: payload.solution.states,
    onUpdate: (index) => {
      const state = payload.solution.states[index];
      solutionRenderer.render(
        gridBuilder.layout.grid,
        state.player,
        state.boxes,
        gridBuilder.layout.boxEnds
      );
    },
    onComplete: () => {
      btnPlay.disabled = true;
    },
  });

  // Update button states
  btnPlay.disabled = false;
  btnPause.disabled = true;
  btnStepForward.disabled = false;
  btnStepBack.disabled = false;
  btnResetSolution.disabled = false;
}

/**
 * Enable playback controls.
 */
function enablePlaybackControls() {
  btnPlay.disabled = false;
  btnPause.disabled = true;
  btnStepForward.disabled = false;
  btnStepBack.disabled = false;
  btnResetSolution.disabled = false;
}

/**
 * Disable playback controls.
 */
function disablePlaybackControls() {
  btnPlay.disabled = true;
  btnPause.disabled = true;
  btnStepForward.disabled = true;
  btnStepBack.disabled = true;
  btnResetSolution.disabled = true;
}

/**
 * Switch between builder and solution views.
 * @param {'builder'|'solution'} view
 */
function switchView(view) {
  currentView = view;

  viewBuilder.classList.toggle('active', view === 'builder');
  viewSolution.classList.toggle('active', view === 'solution');

  btnBuilder.classList.toggle('active', view === 'builder');
  btnSolution.classList.toggle('active', view === 'solution');

  btnSolution.disabled = view === 'builder';
}

/**
 * Handle save layout.
 */
function handleSaveLayout() {
  const name = layoutNameInput.value.trim();
  if (!name) {
    layoutNameInput.focus();
    return;
  }

  const layout = gridBuilder.getLayout();
  const success = layoutStore.save({ ...layout, name });

  if (success) {
    layoutNameInput.value = '';
    loadSavedLayoutsList();
  }
}

/**
 * Load the saved layouts list.
 */
function loadSavedLayoutsList() {
  const layouts = layoutStore.getAll();
  savedLayoutsList.innerHTML = '';

  if (layouts.length === 0) {
    savedLayoutsList.innerHTML = '<li class="empty-message">No saved layouts yet.</li>';
    return;
  }

  layouts.reverse().forEach((saved) => {
    const li = document.createElement('li');
    li.className = 'saved-layout-item';

    const date = new Date(saved.updatedAt).toLocaleDateString();

    li.innerHTML = `
      <div class="saved-layout-info">
        <div class="saved-layout-name">${escapeHtml(saved.name || 'Untitled')}</div>
        <div class="saved-layout-date">${date}</div>
      </div>
      <button class="btn-load" data-id="${saved.id}" aria-label="Load layout ${escapeHtml(saved.name)}">Load</button>
      <button class="btn-delete" data-id="${saved.id}" aria-label="Delete layout ${escapeHtml(saved.name)}">✕</button>
    `;

    savedLayoutsList.appendChild(li);
  });

  // Wire up load/delete buttons
  savedLayoutsList.querySelectorAll('.btn-load').forEach((btn) => {
    btn.addEventListener('click', () => loadLayout(btn.dataset.id));
  });

  savedLayoutsList.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', () => deleteLayout(btn.dataset.id));
  });
}

/**
 * Load a saved layout.
 * @param {string} id
 */
function loadLayout(id) {
  const saved = layoutStore.load(id);
  if (!saved) return;

  gridBuilder.loadLayout(saved);
  builderRenderer.updateSize(gridBuilder.layout.gridSize);
  renderBuilderGrid();
  updateValidationPanel();
  switchView('builder');
}

/**
 * Delete a saved layout.
 * @param {string} id
 */
function deleteLayout(id) {
  layoutStore.remove(id);
  loadSavedLayoutsList();
}

/**
 * Handle confirm reset.
 */
function handleConfirmReset() {
  gridBuilder.reset();
  builderRenderer.updateSize(gridBuilder.layout.gridSize);
  renderBuilderGrid();
  updateValidationPanel();
  hideModal();
}

/**
 * Show a modal.
 * @param {string} modalId
 */
function showModal(modalId) {
  if (modalId === 'reset') {
    modalReset.classList.add('active');
    modalReset.setAttribute('aria-hidden', 'false');
  }
}

/**
 * Hide a modal.
 */
function hideModal() {
  modalReset.classList.remove('active');
  modalReset.setAttribute('aria-hidden', 'true');
}

/**
 * Escape HTML to prevent XSS.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Wire grid interaction
document.getElementById('grid-container').addEventListener('pointerup', handleGridInteraction);

// Initialize
init();
