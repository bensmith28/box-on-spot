/**
 * Playback.js — Solution playback controls.
 */

/**
 * @param {object} options
 * @param {number[]} options.moves - Move directions encoded as [row, col] deltas.
 * @param {import('../solver/State.js').GameState[]} options.states - Full state sequence.
 * @param {Function} options.onUpdate - Called with current state index.
 * @param {Function} [options.onComplete] - Called when playback finishes.
 * @returns {Playback}
 */
export function createPlayback({ moves, states, onUpdate, onComplete }) {
  let currentIndex = 0;
  let timerId = null;
  let isPlaying = false;
  const INTERVAL = 500; // 0.5 seconds per step

  /**
   * Start playback.
   */
  function play() {
    if (isPlaying) return;
    isPlaying = true;

    timerId = setInterval(() => {
      currentIndex++;
      if (currentIndex >= states.length) {
        stop();
        if (onComplete) onComplete();
        return;
      }
      onUpdate(currentIndex);
    }, INTERVAL);
  }

  /**
   * Pause playback.
   */
  function pause() {
    stop();
    isPlaying = false;
  }

  /**
   * Stop playback and reset to initial state.
   */
  function stop() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    isPlaying = false;
  }

  /**
   * Step forward one move.
   */
  function stepForward() {
    stop();
    if (currentIndex < states.length - 1) {
      currentIndex++;
      onUpdate(currentIndex);
    }
  }

  /**
   * Step backward one move.
   */
  function stepBack() {
    stop();
    if (currentIndex > 0) {
      currentIndex--;
      onUpdate(currentIndex);
    }
  }

  /**
   * Reset to initial state.
   */
  function reset() {
    stop();
    currentIndex = 0;
    onUpdate(0);
  }

  /**
   * Get current state index.
   * @returns {number}
   */
  function getCurrentIndex() {
    return currentIndex;
  }

  /**
   * Check if currently playing.
   * @returns {boolean}
   */
  function isCurrentlyPlaying() {
    return isPlaying;
  }

  /**
   * Clean up resources.
   */
  function destroy() {
    stop();
  }

  return {
    play,
    pause,
    stop,
    stepForward,
    stepBack,
    reset,
    getCurrentIndex,
    isCurrentlyPlaying,
    destroy,
  };
}
