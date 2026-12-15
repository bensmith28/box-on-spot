/**
 * solver-worker.js — Web Worker entry point for BFS solver.
 * Communicates via postMessage protocol.
 */

import { createLayout } from '../js/solver/Layout.js';
import { solvePuzzle } from '../js/solver/Solver.js';

/**
 * Handle solve requests from the main thread.
 */
self.onmessage = function (event) {
  const { type, payload } = event.data;

  if (type === 'solve-request') {
    try {
      const { gridSize, grid, playerStart, boxStarts, boxEnds, maxStates = 1000000 } = payload;

      // Create a temporary layout for the solver
      const layout = createLayout({
        id: 'worker-temp',
        gridSize,
        grid,
        playerStart,
        boxStarts,
        boxEnds,
      });

      // Run the solver (now uses bidirectional BFS with IDA* fallback)
      const solution = solvePuzzle(layout);

      // Send result back
      self.postMessage({
        type: 'solve-result',
        payload: {
          layoutId: payload.layoutId,
          solved: solution.solved,
          searchedStates: solution.searchedStates,
          solution: solution.solved
            ? {
                initialState: solution.states[0],
                finalState: solution.states[solution.states.length - 1],
                moves: solution.moves,
                states: solution.states,
              }
            : null,
          moveCount: solution.moveCount,
        },
      });
    } catch (error) {
      self.postMessage({
        type: 'solve-result',
        payload: {
          layoutId: payload.layoutId,
          solved: false,
          searchedStates: 0,
          solution: null,
          error: error.message,
        },
      });
    }
  }
};

self.postMessage({ type: 'ready' });
