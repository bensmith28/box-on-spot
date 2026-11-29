/**
 * playback.test.js — Unit tests for Playback module.
 */

import { describe, it, expect, vi } from 'vitest';
import { createPlayback } from '../../src/js/display/Playback.js';

describe('Playback', () => {
  const moves = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];
  const states = [
    { player: [0, 0], boxes: [[1, 1]] },
    { player: [0, 1], boxes: [[1, 1]] },
    { player: [1, 1], boxes: [[1, 1]] },
    { player: [1, 0], boxes: [[1, 1]] },
    { player: [0, 0], boxes: [[1, 1]] },
  ];

  it('should start at index 0', () => {
    const onUpdate = vi.fn();
    const playback = createPlayback({ moves, states, onUpdate });
    expect(playback.getCurrentIndex()).toBe(0);
  });

  it('should step forward correctly', () => {
    const onUpdate = vi.fn();
    const playback = createPlayback({ moves, states, onUpdate });

    playback.stepForward();
    expect(playback.getCurrentIndex()).toBe(1);
    expect(onUpdate).toHaveBeenCalledWith(1);

    playback.stepForward();
    expect(playback.getCurrentIndex()).toBe(2);
    expect(onUpdate).toHaveBeenCalledWith(2);
  });

  it('should step backward correctly', () => {
    const onUpdate = vi.fn();
    const playback = createPlayback({ moves, states, onUpdate });

    playback.stepForward();
    playback.stepForward();
    expect(playback.getCurrentIndex()).toBe(2);

    playback.stepBack();
    expect(playback.getCurrentIndex()).toBe(1);
    expect(onUpdate).toHaveBeenCalledWith(1);
  });

  it('should reset to initial state', () => {
    const onUpdate = vi.fn();
    const playback = createPlayback({ moves, states, onUpdate });

    playback.stepForward();
    playback.stepForward();
    expect(playback.getCurrentIndex()).toBe(2);

    playback.reset();
    expect(playback.getCurrentIndex()).toBe(0);
    expect(onUpdate).toHaveBeenLastCalledWith(0);
  });

  it('should stop playback on reset', () => {
    const onUpdate = vi.fn();
    const playback = createPlayback({ moves, states, onUpdate });

    // Start playing (simulate by setting isPlaying via internal state)
    // We can't directly set isPlaying, so we test via the play method
    // which sets the internal flag. Since play() uses setInterval,
    // we verify the stop behavior through getCurrentIndex and isCurrentlyPlaying.
    playback.play();
    expect(playback.isCurrentlyPlaying()).toBe(true);

    playback.reset();
    expect(playback.isCurrentlyPlaying()).toBe(false);
    expect(playback.getCurrentIndex()).toBe(0);
  });

  it('should call onComplete when playback reaches the end via play()', async () => {
    const onComplete = vi.fn();
    const onUpdate = vi.fn();
    const playback = createPlayback({
      moves: [[0, 1]],
      states: [
        { player: [0, 0], boxes: [] },
        { player: [0, 1], boxes: [] },
      ],
      onUpdate,
      onComplete,
    });

    // Use vi.useFakeTimers to control setInterval
    vi.useFakeTimers();

    playback.play();
    // Advance past the interval (500ms) to trigger the end condition
    await vi.advanceTimersByTimeAsync(1000);

    expect(onComplete).toHaveBeenCalled();

    vi.useRealTimers();
  });

  it('should allow replay after reset', () => {
    const onUpdate = vi.fn();
    const playback = createPlayback({ moves, states, onUpdate });

    // Step to the end
    for (let i = 0; i < states.length; i++) {
      playback.stepForward();
    }

    // Reset
    playback.reset();
    expect(playback.getCurrentIndex()).toBe(0);

    // Replay should work from the beginning
    playback.stepForward();
    expect(playback.getCurrentIndex()).toBe(1);
    expect(onUpdate).toHaveBeenCalledWith(1);
  });

  it('should not step forward past the last state', () => {
    const onUpdate = vi.fn();
    const playback = createPlayback({ moves, states, onUpdate });

    for (let i = 0; i < states.length; i++) {
      playback.stepForward();
    }
    const lastIndex = playback.getCurrentIndex();

    // Should not go past the end
    playback.stepForward();
    expect(playback.getCurrentIndex()).toBe(lastIndex);
  });

  it('should not step backward before the first state', () => {
    const onUpdate = vi.fn();
    const playback = createPlayback({ moves, states, onUpdate });

    playback.stepBack();
    expect(playback.getCurrentIndex()).toBe(0);
  });

  it('should clean up on destroy', () => {
    const onUpdate = vi.fn();
    const playback = createPlayback({ moves, states, onUpdate });

    playback.play();
    expect(playback.isCurrentlyPlaying()).toBe(true);

    playback.destroy();
    expect(playback.isCurrentlyPlaying()).toBe(false);
  });
});
