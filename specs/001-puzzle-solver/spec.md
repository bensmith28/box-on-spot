# Feature Specification: Puzzle Solver

**Feature Branch**: `001-puzzle-solver`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "We're building a puzzle solver in three main components: layout builder, solution finder, and solution display."

## Clarifications

### Session 2026-11-27

- Q: What exact condition defines a puzzle as "solved"? → A: All boxes must occupy box end positions.
- Q: How should the system behave when a layout is too complex to solve in a reasonable time? → A: Limit search to a fixed number of states (100,000); report unsolvable if no solution found.
- Q: What is the maximum number of boxes a layout can have? → A: 10 boxes.
- Q: Should the layout builder support undo/redo of tile placements? → A: Full undo/redo stack (at least 50 levels).
- Q: How should the user interact with the grid to place tiles? → A: Click-to-place with a selected tile type from a palette.


## User Scenarios & Testing

### User Story 1 - Design a Puzzle Layout (Priority: P1)

The user creates a puzzle layout by placing tiles on a grid. They start with a 15x15 grid with an implied wall perimeter and can adjust the grid size, place walls, box start/end positions, and the player start position. The system validates the layout in real time and only allows submission when all rules pass.

**Why this priority**: This is the foundational entry point for the entire application. Without a valid layout, there is nothing to solve or display. It delivers the core creative value of the application.

**Independent Test**: A user can create a valid 15x15 layout, see all validation rules pass, and submit it successfully — delivering a complete, solvable puzzle.

**Acceptance Scenarios**:

1. **Given** a new 15x15 grid with implied wall perimeter, **When** the user places a player start tile and one box start/end pair inside the perimeter, **Then** the validation panel shows all rules passing and the submit button becomes enabled
2. **Given** a valid layout, **When** the user removes the player start tile, **Then** the validation panel shows the "missing player" rule failing and the submit button is disabled
3. **Given** a valid layout, **When** the user expands the grid to 20x20, **Then** new tiles appear to the right and bottom, the implied perimeter expands, and previously placed tiles remain in place
4. **Given** a 20x20 grid with a wall placed at [20,20], **When** the user shrinks to 15x15 and then re-expands to 25x25, **Then** the wall at [20,20] reappears in its original position
5. **Given** a valid layout, **When** the user resets the grid, **Then** a confirmation dialog appears, and upon confirmation the grid returns to a blank 15x15 with only implied walls

### User Story 2 - Solve a Puzzle Layout (Priority: P1)

After submitting a valid layout (as a separate phase, not during layout building), the user receives a solution with the fewest possible moves. The system calculates this optimally by exploring all possible move sequences.

**Why this priority**: The core value proposition of the application. A layout without a solution is incomplete. This delivers the puzzle-solving functionality that makes the tool useful.

**Independent Test**: A user can submit a valid layout and receive an optimal solution, verifying that the system correctly computes the minimum move count.

**Acceptance Scenarios**:

1. **Given** a valid layout with one box, **When** the user submits the layout, **Then** the system returns the optimal solution (fewest moves)
2. **Given** a valid layout with multiple boxes, **When** the user submits the layout, **Then** the system returns the optimal solution considering all box interactions
3. **Given** a layout where a box starts in a corner, **When** the user attempts to submit, **Then** the validation fails with the "box in corner" rule

### User Story 3 - Explore a Solution (Priority: P2)

The user can watch the solution play out automatically, pause, step forward/backward, and reset the display. This lets them understand the solution and learn from it.

**Why this priority**: Understanding the solution is essential for puzzle games. This feature transforms a static answer into an interactive learning experience.

**Independent Test**: A user can load a solution, play it with auto-progression, pause mid-way, step through moves individually, and reset to the start.

**Acceptance Scenarios**:

1. **Given** a computed solution, **When** the user starts playback, **Then** the grid updates every 0.5 seconds showing each move
2. **Given** a playing solution, **When** the user pauses, **Then** the progression stops and the current state is displayed
3. **Given** a paused solution, **When** the user steps forward, **Then** the grid advances exactly one move
4. **Given** a paused solution not at the start, **When** the user steps backward, **Then** the grid reverts exactly one move
5. **Given** any solution state, **When** the user resets, **Then** the display returns to the initial puzzle state

### User Story 4 - Manage Saved Layouts (Priority: P3)

The user can name and save their layouts to persistent storage, then load any previously saved layout back into the builder for editing or resubmission.

**Why this priority**: Layout persistence enables users to work across sessions and build a personal puzzle collection, but is not required for the core solve-and-display flow.

**Independent Test**: A user can save a layout with a name, reload the page, and load that saved layout back into the builder.

**Acceptance Scenarios**:

1. **Given** a valid layout, **When** the user saves it with a name, **Then** the layout is stored and appears in the saved layouts list
2. **Given** a saved layout in the list, **When** the user loads it, **Then** the builder displays the layout with all tiles restored and ready for editing or resubmission

---

### Edge Cases

