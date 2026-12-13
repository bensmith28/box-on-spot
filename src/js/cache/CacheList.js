/**
 * CacheList.js — Cache list display and management component.
 *
 * Shows cached solutions with layout name, date solved, and isSaved flag.
 * Supports clearing individual entries and clearing all cache.
 */

/**
 * Create a cache list UI component.
 * @param {object} options
 * @param {string} options.containerId - ID of the container element
 * @param {Function} options.onClearEntry - Called when user clears an individual entry
 * @param {Function} [options.onClearAll] - Called when user clears all cache
 * @param {Function} [options.onSelectEntry] - Called when user selects an entry
 * @returns {CacheList}
 */
export function createCacheList({ containerId, onClearEntry, onClearAll, onSelectEntry } = {}) {
  const container = document.getElementById(containerId);
  let cacheList = null;

  /**
   * Render the cache list.
   * @param {CachedSolutionSummary[]} summaries
   */
  function render(summaries) {
    if (!container) return;

    container.innerHTML = '';

    if (!summaries || summaries.length === 0) {
      container.innerHTML = '<div class="cache-list-empty">No cached solutions.</div>';
      return;
    }

    // Cache list header
    const header = document.createElement('div');
    header.className = 'cache-list-header';
    header.innerHTML = `
      <span class="cache-list-title">Cached Solutions (${summaries.length})</span>
      <button class="btn-clear-all-cache" aria-label="Clear all cached solutions">Clear All</button>
    `;
    container.appendChild(header);

    // Wire up clear all button
    const clearAllBtn = header.querySelector('.btn-clear-all-cache');
    clearAllBtn.addEventListener('click', () => {
      if (onClearAll) onClearAll();
    });

    // Cache list items
    const list = document.createElement('div');
    list.className = 'cache-list-items';

    for (const summary of summaries) {
      const item = document.createElement('div');
      item.className = 'cache-list-item';
      item.dataset.layoutId = summary.layoutId;

      const date = new Date(summary.timestamp).toLocaleDateString();

      item.innerHTML = `
        <div class="cache-list-item-info">
          <div class="cache-list-item-name">${escapeHtml(summary.layoutName || 'Untitled')}</div>
          <div class="cache-list-item-meta">
            <span class="cache-list-item-date">${date}</span>
            ${summary.isSaved ? '<span class="cache-list-item-saved">⭐ Saved</span>' : ''}
          </div>
        </div>
        <div class="cache-list-item-actions">
          ${onSelectEntry ? `<button class="btn-load-cache" data-id="${summary.layoutId}" aria-label="Load cached solution for ${escapeHtml(summary.layoutName)}">Load</button>` : ''}
          <button class="btn-clear-cache-entry" data-id="${summary.layoutId}" aria-label="Clear cached solution for ${escapeHtml(summary.layoutName)}">✕</button>
        </div>
      `;

      // Wire up load button
      if (onSelectEntry) {
        const loadBtn = item.querySelector('.btn-load-cache');
        loadBtn.addEventListener('click', () => {
          onSelectEntry(summary.layoutId);
        });
      }

      // Wire up clear button
      const clearBtn = item.querySelector('.btn-clear-cache-entry');
      clearBtn.addEventListener('click', () => {
        if (onClearEntry) onClearEntry(summary.layoutId);
      });

      list.appendChild(item);
    }

    container.appendChild(list);
  }

  /**
   * Update the cache list with current cache state.
   */
  function update() {
    if (!cacheList) return;
    const summaries = cacheList.list();
    render(summaries);
  }

  /**
   * Set the cache list reference.
   * @param {SolutionCache} cache
   */
  function setCache(cache) {
    cacheList = cache;
    update();
  }

  /**
   * Remove a specific entry from the list.
   * @param {string} layoutId
   */
  function removeEntry(layoutId) {
    if (!cacheList) return;
    const item = container?.querySelector(`.cache-list-item[data-layout-id="${layoutId}"]`);
    if (item) {
      item.remove();
      // Update count
      const title = container?.querySelector('.cache-list-title');
      if (title) {
        title.textContent = `Cached Solutions (${cacheList.size()})`;
      }
    }
  }

  /**
   * Clear the entire list display.
   */
  function clearDisplay() {
    if (!container) return;
    container.innerHTML = '<div class="cache-list-empty">No cached solutions.</div>';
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

  return { render, update, setCache, removeEntry, clearDisplay };
}
