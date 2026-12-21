import math from './math';
import { mmToCm } from './paperSizes';

let nextPenCounter = 10;

export function createPen({ name, color, widthMm, visible = true, range = '' } = {}) {
  nextPenCounter += 1;
  return {
    id: `pen-${nextPenCounter}`,
    name: name || `Pen ${nextPenCounter}`,
    color: color || '#000000',
    widthMm: Number.isFinite(Number(widthMm)) && Number(widthMm) > 0 ? Number(widthMm) : 0.4,
    visible: visible !== false,
    range: range || '',
  };
}

export const PEN_WIDTH_PRESETS_MM = [0.1, 0.25, 0.4, 0.5, 0.8, 1.0, 1.5, 2.0];

export const PEN_PALETTE_PRESETS = {
  single: [
    { id: 'pen-1', name: 'Black', color: '#111111', widthMm: 0.4, visible: true, range: '0-24' },
  ],
  twoTone: [
    { id: 'pen-1', name: 'Black', color: '#111111', widthMm: 0.4, visible: true, range: '0-12' },
    { id: 'pen-2', name: 'Vermilion', color: '#d9381e', widthMm: 0.8, visible: true, range: '13-24' },
  ],
  cmy: [
    { id: 'pen-1', name: 'Cyan', color: '#0088cc', widthMm: 0.4, visible: true, range: '0-8' },
    { id: 'pen-2', name: 'Magenta', color: '#d81b60', widthMm: 0.4, visible: true, range: '9-16' },
    { id: 'pen-3', name: 'Gold', color: '#e6a100', widthMm: 0.5, visible: true, range: '17-24' },
  ],
  technical: [
    { id: 'pen-1', name: 'Fine 0.2', color: '#111111', widthMm: 0.2, visible: true, range: '0-8' },
    { id: 'pen-2', name: 'Med 0.5', color: '#1d4ed8', widthMm: 0.5, visible: true, range: '9-16' },
    { id: 'pen-3', name: 'Bold 1.0', color: '#b91c1c', widthMm: 1.0, visible: true, range: '17-24' },
  ],
};

export const PEN_MODE_OPTIONS = [
  { value: 'cycle', text: 'Cycle every K iterations' },
  { value: 'bands', text: 'Equal sequential bands' },
  { value: 'ranges', text: 'Custom iteration ranges' },
  { value: 'formula', text: 'Formula (returns 1..N)' },
];

/**
 * Parse a range specification like "0-9, 12, 15-20" or "*" and test if iteration i matches.
 */
export function matchesRangeSpec(rangeSpec, i) {
  if (!rangeSpec || !String(rangeSpec).trim()) return false;
  const parts = String(rangeSpec)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part === '*') return true;
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      if (i >= Math.min(start, end) && i <= Math.max(start, end)) {
        return true;
      }
      continue;
    }
    const single = parseInt(part, 10);
    if (!Number.isNaN(single) && single === i) {
      return true;
    }
  }
  return false;
}

/**
 * Determine which pen index (0 .. pens.length - 1) is assigned to iteration i.
 */
export function resolvePenIndex({ i, quantity, pens, penMode, penStep, penFormula, scope }) {
  const count = pens.length;
  if (count <= 1) {
    return { penIndex: 0, error: null };
  }

  if (penMode === 'bands') {
    const idx = Math.min(count - 1, Math.floor((i / Math.max(1, quantity)) * count));
    return { penIndex: idx, error: null };
  }

  if (penMode === 'ranges') {
    for (let p = 0; p < count; p++) {
      if (matchesRangeSpec(pens[p].range, i)) {
        return { penIndex: p, error: null };
      }
    }
    return { penIndex: 0, error: null };
  }

  if (penMode === 'formula') {
    try {
      const raw = math.evaluate(penFormula || '1', scope);
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        return { penIndex: 0, error: 'Pen formula must return a finite number' };
      }
      // 1-based formula output -> wrap into 0..count-1 cleanly
      const zeroBased = Math.floor(num) - 1;
      const wrapped = ((zeroBased % count) + count) % count;
      return { penIndex: wrapped, error: null };
    } catch (e) {
      return { penIndex: 0, error: e.message || String(e) };
    }
  }

  // Default: 'cycle'
  const step = Math.max(1, Math.floor(Number(penStep) || 1));
  const idx = Math.floor(i / step) % count;
  return { penIndex: idx, error: null };
}

export function sanitizeLayerSlug(name) {
  return String(name || 'Pen')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'Pen';
}

/**
 * Inkscape / AxiDraw standard plotter layer label: "1-Black-0.4mm"
 * Leading number lets AxiDraw/vpype plot individual pen passes cleanly.
 */
export function getPlotterLayerLabel(pen, index) {
  const cleanName = String(pen.name || `Pen ${index + 1}`).trim();
  const widthStr = `${pen.widthMm}mm`;
  if (cleanName.toLowerCase().includes(widthStr.toLowerCase())) {
    return `${index + 1}-${cleanName}`;
  }
  return `${index + 1}-${cleanName} (${widthStr})`;
}

export function getPenStrokeWidthCm(pen) {
  const mm = Number(pen && pen.widthMm);
  return mmToCm(Number.isFinite(mm) && mm > 0 ? mm : 0.4);
}

/**
 * Returns a human-readable mathematical expression describing how pen layers are chosen per iteration i.
 */
export function describePenRule({ pens, penMode, penStep, penFormula, quantity }) {
  const p = Array.isArray(pens) ? pens.length : 1;
  if (p <= 1) {
    const pen0 = pens && pens[0] ? pens[0] : { name: 'Black', widthMm: 0.4 };
    return `Pen(i) = L1 (${pen0.name}, ${pen0.widthMm} mm)`;
  }
  if (penMode === 'bands') {
    return `Pen(i) = min(${p}, ⌊(i / ${Math.max(1, quantity)}) · ${p}⌋ + 1)  [bands]`;
  }
  if (penMode === 'ranges') {
    const specs = pens.map((pen, idx) => `L${idx + 1}:[${pen.range || 'fallback'}]`).join(', ');
    return `Pen(i) = ranges { ${specs} }`;
  }
  if (penMode === 'formula') {
    return `Pen(i) = ((⌊(${penFormula || '1'}) - 1⌋ mod ${p}) + 1)`;
  }
  const k = Math.max(1, Math.floor(Number(penStep) || 1));
  return k === 1
    ? `Pen(i) = (i mod ${p}) + 1`
    : `Pen(i) = (⌊i / ${k}⌋ mod ${p}) + 1`;
}