- What happens when the user tries to place a box start tile on top of a box end tile? The system should prevent overlapping tiles on the same position.
- How does the system handle layouts with no possible solution (e.g., boxes trapped behind walls after placement)? The validation rule for tile accessibility catches this, but the solver should gracefully report unsolvability if the layout passes validation but has no solution path.
- What happens when the grid is shrunk and a placed tile falls outside the new playable area? The tile is discarded from the visible grid but preserved in memory so it reappears on expansion.
- How does the system handle a layout with zero boxes? The user can still create and submit such a layout (it trivially has a solution), but the user experience should clarify this is an edge case.

## Requirements

### Functional Requirements

- **FR-001**: System MUST display a 2D grid editor with the ability to place five tile types: empty floor, wall, box start position, box end position, and player start position
- **FR-002**: System MUST initialize a 15x15 grid with an implied wall perimeter and empty interior tiles
- **FR-003**: System MUST allow the user to expand the grid size, adding new tiles to the right and bottom, with the implied perimeter adjusting accordingly
- **FR-004**: System MUST allow the user to shrink the grid size, removing tiles from the right and bottom, preserving explicitly placed tiles within the playable area
- **FR-005**: System MUST restore previously placed tiles when the grid is re-expanded to include their coordinates
- **FR-006**: System MUST validate the layout in real time and display feedback for each of the following rules:
  - Exactly one player start tile exists in the playable space
  - At least one box start tile exists in the playable space
  - Equal number of box start and box end tiles exist in the playable space
  - The player can reach every empty, player start, box start, and box end tile via valid movement
  - No box start tile is in a corner (adjacent to walls on two sides, including implied perimeter walls)
- **FR-007**: System MUST disable layout submission until all validation rules pass
- **FR-008**: System MUST calculate the optimal (fewest moves) solution and return it as a sequence of moves
- **FR-008d**: The puzzle has two kinds of moveable sprites: a player sprite and box sprites
- **FR-008e**: At the start of solving, the player sprite is on the player start position tile, and one box sprite is on each box start position tile
- **FR-009**: System MUST allow the player to move up, down, left, or right onto empty (non-wall, non-box) tiles
- **FR-010**: System MUST allow the player to push a single box onto an adjacent empty tile, moving both the player and box simultaneously
- **FR-011**: System MUST NOT allow recursive pushes (a player cannot push a box into another box)
- **FR-012**: System MUST support playback of the solution at 0.5-second intervals per move
- **FR-013**: System MUST allow pausing, stepping forward one move, stepping backward one move, and resetting the solution display
- **FR-014**: System MUST allow the user to name and save layouts to persistent storage
- **FR-015**: System MUST allow the user to load any saved layout back into the builder
- **FR-016**: System MUST allow the user to reset to the initial blank grid state with a confirmation dialog that warns about losing any unsaved progress
- **FR-017**: System MUST provide a way to return from solution display to the layout builder
- **FR-018**: A puzzle is considered solved when every box is on a box end position tile
- **FR-019**: If the solver exceeds a fixed state search limit (100,000 states) without finding a solution, it MUST report the layout as unsolvable within that limit
- **FR-020**: System MUST support undo/redo of tile placements with a stack of at least 50 levels
- **FR-021**: System MUST allow tile placement via click-to-place with a selected tile type from a palette
- **FR-022**: System MUST limit layouts to a maximum of 10 box start tiles and reject layouts exceeding this limit.

### Key Entities

- **Layout**: Represents the current puzzle configuration with grid dimensions, tile placements, and metadata (name, timestamp). Contains references to player start, box starts, and box ends.
- **Tile**: A grid cell with a type (empty floor, wall, box start, box end, player start). Tiles within the playable space are accessible; tiles on the implied perimeter are walls.
- **Solution**: An ordered sequence of moves (direction + target tile) that transforms the initial layout state to a solved state where all boxes occupy box end positions.
- **GameState**: The state of the puzzle at any point during solution playback, including player position and current box positions. Two kinds of moveable sprites exist: the player and boxes.
- **SavedLayout**: A persisted version of a Layout with a user-assigned name, stored persistently.

## Success Criteria

### Measurable Outcomes

- **SC-001**: Users can create a valid puzzle layout and submit it in under 5 minutes
- **SC-002**: The solver finds the optimal solution for layouts up to 20x20 with up to 10 boxes within 30 seconds
- **SC-003**: 95% of users can successfully play, pause, and step through a solution on their first attempt
- **SC-004**: Users can save and reload layouts with 100% fidelity — all tile placements are restored exactly as saved
- **SC-005**: Grid resize operations (expand and shrink) complete instantly with no visual glitches or data loss

## Assumptions

- The application runs entirely in the browser with no backend server
- Layout persistence uses browser localStorage (per the project constitution)
- The browser is a modern browser supporting standard web capabilities
- The puzzle grid uses a coordinate system with (row, column) indexing, 1-based for user display
- "Optimal solution" means the solution with the minimum number of individual player moves
- The implied perimeter walls are not placed as explicit tiles in the data model but are treated as walls during validation and solving
- Box movement is non-recursive: a player can only push one box per move, even if that box would push another box
- Grid sizes have reasonable bounds: minimum 5x5 (to fit a playable area) and maximum 50x50 (to maintain performance)
- Layouts with more than 10 boxes are not supported
- Saved layouts are stored per-browser; there is no cross-device or cross-user synchronization
