# Quickstart Validation Guide: Bidirectional BFS + IDA* Solver

## Prerequisites

- Node.js 18+ (for Vite dev server)
- A modern browser (Chrome, Firefox, Safari, or Edge)
- The project cloned and dependencies installed (`npm install`)

## Setup

```bash
cd /Users/ben/code/box-on-spot
npm install  # if not already done
```

## Validation Scenarios

### Scenario 1: Simple Puzzle — No Regression

**Goal**: Verify the new solver produces the same optimal solution as the old BFS solver.

**Steps**:
1. Start the dev server: `npm run dev`
2. Open the app in a browser and load a simple puzzle (e.g., the default demo puzzle).
3. Tap "Solve".
4. Verify:
   - The solver completes in under 1 second.
   - The solution is valid (all boxes reach their goals).
   - The move count matches the expected optimal count.

**Expected outcome**: Correct solution with same move count as before.

### Scenario 2: Complex Puzzle — Previously Hit State Limit

**Goal**: Verify the solver can now solve puzzles that previously exceeded the 1,000,000-state limit.

**Steps**:
1. Create or load a puzzle known to exceed the previous 1M state limit.
2. Tap "Solve".
3. Verify:
   - The solver returns a valid solution (not "unsolvable").
   - `searchedStates` in the result is ≤ 500,000 (bidirectional BFS handled it).
   - The solution is optimal (same move count as BFS would produce).

**Expected outcome**: Valid optimal solution returned within 10 seconds.

### Scenario 3: Memory-Bound Puzzle — IDA* Fallback

**Goal**: Verify the IDA* fallback works when bidirectional BFS exceeds the 500,000-state budget.

**Steps**:
1. Create or load a puzzle with a very large state space (many boxes, wide-open grid).
2. Tap "Solve".
3. Verify:
   - The solver returns a valid solution.
   - The `searchedStates` count exceeds 500,000 (indicating IDA* fallback was triggered).
   - The solution is optimal (same move count as BFS would produce).

**Expected outcome**: Valid optimal solution via IDA* fallback within 10 seconds.

### Scenario 4: Unsolvable Puzzle — Correct Detection

**Goal**: Verify unsolvable puzzles are detected promptly without exhausting the old 1M limit.

**Steps**:
1. Create a puzzle with a box permanently stuck in a corner (not on a goal).
2. Tap "Solve".
3. Verify:
   - The solver returns `solved: false`.
   - The solver completes quickly (does not exhaust 1M states).
   - `searchedStates` is significantly less than 1,000,000.

**Expected outcome**: Prompt "unsolvable" detection with bounded state exploration.

### Scenario 5: Mobile Browser — Memory Budget

**Goal**: Verify the solver operates within mobile memory constraints.

**Steps**:
1. Open the app in a mobile browser (or Chrome DevTools device emulation: iPhone 12 or similar).
2. Load a complex puzzle (4+ boxes on 10×10+ grid).
3. Tap "Solve".
4. Verify:
   - The solver completes without memory errors or crashes.
   - The solution is valid and optimal.

**Expected outcome**: Valid solution within mobile memory budget.

## Debugging Tips

### Check which algorithm was used

Open browser DevTools Console and look for the solve result payload:

```javascript
// In the worker's postMessage handler or the main thread's message handler:
console.log('Algorithm:', bidirectionalBFS ? 'bidirectional BFS' : 'IDA*');
console.log('States searched:', searchedStates);
console.log('Solution length:', moveCount);
```

### Verify bidirectional meeting point

In `BidirectionalBFS.js`, add logging when a meeting point is found:

```javascript
console.log('Meeting point:', {
  forwardDepth: meetingPoint.forwardState.depth,
  backwardDepth: meetingPoint.backwardState.depth,
  totalDepth: meetingPoint.totalDepth,
});
```

### Verify IDA* iterations

In `IDAStar.js`, log each iteration:

```javascript
console.log('IDA* iteration:', {
  threshold: iteration.threshold,
  nodesExplored: iteration.nodesExplored,
  minExceeded: iteration.minExceeded,
});
```

## Performance Benchmarks

| Puzzle Type | Grid Size | Boxes | Expected Time | Algorithm |
|-------------|-----------|-------|---------------|-----------|
| Simple demo | 5×5 | 1 | < 100ms | Bidirectional BFS |
| Medium | 10×10 | 2 | < 1s | Bidirectional BFS |
| Complex | 12×12 | 3 | < 3s | Bidirectional BFS |
| Hard | 15×15 | 4 | < 10s | Bidirectional BFS or IDA* |
| Memory-bound | 15×15 | 4+ | < 10s | IDA* |

## Contract Reference

- **Worker interface**: See [`contracts/worker-interface.md`](./contracts/worker-interface.md)
- **Data model**: See [`data-model.md`](./data-model.md)
- **Algorithm documentation**: See [`docs/solver-algorithm.md`](../../docs/solver-algorithm.md)
