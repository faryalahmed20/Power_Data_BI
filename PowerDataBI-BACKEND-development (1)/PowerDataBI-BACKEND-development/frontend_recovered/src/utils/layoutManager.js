/**
 * Layout Manager Utility
 * Handles layout operations, history, and persistence
 */

const LAYOUT_STORAGE_KEY = "dashboard_layout";
const HISTORY_LIMIT = 20;

/**
 * Save layout to localStorage
 */
export function saveLayout(layouts, chartInstances) {
  try {
    const data = {
      layouts,
      chartInstances,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error("Failed to save layout:", error);
  }
}

/**
 * Load layout from localStorage
 */
export function loadLayout() {
  try {
    const data = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("Failed to load layout:", error);
  }
  return null;
}

/**
 * Clear saved layout
 */
export function clearLayout() {
  try {
    localStorage.removeItem(LAYOUT_STORAGE_KEY);
  } catch (error) {
    console.error("Failed to clear layout:", error);
  }
}

/**
 * Generate unique chart ID
 */
export function generateChartId(baseId) {
  return `${baseId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Duplicate chart in layout
 */
export function duplicateChart(layouts, chartId, currentBreakpoint) {
  const newLayouts = { ...layouts };
  const newId = generateChartId(chartId);

  Object.keys(newLayouts).forEach((breakpoint) => {
    const layout = newLayouts[breakpoint];
    const chartItem = layout.find((item) => item.i === chartId);

    if (chartItem) {
      // Create duplicate with offset position
      const newItem = {
        ...chartItem,
        i: newId,
        x: (chartItem.x + chartItem.w) % 12, // Offset to the right
        y: chartItem.y + 1, // Offset down slightly
      };
      newLayouts[breakpoint] = [...layout, newItem];
    }
  });

  return { newLayouts, newId };
}

/**
 * Remove chart from layout
 */
export function removeChart(layouts, chartId) {
  const newLayouts = { ...layouts };

  Object.keys(newLayouts).forEach((breakpoint) => {
    newLayouts[breakpoint] = newLayouts[breakpoint].filter(
      (item) => item.i !== chartId
    );
  });

  return newLayouts;
}

/**
 * History Manager Class
 */
export class LayoutHistory {
  constructor() {
    this.history = [];
    this.currentIndex = -1;
  }

  /**
   * Push new state to history
   */
  push(state) {
    // Remove any redo states
    this.history = this.history.slice(0, this.currentIndex + 1);

    // Add new state
    this.history.push(JSON.parse(JSON.stringify(state)));
    this.currentIndex++;

    // Limit history size
    if (this.history.length > HISTORY_LIMIT) {
      this.history.shift();
      this.currentIndex--;
    }
  }

  /**
   * Undo to previous state
   */
  undo() {
    if (this.canUndo()) {
      this.currentIndex--;
      return JSON.parse(JSON.stringify(this.history[this.currentIndex]));
    }
    return null;
  }

  /**
   * Redo to next state
   */
  redo() {
    if (this.canRedo()) {
      this.currentIndex++;
      return JSON.parse(JSON.stringify(this.history[this.currentIndex]));
    }
    return null;
  }

  /**
   * Check if can undo
   */
  canUndo() {
    return this.currentIndex > 0;
  }

  /**
   * Check if can redo
   */
  canRedo() {
    return this.currentIndex < this.history.length - 1;
  }

  /**
   * Clear history
   */
  clear() {
    this.history = [];
    this.currentIndex = -1;
  }

  /**
   * Get current state
   */
  getCurrentState() {
    if (this.currentIndex >= 0) {
      return JSON.parse(JSON.stringify(this.history[this.currentIndex]));
    }
    return null;
  }
}

/**
 * Debounce function for auto-save
 */
export function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}
