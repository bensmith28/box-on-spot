# Quickstart Validation Guide: Puzzle Solver

## Prerequisites

- Node.js 18+ (for dev server and testing)
- Git (for cloning the repo)
- A modern browser (Chrome 115+, Safari 16+, or Firefox 115+)

## Setup

```bash
# Clone the repository
git clone <repo-url>
cd box-on-spot

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Open `http://localhost:5173` in your browser.

## Validation Scenarios

### Scenario 1: Create a Valid Layout

**Goal**: Verify the grid builder renders and tile placement works.

1. The app loads showing a 15x15 grid with an implied wall perimeter.
2. Select a tile type from the palette (e.g., Box Start).
3. Click on a cell inside the grid perimeter to place the tile.
4. Verify:
   - The tile appears at the clicked position.
   - The validation panel updates in real time.
   - Tap-to-place works on touch devices (iPad/phone).

**Validation rules to check** (in the validation panel):
- [ ] Exactly one player start tile
- [ ] At least one box start tile
- [ ] Equal box start and end counts
- [ ] Player can reach all non-wall tiles
- [ ] No box in a corner

**Expected outcome**: All validation rules pass when a valid layout is constructed. The submit button is enabled.

### Scenario 2: Submit a Simple Puzzle and View Solution

**Goal**: Verify the solver finds an optimal solution and the display works.

1. Create a minimal solvable layout:
   - 5x5 grid (smallest valid size)
   - Player start at center (2, 2)
   - One box start at (2, 1)
   - One box end at (2, 3)
   - All perimeter cells are walls (implied)
2. Click the submit button.
3. Verify:
   - The solver completes (should be near-instant for this size).
   - The solution display shows the grid with the player and box sprites.
   - The solution has 2 moves: player moves right (pushing box), then player moves right again.

**Expected outcome**: The solution displays with the correct number of moves (2), and the box ends on the box end position.

### Scenario 3: Solution Playback Controls

**Goal**: Verify play, pause, step, and reset controls work.

1. With a solution displayed:
   - Click **Play** — verify the grid updates every 0.5 seconds.
   - Click **Pause** — verify progression stops.
   - Click **Step Forward** — verify exactly one move advances.
   - Click **Step Backward** — verify exactly one move reverts.
   - Click **Reset** — verify the grid returns to the initial state.

**Touch device check**:
   - All four playback buttons are ≥44px tall.
   - Buttons are spaced apart (no accidental taps).
   - The play/pause button toggles correctly.

**Expected outcome**: All controls respond correctly. Playback is smooth on both desktop and touch devices.

### Scenario 4: Undo/Redo

**Goal**: Verify undo/redo works for tile placements.

1. Place several tiles on the grid.
2. Click undo — verify the last placed tile is removed.
3. Click redo — verify the tile reappears.
4. Verify the undo/redo stack shows ≥50 levels.

**Expected outcome**: Undo/redo works for at least 50 levels with full fidelity.

### Scenario 5: Grid Resize

**Goal**: Verify expand and shrink preserve tile placements.

1. Create a layout on a 15x15 grid with tiles placed near the edges.
2. Expand to 20x20 — verify new cells appear to the right and bottom, existing tiles remain.
3. Shrink back to 15x15 — verify tiles within bounds remain, tiles outside are hidden.
4. Expand to 25x25 — verify previously hidden tiles reappear.

**Expected outcome**: Grid resizes instantly with no data loss. Tiles reappear correctly on expansion.

### Scenario 6: Save and Load Layout

**Goal**: Verify localStorage persistence works.

1. Create a valid layout and save it with a name (e.g., "Test Puzzle").
2. Refresh the page.
3. Open the saved layouts list — verify "Test Puzzle" appears.
4. Load the saved layout — verify the builder displays the exact tile placement.

**Expected outcome**: Saved layouts persist across page refreshes with 100% fidelity.

### Scenario 7: Corner-Box Validation (Short-Circuit Test)

**Goal**: Verify the corner-box validation rule catches invalid layouts.

1. Create a 15x15 grid.
2. Place a box start tile at position (2, 2) — this is in the corner of the playable area (adjacent to implied perimeter walls on two sides).
3. Observe the validation panel — verify the "box in corner" rule fails.
4. The submit button remains disabled.

**Expected outcome**: Layout cannot be submitted with a box in a corner.

### Scenario 8: Unsolvable Layout (State Limit)

**Goal**: Verify the solver reports unsolvable when exceeding the state limit.

1. Create a complex layout that the solver cannot solve within 100,000 states.
2. Submit the layout.
3. Observe the result — verify it reports "unsolvable within state limit" with the state count.

**Expected outcome**: The solver reports unsolvable with the number of states searched.

## Running Tests

```bash
# Run all tests
npm test

# Run unit tests only
npm test -- --run unit/

# Run with coverage
npm test -- --coverage
```

## Touch Device Testing Checklist

| Check | Status |
|---|---|
| Palette buttons ≥44x44px | [ ] |
| Grid cells ≥44x44px on mobile | [ ] |
| Playback buttons ≥44px tall | [ ] |
| No hover-dependent interactions | [ ] |
| Grid scroll disabled during interaction | [ ] |
| Layout is responsive on phone (320px+) | [ ] |
| Layout is responsive on tablet (768px+) | [ ] |
