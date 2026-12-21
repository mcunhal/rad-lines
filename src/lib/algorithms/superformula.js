import math from '../math';
import { degToRad, pointsToPathD, finalizeAlgorithmItems } from './helpers';

export const SUPERFORMULA_PRESETS = {
  starfish: {
    label: 'Starfish',
    mode: 'superformula',
    mFormula: '5',
    n1Formula: '0.4 + t * 1.2',
    n2Formula: '1.7',
    n3Formula: '1.7',
    a: 1,
    b: 1,
  },
  lotus: {
    label: 'Lotus Bloom',
    mode: 'superformula',
    mFormula: '8',
    n1Formula: '0.8 + sin(t * pi) * 1.5',
    n2Formula: '0.6',
    n3Formula: '1.8',
    a: 1,
    b: 1,
  },
  urchin: {
    label: 'Sea Urchin',
    mode: 'superformula',
    mFormula: '12',
    n1Formula: '0.35',
    n2Formula: '1.2 + t * 2',
    n3Formula: '1.2',
    a: 1,
    b: 1,
  },
  morphing: {
    label: 'Morphing Lobes',
    mode: 'superformula',
    mFormula: '3 + floor(t * 6)',
    n1Formula: '0.6 + t * 2',
    n2Formula: '1.2',
    n3Formula: '1.2',
    a: 1,
    b: 1,
  },
  rose53: {
    label: 'Rose 5/3',
    mode: 'rose',
    roseP: 5,
    roseQ: 3,
    roseOffset: 0.25,
  },
  rose74: {
    label: 'Rose 7/4',
    mode: 'rose',
    roseP: 7,
    roseQ: 4,
    roseOffset: 0.15,
  },
};

function evalSafe(expr, scope, fallback) {
  try {
    const val = Number(math.evaluate(String(expr), scope));
    return Number.isFinite(val) ? val : fallback;
  } catch (e) {
    return fallback;
  }
}

function superformulaRadius(theta, m, n1, n2, n3, a, b) {
  const safeN1 = Math.abs(n1) < 0.05 ? 0.05 : n1;
  const safeA = Math.abs(a) < 1e-4 ? 1 : a;
  const safeB = Math.abs(b) < 1e-4 ? 1 : b;
  const t1 = Math.pow(Math.abs(Math.cos((m * theta) / 4) / safeA), n2);
  const t2 = Math.pow(Math.abs(Math.sin((m * theta) / 4) / safeB), n3);
  const sum = t1 + t2;
  if (!Number.isFinite(sum) || sum <= 1e-9) return 0;
  const r = Math.pow(sum, -1 / safeN1);
  return Number.isFinite(r) ? Math.min(r, 8) : 0;
}

export function generateSuperformula(params) {
  const {
    width,
    height,
    quantity,
    minRadius,
    minAngle,
    scaleFormula,
    rotationFormula,
    xPositionFormula,
    yPositionFormula,
    algoConfig,
  } = params;

  const cfg = algoConfig || {};
  const mode = cfg.mode || 'superformula';
  const samples = Math.max(48, Math.min(600, Math.floor(Number(cfg.samples) || 220)));
  const a = Number(cfg.a) || 1;
  const b = Number(cfg.b) || 1;
  const roseP = Math.max(1, Math.floor(Number(cfg.roseP) || 5));
  const roseQ = Math.max(1, Math.floor(Number(cfg.roseQ) || 3));
  const roseOffset = Number.isFinite(Number(cfg.roseOffset)) ? Number(cfg.roseOffset) : 0.2;

  const safeQty = Math.max(1, Math.floor(Number(quantity) || 25));
  const rawShapes = [];
  const errors = {};

  for (let i = 0; i < safeQty; i++) {
    const t = safeQty <= 1 ? 0 : i / (safeQty - 1);
    const scope = { i, n: safeQty, t, w: width, h: height, cx: width / 2, cy: height / 2 };

    const scaleVal = evalSafe(scaleFormula, scope, i * 0.25);
    const rotVal = evalSafe(rotationFormula, scope, 0);
    const cx = evalSafe(xPositionFormula, scope, width / 2);
    const cy = evalSafe(yPositionFormula, scope, height / 2);
    const radius = Math.max(0.05, Number(minRadius) + scaleVal);
    const rotRad = degToRad((Number(minAngle) || 0) + rotVal);

    const points = [];
    if (mode === 'rose') {
      const k = roseP / roseQ;
      const totalTheta = Math.PI * 2 * roseQ;
      const roseSamples = Math.min(720, Math.max(samples, roseQ * 140));
      for (let s = 0; s <= roseSamples; s++) {
        const theta = (totalTheta * s) / roseSamples;
        const rNorm = Math.cos(k * theta) + roseOffset;
        const r = radius * rNorm;
        const ang = theta + rotRad;
        points.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
      }
    } else {
      const m = evalSafe(cfg.mFormula !== undefined ? cfg.mFormula : '6', scope, 6);
      const n1 = evalSafe(cfg.n1Formula !== undefined ? cfg.n1Formula : '0.5 + t * 1.5', scope, 1);
      const n2 = evalSafe(cfg.n2Formula !== undefined ? cfg.n2Formula : '1.7', scope, 1.7);
      const n3 = evalSafe(cfg.n3Formula !== undefined ? cfg.n3Formula : '1.7', scope, 1.7);

      // Normalize shape peak radius so physical cm scale stays predictable
      const rawR = new Float64Array(samples);
      let maxR = 1e-6;
      for (let s = 0; s < samples; s++) {
        const theta = (Math.PI * 2 * s) / samples;
        const rv = superformulaRadius(theta, m, n1, n2, n3, a, b);
        rawR[s] = rv;
        if (rv > maxR) maxR = rv;
      }

      for (let s = 0; s < samples; s++) {
        const theta = (Math.PI * 2 * s) / samples;
        const r = (rawR[s] / maxR) * radius;
        const ang = theta + rotRad;
        points.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
      }
    }

    rawShapes.push({
      scale: scaleVal,
      radius,
      rotation: rotVal,
      x: cx,
      y: cy,
      closed: true,
      points,
      pathD: pointsToPathD(points, true),
    });
  }

  return finalizeAlgorithmItems(rawShapes, params, errors);
}
