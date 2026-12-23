import queryState from 'query-state';
import { detectPreset, parseStrokeWidthToMm } from './lib/paperSizes';
import { PEN_PALETTE_PRESETS } from './lib/pens';
import { createDefaultAlgoConfigs } from './lib/algorithms';
import { createDefaultGridConfig } from './lib/parameterGrid';

export const qs = queryState({}, { useSearch: true });

const currentStateFromQuery = qs.get();

export const defaultScaleFormula = 'i * 0.25';
export const defaultRotationFormula = '10*sin(i/2)';
export const defaultXPositionFormula = 'w/2';
export const defaultYPositionFormula = 'h/2';
export const defaultPenFormula = 'mod(i, p) + 1';

const icon = (iconName, width = '22', height = '22') => ({ icon: iconName, width, height });

function parseInitialPens(queryObj) {
  if (queryObj.pens) {
    try {
      const parsed = JSON.parse(queryObj.pens);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((p, idx) => ({
          id: p.id || `pen-${idx + 1}`,
          name: p.name || `Pen ${idx + 1}`,
          color: p.color || '#000000',
          widthMm: Number.isFinite(Number(p.widthMm)) && Number(p.widthMm) > 0 ? Number(p.widthMm) : 0.4,
          visible: p.visible !== false,
          range: p.range || '',
        }));
      }
    } catch (e) {
      // Fall back to default
    }
  }
  const color = queryObj.scolor || '#111111';
  const widthMm = queryObj.swidth !== undefined ? parseStrokeWidthToMm(String(queryObj.swidth), 0.4) : 0.4;
  return [
    {
      ...PEN_PALETTE_PRESETS.single[0],
      color,
      widthMm,
    },
  ];
}

// Paper dimensions in real centimeters (default: ISO A4 Portrait 21.0 x 29.7 cm)
const rawW = Number(currentStateFromQuery.pwidth);
const rawH = Number(currentStateFromQuery.pheight);
// Handle legacy pixel query params (e.g. > 500) gracefully by keeping cm defaults if unitless legacy
const initialWidthCm = Number.isFinite(rawW) && rawW > 0 && rawW <= 500 ? rawW : 21.0;
const initialHeightCm = Number.isFinite(rawH) && rawH > 0 && rawH <= 500 ? rawH : 29.7;
const detectedPaper = detectPreset(initialWidthCm, initialHeightCm);

export const appState = {
  algorithm: currentStateFromQuery.alg || 'rad-lines',
  algoConfigs: createDefaultAlgoConfigs(),
  parameterGrid: {
    ...createDefaultGridConfig(),
    enabled: Boolean(currentStateFromQuery.grid) || false,
  },
  occlusion: {
    enabled: Boolean(currentStateFromQuery.occ) || false,
    order: currentStateFromQuery.occOrder || 'firstOnTop',
  },
  scaleFormula: currentStateFromQuery.sf || defaultScaleFormula,
  rotationFormula: currentStateFromQuery.rf || defaultRotationFormula,
  customPath: currentStateFromQuery.customPath || '',
  xPositionFormula:
    currentStateFromQuery.xpos !== undefined
      ? String(currentStateFromQuery.xpos)
      : defaultXPositionFormula,
  yPositionFormula:
    currentStateFromQuery.ypos !== undefined
      ? String(currentStateFromQuery.ypos)
      : defaultYPositionFormula,
  paper: {
    preset: currentStateFromQuery.preset || detectedPaper.presetId,
    orientation: currentStateFromQuery.orient || detectedPaper.orientation,
    width: initialWidthCm,
    height: initialHeightCm,
    color: currentStateFromQuery.pcolor || null,
    showGrid: false,
  },
  seed: {
    value: Number(currentStateFromQuery.seed) || 10,
  },
  angle: {
    leftIcon: icon('angle-short'),
    rightIcon: icon('angle-wide'),
    min: currentStateFromQuery.mina !== undefined ? Number(currentStateFromQuery.mina) : 0,
    max: currentStateFromQuery.maxa !== undefined ? Number(currentStateFromQuery.maxa) : 360,
  },
  sides: {
    leftIcon: icon('triangle-large'),
    rightIcon: icon('hexagon'),
    value: Number(currentStateFromQuery.sd) || 5,
  },
  quantity: {
    leftIcon: icon('square'),
    rightIcon: icon('squares'),
    value: Number(currentStateFromQuery.qt) || 25,
  },
  randomize: {
    value: Boolean(currentStateFromQuery.rd) || false,
  },
  roundness: {
    leftIcon: icon('line-sharp'),
    rightIcon: icon('line-curve'),
    value: currentStateFromQuery.rn !== undefined ? Number(currentStateFromQuery.rn) : 0.8,
    enabled: true,
  },
  radius: {
    leftIcon: icon('triangle'),
    rightIcon: icon('triangle-large'),
    min: currentStateFromQuery.minrd !== undefined ? Number(currentStateFromQuery.minrd) : 1.0,
    max: currentStateFromQuery.maxrd !== undefined ? Number(currentStateFromQuery.maxrd) : 2.5,
  },
  fill: {
    enabled: Boolean(currentStateFromQuery.fe) || false,
    startColor: currentStateFromQuery.fsc || '#ff0000',
    endColor: currentStateFromQuery.fec || '#0000ff',
  },
  pens: parseInitialPens(currentStateFromQuery),
  penMode: currentStateFromQuery.pmode || 'cycle',
  penStep: Number(currentStateFromQuery.pstep) || 1,
  penFormula: currentStateFromQuery.pformula || defaultPenFormula,
  playback: {
    fps: 10,
    loop: true,
    stepMode: 'cumulative', // 'cumulative' | 'single'
    highlightLatest: true,
    showFormulaPlots: typeof window === 'undefined' ? true : window.innerWidth > 820,
  },
  curve: {
    selected: currentStateFromQuery.cv || 'curveCardinalClosed',
    options: [
      { text: 'curveBasis', value: 'curveBasis' },
      { text: 'curveBasisClosed', value: 'curveBasisClosed' },
      { text: 'curveBasisOpen', value: 'curveBasisOpen' },
      { text: 'curveBumpX', value: 'curveBumpX' },
      { text: 'curveBumpY', value: 'curveBumpY' },
      { text: 'curveBundle', value: 'curveBundle' },
      { text: 'curveCardinal', value: 'curveCardinal' },
      { text: 'curveCardinalClosed', value: 'curveCardinalClosed' },
      { text: 'curveCardinalOpen', value: 'curveCardinalOpen' },
      { text: 'curveCatmullRom', value: 'curveCatmullRom' },
      { text: 'curveCatmullRomClosed', value: 'curveCatmullRomClosed' },
      { text: 'curveCatmullRomOpen', value: 'curveCatmullRomOpen' },
      { text: 'curveLinear', value: 'curveLinear' },
      { text: 'curveLinearClosed', value: 'curveLinearClosed' },
      { text: 'curveMonotoneX', value: 'curveMonotoneX' },
      { text: 'curveMonotoneY', value: 'curveMonotoneY' },
      { text: 'curveNatural', value: 'curveNatural' },
      { text: 'curveStep', value: 'curveStep' },
      { text: 'curveStepAfter', value: 'curveStepAfter' },
      { text: 'curveStepBefore', value: 'curveStepBefore' },
    ],
  },
};
