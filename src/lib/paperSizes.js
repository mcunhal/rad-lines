// Real-world paper templates in centimeters (portrait dimensions: width <= height)
export const CM_TO_PX = 96 / 2.54; // CSS reference pixel: 96 px = 1 in = 2.54 cm

export const PAPER_PRESETS = [
  { id: 'A0', label: 'ISO A0 (84.1 × 118.9 cm)', group: 'ISO A', width: 84.1, height: 118.9 },
  { id: 'A1', label: 'ISO A1 (59.4 × 84.1 cm)', group: 'ISO A', width: 59.4, height: 84.1 },
  { id: 'A2', label: 'ISO A2 (42.0 × 59.4 cm)', group: 'ISO A', width: 42.0, height: 59.4 },
  { id: 'A3', label: 'ISO A3 (29.7 × 42.0 cm)', group: 'ISO A', width: 29.7, height: 42.0 },
  { id: 'A4', label: 'ISO A4 (21.0 × 29.7 cm)', group: 'ISO A', width: 21.0, height: 29.7 },
  { id: 'A5', label: 'ISO A5 (14.8 × 21.0 cm)', group: 'ISO A', width: 14.8, height: 21.0 },
  { id: 'A6', label: 'ISO A6 (10.5 × 14.8 cm)', group: 'ISO A', width: 10.5, height: 14.8 },
  { id: 'A7', label: 'ISO A7 (7.4 × 10.5 cm)', group: 'ISO A', width: 7.4, height: 10.5 },
  { id: 'B3', label: 'ISO B3 (35.3 × 50.0 cm)', group: 'ISO B', width: 35.3, height: 50.0 },
  { id: 'B4', label: 'ISO B4 (25.0 × 35.3 cm)', group: 'ISO B', width: 25.0, height: 35.3 },
  { id: 'B5', label: 'ISO B5 (17.6 × 25.0 cm)', group: 'ISO B', width: 17.6, height: 25.0 },
  { id: 'C4', label: 'ISO C4 (22.9 × 32.4 cm)', group: 'ISO C', width: 22.9, height: 32.4 },
  { id: 'C5', label: 'ISO C5 (16.2 × 22.9 cm)', group: 'ISO C', width: 16.2, height: 22.9 },
  { id: 'SQ20', label: 'Square 20 × 20 cm', group: 'Common', width: 20.0, height: 20.0 },
  { id: 'SQ30', label: 'Square 30 × 30 cm', group: 'Common', width: 30.0, height: 30.0 },
  { id: 'SQ50', label: 'Square 50 × 50 cm', group: 'Common', width: 50.0, height: 50.0 },
  { id: 'LETTER', label: 'US Letter (21.59 × 27.94 cm)', group: 'Common', width: 21.59, height: 27.94 },
  { id: 'TABLOID', label: 'US Tabloid (27.94 × 43.18 cm)', group: 'Common', width: 27.94, height: 43.18 },
  { id: 'CUSTOM', label: 'Custom Size (cm)', group: 'Custom', width: null, height: null },
];

export const MAX_CANVAS_CM = 200; // Slider max: 200 cm (2 meters), numeric input allows larger
export const HARD_MAX_CANVAS_CM = 500;

export function getPresetDimensions(presetId, orientation = 'portrait') {
  const preset = PAPER_PRESETS.find((p) => p.id === presetId);
  if (!preset || preset.width === null || preset.height === null) {
    return null;
  }
  if (orientation === 'landscape') {
    return { width: preset.height, height: preset.width };
  }
  return { width: preset.width, height: preset.height };
}

export function detectPreset(widthCm, heightCm) {
  const eps = 0.05;
  for (const preset of PAPER_PRESETS) {
    if (preset.width === null) continue;
    if (Math.abs(preset.width - widthCm) < eps && Math.abs(preset.height - heightCm) < eps) {
      return { presetId: preset.id, orientation: 'portrait' };
    }
    if (Math.abs(preset.height - widthCm) < eps && Math.abs(preset.width - heightCm) < eps) {
      return { presetId: preset.id, orientation: 'landscape' };
    }
  }
  return {
    presetId: 'CUSTOM',
    orientation: widthCm > heightCm ? 'landscape' : 'portrait',
  };
}

/**
 * Parse a stroke width specification (e.g. '0.4mm', '0.4', '0.05cm', '1pt', '0.02in', '1px')
 * into millimeters. Bare numbers default to mm (standard plotter pen convention).
 */
export function parseStrokeWidthToMm(input, fallbackMm = 0.4) {
  if (typeof input === 'number' && Number.isFinite(input) && input > 0) {
    return input;
  }
  if (typeof input !== 'string') return fallbackMm;
  const trimmed = input.trim().toLowerCase();
  const match = trimmed.match(/^([0-9]*\.?[0-9]+)\s*(mm|cm|in|pt|px)?$/);
  if (!match) return fallbackMm;
  const val = parseFloat(match[1]);
  if (!Number.isFinite(val) || val <= 0) return fallbackMm;
  const unit = match[2] || 'mm';
  switch (unit) {
    case 'mm':
      return val;
    case 'cm':
      return val * 10;
    case 'in':
      return val * 25.4;
    case 'pt':
      return (val * 25.4) / 72;
    case 'px':
      return (val * 25.4) / 96;
    default:
      return val;
  }
}

export function mmToCm(mm) {
  return mm / 10;
}

export function formatCm(cm) {
  const rounded = Math.round(cm * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}` : `${rounded}`;
}
