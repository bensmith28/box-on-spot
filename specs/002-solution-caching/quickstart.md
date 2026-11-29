# Quickstart Validation Guide: Solution Caching

**Feature**: 002-solution-caching
**Date**: 2026-11-29

## Overview

This guide provides runnable validation scenarios to verify the solution caching feature works end-to-end.

## Prerequisites

- Application built and running locally (`npm run dev`)
- A valid puzzle layout that can be solved (minimum 1 box)
- Browser with localStorage enabled (Chrome, Firefox, Safari, or Edge)

## Validation Scenarios

### V1: Cached Solution Auto-Display

**Goal**: Verify that a cached solution loads instantly in the playback view without recomputation.

**Steps**:
1. Create a valid puzzle layout (any size with at least 1 box)
2. Submit the layout and wait for the solver to return a solution
3. Navigate away from the solution playback view
4. Return to the layout builder, then navigate back to the solution playback view
5. Observe the solution display

**Expected Outcome**: The solution appears immediately without any solver loading indicator or delay (<100ms). The solution matches the one computed in step 2.

**Verification**: Check that no solver computation occurred (no loading spinner, no "Solving..." message).

---

### V2: LRU Eviction of Non-Saved Solutions

**Goal**: Verify that the 5-solution LRU limit correctly evicts the least-recently-used non-saved solution.

**Steps**:
1. Solve 5 distinct layouts (A, B, C, D, E) — do NOT save any of them
2. Solve a 6th distinct layout (F)
3. Solve layout A again (re-solve, not load from cache)

**Expected Outcome**: After step 2, layout B is evicted from the cache (it was the least recently used). After step 3, layout B is no longer available in the cache, but layouts C, D, E, F, and A are cached.

**Verification**: Load each of the 5 cached layouts and confirm the 6th (B) is not cached. Confirm the remaining 5 all have their solutions available.

---

### V3: Saved-Layout Solution Retention

**Goal**: Verify that saved layouts retain their cached solutions regardless of the LRU limit.

**Steps**:
1. Solve and save layout A (mark it as saved)
2. Solve 5 other distinct layouts (B through F) — do NOT save them
3. Solve a 6th non-saved layout (G)
4. Load saved layout A

**Expected Outcome**: Layout A's cached solution is still available. The cache contains A (saved) + G (non-saved) + 4 others from B-F. The LRU eviction did not remove A.

**Verification**: Load layout A and confirm its solution is available. Confirm that the least-recently-used non-saved layout was evicted (not A).

---

### V4: Cache Persistence Across Browser Restart

**Goal**: Verify that cached solutions survive browser close/open.

**Steps**:
1. Solve and cache a layout (do not save it)
2. Close the browser completely
3. Reopen the browser, navigate to the application, load the layout

**Expected Outcome**: The cached solution is displayed automatically without recomputation.

**Verification**: Confirm the solution appears instantly. Check localStorage in browser DevTools — the entry `bos:sol:<layoutId>` exists with the correct data.

---

### V5: Cache Management — Clear Individual Entry

**Goal**: Verify the user can clear individual cached solutions.

**Steps**:
1. Cache 3 solutions (layouts A, B, C)
2. Clear the cached solution for layout B via the cache management UI
3. Load layout B

**Expected Outcome**: Layout B shows "no solution available" and prompts the user to solve. Layouts A and C retain their cached solutions.

**Verification**: Confirm B's `bos:sol:<layoutId>` key is removed from localStorage. Confirm A and C still have their entries.

---

### V6: Cache Management — Clear All Cache

**Goal**: Verify the user can clear all cached solutions.

**Steps**:
1. Cache 3 solutions (layouts A, B, C)
2. Use the "Clear All Cache" option
3. Load any of the three layouts

**Expected Outcome**: All three layouts show "no solution available" and prompt the user to solve.

**Verification**: Confirm all `bos:sol:*` keys are removed from localStorage. Confirm `bos:cache:meta` is also removed or empty.

---

### V7: Re-solve Replaces Cached Solution

**Goal**: Verify that re-solving a layout replaces the cached solution.

**Steps**:
1. Solve layout A (solution has N moves)
2. Modify layout A (add a wall)
3. Re-solve layout A (solution has M moves, where M ≠ N)
4. Load layout A's solution

**Expected Outcome**: The cached solution reflects the new solution (M moves), not the old one (N moves). The layout's access time is updated.

**Verification**: Confirm the solution displayed matches the re-solved result, not the original.

---

### V8: Deleted Saved Layout Removes Cache Entry

**Goal**: Verify that deleting a saved layout removes its cached solution.

**Steps**:
1. Solve and save layout A
2. Delete layout A from the saved layouts list
3. Check localStorage

**Expected Outcome**: The `bos:sol:<layoutId>` entry for layout A is removed from localStorage.

**Verification**: Confirm the key no longer exists in localStorage. Confirm the cache metadata (`bos:cache:meta`) no longer references the layout ID.

---

### V9: Storage Quota Handling

**Goal**: Verify graceful handling when localStorage is full.

**Steps**:
1. Fill localStorage to near capacity (using browser DevTools Application tab → Local Storage → delete other keys)
2. Attempt to cache a new solution

**Expected Outcome**: The cache evicts the LRU entry, retries the write, and succeeds. If eviction still fails, the user receives a notification that caching is unavailable.

**Verification**: Confirm the application does not crash. Confirm the user sees a non-blocking notification about storage issues.

---

### V10: Storage Overhead Under 100KB

**Goal**: Verify total cache storage remains under 100KB for 5 cached solutions.

**Steps**:
1. Cache 5 solutions with complex layouts (15x15 grid, 10 boxes)
2. Check the total size of all `bos:sol:*` keys in localStorage

**Expected Outcome**: Total size is under 100KB.

**Verification**: Use browser DevTools Application tab → Local Storage → sum the byte length of all `bos:sol:*` values. Confirm the total is <100,000 bytes.

## Running Validation

1. Start the application: `npm run dev`
2. Open browser DevTools → Application → Local Storage to monitor cache entries
3. Execute each scenario in order
4. Record pass/fail for each validation
