/**
 * app.js — Application bootstrap, grid builder UI wiring, and solver integration.
 */

import { TileType } from './solver/Tile.js';
import { createGridBuilder } from './grid-builder/Grid.js';
import { createPalette } from './grid-builder/Palette.js';
import { validateLayout, allRulesPass } from './grid-builder/Validation.js';
import { createGridRenderer } from './display/Renderer.js';
import { createPlayback } from './display/Playback.js';
import { buildGridFromTiles } from './display/grid-utils.js';
import { createLayoutStore } from './storage/LayoutStore.js';
import { createSolutionCache } from './cache/solution-cache.js';
import { createCacheList } from './cache/CacheList.js';
import { showQuotaNotification } from './cache/QuotaNotification.js';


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

// Create solution cache
const solutionCache = createSolutionCache();

// Create cache list UI
const cacheList = createCacheList({
  containerId: 'cache-list-container',
  onClearEntry: handleClearCacheEntry,
  onClearAll: handleClearAllCache,
  onSelectEntry: handleLoadCachedSolution,
});

// Update cache list display
cacheList.setCache(solutionCache);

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
async function handleSubmit() {
  if (!gridBuilder.layout.playerStart || gridBuilder.layout.boxStarts.length === 0) return;

  const layout = gridBuilder.getLayout();

  // Initialize worker if needed
  if (!solverWorker) {
    // Use Vite's ?worker import to ensure the worker is properly emitted as a separate asset in production builds.
    // Without this, the relative URL '../worker/solver-worker.js' resolves to a non-existent path in the production output
    // (where the worker file is bundled inline or dropped), causing the Worker constructor to throw.
    try {
      const workerModule = await import('../worker/solver-worker.js?worker');
      solverWorker = new workerModule.default();
      solverWorker.onmessage = handleSolveResult;
      solverWorker.onerror = handleSolveError;
    } catch (e) {
      console.error('❌ Failed to create solver worker:', e);
      solutionStatus.textContent = '❌ Worker error: ' + e.message;
      solutionStats.textContent = '';
      solutionRenderer.clear();
      disablePlaybackControls();
      return;
    }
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
      layoutId: layout.id,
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

    // Cache the solution
    cacheSolution(payload);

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
  console.error('❌ Worker error event:', {
    filename: error.filename,
    message: error.message,
    lineno: error.lineno,
    colno: error.colno,
    stack: error.stack,
  });
  solutionStatus.textContent = '❌ Solver error';
  solutionStats.textContent = `${error.message} (${error.filename || 'unknown'}:${error.lineno})`;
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
  // Guard against re-entry: if already in the target view, skip
  if (currentView === view) return;

  currentView = view;
  if (view === 'solution') {
    // Check for a cached solution for the current layout
    const currentLayout = gridBuilder?.layout;
    if (currentLayout?.id) {
      console.log('🔍 switchView(solution) — checking cache for layoutId:', currentLayout.id);
      const cached = solutionCache.get(currentLayout.id);
      if (cached) {
        console.log('🔍 switchView(solution) — cache HIT for', currentLayout.id);
        displayCachedSolution(cached);
      } else {
        console.log('🔍 switchView(solution) — cache MISS for', currentLayout.id);
      }
    }
  }

  viewBuilder.classList.toggle('active', view === 'builder');
  viewSolution.classList.toggle('active', view === 'solution');

  btnBuilder.classList.toggle('active', view === 'builder');
  btnSolution.classList.toggle('active', view === 'solution');

  if (view === 'builder') {
    const currentLayout = gridBuilder?.layout;
    const hasCached = currentLayout?.id ? solutionCache.has(currentLayout.id) : false;
    btnSolution.disabled = !hasCached;
  } else {
    btnSolution.disabled = false;
  }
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

  // Check for cached solution and auto-display if available
  const cached = restoreCachedSolution(saved);
  if (cached) {
    displayCachedSolution(cached);
  }
}

/**
 * Delete a saved layout.
 * @param {string} id
 */
function deleteLayout(id) {
  layoutStore.remove(id);

  // Remove cached solution for this layout
  solutionCache.remove(id);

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

/**
 * Cache a newly solved solution.
 * @param {object} payload - The solver result payload
 */
function cacheSolution(payload) {
  if (!payload.solved || !payload.layoutId) return;

  const layout = gridBuilder.getLayout();

  const cachedSolution = {
    layoutId: payload.layoutId,
    solution: payload.solution.moves || payload.moves || [],
    layoutSnapshot: {
      dimensions: { rows: layout.gridSize.rows, cols: layout.gridSize.cols },
      tiles: layout.grid.flatMap((row) =>
        row.map((cell) => ({
          row: 0, // Will be set by iteration below
          col: 0,
          type: cell.type,
        }))
      ),
      playerStart: layout.playerStart,
      boxStarts: layout.boxStarts,
      boxEnds: layout.boxEnds,
      name: layout.name || 'Untitled',
    },
    timestamp: new Date().toISOString(),
    accessTime: new Date().toISOString(),
    isSaved: false, // Will be updated by solution-cache.js
    version: 1,
  };

  // Fix tile row/col indices
  let tileIndex = 0;
  for (let r = 0; r < layout.grid.length; r++) {
    for (let c = 0; c < layout.grid[r].length; c++) {
      if (cachedSolution.layoutSnapshot.tiles[tileIndex]) {
        cachedSolution.layoutSnapshot.tiles[tileIndex].row = r + 1;
        cachedSolution.layoutSnapshot.tiles[tileIndex].col = c + 1;
      }
      tileIndex++;
    }
  }

  // DIAGNOSTIC: log cached tiles before storing
  console.group('🔍 cacheSolution() — tiles before set');
  console.log('  dimensions:', cachedSolution.layoutSnapshot.dimensions);
  console.log('  tiles.length:', cachedSolution.layoutSnapshot.tiles.length);
  console.log('  tiles[0]:', cachedSolution.layoutSnapshot.tiles[0]);
  console.log('  tiles[1]:', cachedSolution.layoutSnapshot.tiles[1]);
  console.log('  tiles[2]:', cachedSolution.layoutSnapshot.tiles[2]);
  const wallTiles = cachedSolution.layoutSnapshot.tiles.filter(t => t && t.type === 'wall');
  console.log('  wall tiles count:', wallTiles.length);
  console.log('  wall tiles:', wallTiles);
  const boxStartTiles = cachedSolution.layoutSnapshot.tiles.filter(t => t && t.type === 'box_start');
  console.log('  box_start tiles count:', boxStartTiles.length);
  const boxEndTiles = cachedSolution.layoutSnapshot.tiles.filter(t => t && t.type === 'box_end');
  console.log('  box_end tiles count:', boxEndTiles.length);
  console.groupEnd();

  const success = solutionCache.set(cachedSolution);
  if (success) {
    console.debug(`Cached solution for layout: ${payload.layoutId}`);
  } else {
    console.warn('Failed to cache solution (may be quota exceeded)');
  }
}

/**
 * Check for and restore a cached solution when loading a layout.
 * @param {object} saved - The saved layout data
 */
function restoreCachedSolution(saved) {
  if (!saved || !saved.id) return false;

  const cached = solutionCache.get(saved.id);
  if (!cached) return false;

  // We'll signal to the caller that a cached solution exists
  // by returning the cached data
  return cached;
}

/**
 * Display a cached solution in the playback view.
 * @param {CachedSolution} cached - The cached solution data
 */
function displayCachedSolution(cached) {
  if (!cached || !cached.solution || !cached.layoutSnapshot) return;

  // Switch to solution view
  switchView('solution');

  // Update status to show cached solution
  solutionStatus.textContent = `✅ Cached solution (${cached.solution.length} moves)`;
  solutionStats.textContent = 'Loaded from cache';

  // Render solution grid
  console.group('🔍 displayCachedSolution() — before buildGridFromTiles');
  console.log('  cached.layoutSnapshot.tiles.length:', cached.layoutSnapshot.tiles?.length);
  console.log('  cached.layoutSnapshot.tiles[0]:', cached.layoutSnapshot.tiles?.[0]);
  console.log('  cached.layoutSnapshot.tiles[1]:', cached.layoutSnapshot.tiles?.[1]);
  console.log('  cached.layoutSnapshot.tiles[2]:', cached.layoutSnapshot.tiles?.[2]);
  console.log('  cached.layoutSnapshot.dimensions:', cached.layoutSnapshot.dimensions);
  console.groupEnd();

  const grid = buildGridFromTiles(
    cached.layoutSnapshot.tiles,
    cached.layoutSnapshot.dimensions
  );

  console.group('🔍 displayCachedSolution() — after buildGridFromTiles');
  console.log('  grid.length (rows):', grid.length);
  console.log('  grid[0].length (cols):', grid[0]?.length);
  console.log('  grid[0][0]:', grid[0]?.[0]);
  console.log('  grid[0][1]:', grid[0]?.[1]);
  console.log('  grid[0][2]:', grid[0]?.[2]);
  const wallInGrid = grid.flat().filter(c => c && c.type === 'wall');
  console.log('  wall cells in grid:', wallInGrid.length);
  const boxStartInGrid = grid.flat().filter(c => c && c.type === 'box_start');
  console.log('  box_start cells in grid:', boxStartInGrid.length);
  const boxEndInGrid = grid.flat().filter(c => c && c.type === 'box_end');
  console.log('  box_end cells in grid:', boxEndInGrid.length);
  console.groupEnd();

  solutionRenderer.render(
    grid,
    cached.layoutSnapshot.playerStart,
    cached.layoutSnapshot.boxStarts,
    cached.layoutSnapshot.boxEnds
  );

  // Create playback from cached moves
  if (playback) playback.destroy();

  // Reconstruct states from cached solution for playback
  // The cached solution contains moves; we need to generate states
  const moves = cached.solution;
  const states = reconstructStates(moves, cached.layoutSnapshot);

  playback = createPlayback({
    moves: moves.map((m) => [m.from.row - m.to.row, m.from.col - m.to.col]),
    states: states,
    onUpdate: (index) => {
      const state = states[index];
      if (state) {
        solutionRenderer.render(
          grid,
          state.player,
          state.boxes,
          cached.layoutSnapshot.boxEnds
        );
      }
    },
    onComplete: () => {
      btnPlay.disabled = true;
    },
  });

  // Enable playback controls
  btnPlay.disabled = false;
  btnPause.disabled = true;
  btnStepForward.disabled = false;
  btnStepBack.disabled = false;
  btnResetSolution.disabled = false;
}

/**
 * Reconstruct game states from cached moves for playback.
 * @param {Move[]} moves
 * @param {LayoutSnapshot} snapshot
 * @returns {Array<{player: {row, col}, boxes: Array<{row, col}>}>}
 */
function reconstructStates(moves, snapshot) {
  // Start from initial state
  const initialState = {
    player: { ...snapshot.playerStart },
    boxes: snapshot.boxStarts.map((b) => ({ ...b })),
  };

  const states = [initialState];

  for (const move of moves) {
    const lastState = states[states.length - 1];
    const newState = {
      player: { ...lastState.player },
      boxes: lastState.boxes.map((b) => ({ ...b })),
    };

    // Move player
    newState.player.row += move.direction === 'up' ? -1 : move.direction === 'down' ? 1 : 0;
    newState.player.col += move.direction === 'left' ? -1 : move.direction === 'right' ? 1 : 0;

    // Check if box was pushed
    if (move.pushedBox) {
      const boxIdx = newState.boxes.findIndex(
        (b) => b.row === move.pushedBox.row && b.col === move.pushedBox.col
      );
      if (boxIdx >= 0) {
        newState.boxes[boxIdx].row +=
          move.direction === 'up' ? -1 : move.direction === 'down' ? 1 : 0;
        newState.boxes[boxIdx].col +=
          move.direction === 'left' ? -1 : move.direction === 'right' ? 1 : 0;
      }
    }

    states.push(newState);
  }

  return states;
}

/**
 * Handle clearing an individual cache entry.
 * @param {string} layoutId
 */
function handleClearCacheEntry(layoutId) {
  solutionCache.remove(layoutId);
  cacheList.removeEntry(layoutId);
  console.debug(`Removed cache entry for layout: ${layoutId}`);
}

/**
 * Handle clearing all cache entries.
 */
function handleClearAllCache() {
  solutionCache.clear();
  cacheList.clearDisplay();
  console.debug('Cleared all cache entries');
}

/**
 * Handle loading a cached solution.
 * @param {string} layoutId
 */
function handleLoadCachedSolution(layoutId) {
  const cached = solutionCache.get(layoutId);
  if (cached) {
    displayCachedSolution(cached);
  }
}

// Initialize
init();
