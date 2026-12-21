// Memory & compute safeguard so unbound algorithm parameters never freeze or OOM the browser.

export const DEFAULT_SAFEGUARD_LIMITS = {
  maxVertices: 250000, // ~250k path coordinates max per render
  maxItems: 6000,      // max discrete SVG <path> items in DOM
  maxMs: 3500,         // wall-clock compute budget (ms)
};

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function createSafeguard(overrides = {}) {
  const maxVertices = overrides.maxVertices || DEFAULT_SAFEGUARD_LIMITS.maxVertices;
  const maxItems = overrides.maxItems || DEFAULT_SAFEGUARD_LIMITS.maxItems;
  const maxMs = overrides.maxMs || DEFAULT_SAFEGUARD_LIMITS.maxMs;
  const startMs = nowMs();

  let vertices = 0;
  let items = 0;
  let ticks = 0;
  let tripped = false;
  let reason = '';

  const checkTime = (force = false) => {
    if (tripped) return true;
    ticks += 1;
    if (!force && (ticks & 63) !== 0) return false;
    const elapsed = nowMs() - startMs;
    if (elapsed > maxMs) {
      tripped = true;
      reason = `Compute budget reached (${(elapsed / 1000).toFixed(1)}s / ${(maxMs / 1000).toFixed(1)}s) — output capped cleanly to keep the browser responsive.`;
      return true;
    }
    return false;
  };

  const addVertices = (count = 1) => {
    if (tripped) return false;
    vertices += count;
    if (vertices >= maxVertices) {
      tripped = true;
      reason = `Memory safeguard reached (${maxVertices.toLocaleString()} vertices) — output capped cleanly to prevent browser crash.`;
      return false;
    }
    return !checkTime(false);
  };

  const addItem = (count = 1) => {
    if (tripped) return false;
    items += count;
    if (items >= maxItems) {
      tripped = true;
      reason = `Path count safeguard reached (${maxItems.toLocaleString()} paths) — output capped cleanly to keep SVG rendering smooth.`;
      return false;
    }
    return !checkTime(false);
  };

  const shouldStop = (forceTimeCheck = false) => {
    if (tripped) return true;
    return checkTime(forceTimeCheck);
  };

  const getStats = () => ({
    tripped,
    reason,
    vertices,
    items,
    elapsedMs: Math.round(nowMs() - startMs),
    maxVertices,
    maxItems,
    maxMs,
  });

  return {
    addVertices,
    addItem,
    shouldStop,
    getStats,
    get tripped() { return tripped; },
    get reason() { return reason; },
    get maxVertices() { return maxVertices; },
    get maxItems() { return maxItems; },
  };
}
