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
    safeguard,
  } = params;

  const cfg = algoConfig || {};
  const mode = cfg.mode || 'superformula';
  const samples = Math.max(6, Math.floor(Number(cfg.samples) || 220));
  const a = Number(cfg.a) || 1;
  const b = Number(cfg.b) || 1;
  const roseP = Math.max(1, Math.floor(Number(cfg.roseP) || 5));
  const roseQ = Math.max(1, Math.floor(Number(cfg.roseQ) || 3));
  const roseOffset = Number.isFinite(Number(cfg.roseOffset)) ? Number(cfg.roseOffset) : 0.2;

  const safeQty = Math.max(1, Math.floor(Number(quantity) || 25));
  const rawShapes = [];
  const errors = {};

  const mFormulaStr = cfg.mFormula !== undefined ? String(cfg.mFormula) : '6';
  const n1FormulaStr = cfg.n1Formula !== undefined ? String(cfg.n1Formula) : '0.5 + t * 1.5';
  const n2FormulaStr = cfg.n2Formula !== undefined ? String(cfg.n2Formula) : '1.7';
  const n3FormulaStr = cfg.n3Formula !== undefined ? String(cfg.n3Formula) : '1.7';

  for (let i = 0; i < safeQty; i++) {
    if (safeguard && safeguard.shouldStop()) break;
    const t = safeQty <= 1 ? 0 : i / (safeQty - 1);
    const scope = { i, n: safeQty, t, w: width, h: height, cx: width / 2, cy: height / 2 };

    const scaleVal = evalSafe(scaleFormula, scope, i * 0.25);
    const rotVal = evalSafe(rotationFormula, scope, 0);
    const cx = evalSafe(xPositionFormula, scope, width / 2);
    const cy = evalSafe(yPositionFormula, scope, height / 2);
    const radius = Math.max(0.05, Number(minRadius) + scaleVal);
    const rotRad = degToRad((Number(minAngle) || 0) + rotVal);

    const points = [];
    let mVal = 0;
    let n1Val = 0;
    let n2Val = 0;
    let n3Val = 0;

    if (mode === 'rose') {
      const k = roseP / roseQ;
      const totalTheta = Math.PI * 2 * roseQ;
      const roseSamples = Math.max(samples, roseQ * 60);
      if (safeguard && (!safeguard.addItem() || !safeguard.addVertices(roseSamples))) break;
      for (let s = 0; s < roseSamples; s++) {
        const theta = (totalTheta * s) / roseSamples;
        const rNorm = Math.cos(k * theta) + roseOffset;
        const r = radius * rNorm;
        const ang = theta + rotRad;
        points.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
      }
    } else {
      if (safeguard && (!safeguard.addItem() || !safeguard.addVertices(samples))) break;
      mVal = evalSafe(mFormulaStr, scope, 6);
      n1Val = evalSafe(n1FormulaStr, scope, 1);
      n2Val = evalSafe(n2FormulaStr, scope, 1.7);
      n3Val = evalSafe(n3FormulaStr, scope, 1.7);

      // Normalize shape peak radius so physical cm scale stays predictable
      const rawR = new Float64Array(samples);
      let maxR = 1e-6;
      for (let s = 0; s < samples; s++) {
        const theta = (Math.PI * 2 * s) / samples;
        const rv = superformulaRadius(theta, mVal, n1Val, n2Val, n3Val, a, b);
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
      metrics: mode === 'rose'
        ? { petalRatio: roseP / roseQ }
        : { m: mVal, n1: n1Val, n2: n2Val, n3: n3Val },
      closed: true,
      points,
      pathD: pointsToPathD(points, true),
    });
  }

  const sf = String(scaleFormula || '0').trim();
  const rf = String(rotationFormula || '0').trim();
  const xf = String(xPositionFormula || 'w/2').trim();
  const yf = String(yPositionFormula || 'h/2').trim();

  const formulaSummary = mode === 'rose'
    ? {
        title: 'Rose Curve (Rhodonea) with Iterated Formulas',
        symbolic: [
          'r(θ, i) = [r_min + S(i)] · (cos((p / q)·θ) + c_off)',
          '(x, y) = (X(i) + r·cos(θ + α_0 + R(i)),  Y(i) + r·sin(θ + α_0 + R(i)))',
        ],
        substituted: [
          `r(θ, i) = [${minRadius} + (${sf})] · (cos((${roseP}/${roseQ})·θ) + ${roseOffset})`,
          `φ(i) = ${minAngle}° + (${rf})°,   center(i) = ((${xf}), (${yf}))`,
          `Domain: θ ∈ [0, ${roseQ}·2π], i ∈ [0..${safeQty - 1}], w = ${width} cm, h = ${height} cm`,
        ],
      }
    : {
        title: 'Gielis Superformula with Imposed Iteration Formulas',
        symbolic: [
          'r_raw(θ, i) = ( |cos(m(i)·θ / 4) / a|^(n2(i)) + |sin(m(i)·θ / 4) / b|^(n3(i)) )^(-1 / n1(i))',
          '(x, y) = (X(i) + [r_min + S(i)]·r̂(θ)·cos(θ + α_0 + R(i)),  Y(i) + [r_min + S(i)]·r̂(θ)·sin(θ + α_0 + R(i)))',
        ],
        substituted: [
          `r_raw(θ, i) = ( |cos((${mFormulaStr})·θ / 4) / ${a}|^(${n2FormulaStr}) + |sin((${mFormulaStr})·θ / 4) / ${b}|^(${n3FormulaStr}) )^(-1 / (${n1FormulaStr}))`,
          `R(i) = ${minRadius} + (${sf}),   φ(i) = ${minAngle}° + (${rf})°,   center(i) = ((${xf}), (${yf}))`,
          `Domain: i ∈ [0..${safeQty - 1}], t = i/${Math.max(1, safeQty - 1)}, samples = ${samples}, w = ${width} cm, h = ${height} cm`,
        ],
      };

  const seriesDefs = mode === 'rose'
    ? [
        { key: 'scale', label: 'Scale', unit: 'cm', color: '#38bdf8', defaultSelected: true },
        { key: 'radius', label: 'Radius', unit: 'cm', color: '#a78bfa', defaultSelected: true },
        { key: 'rotation', label: 'Rotation', unit: '°', color: '#f472b6', defaultSelected: true },
        { key: 'petalRatio', label: 'k = p/q', unit: '', color: '#fbbf24', defaultSelected: true },
        { key: 'x', label: 'X Pos', unit: 'cm', color: '#4ade80', defaultSelected: false },
        { key: 'y', label: 'Y Pos', unit: 'cm', color: '#2dd4bf', defaultSelected: false },
        { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
      ]
    : [
        { key: 'm', label: 'm(i) Lobes', unit: '', color: '#38bdf8', defaultSelected: true },
        { key: 'n1', label: 'n1(i)', unit: '', color: '#f472b6', defaultSelected: true },
        { key: 'n2', label: 'n2(i)', unit: '', color: '#4ade80', defaultSelected: true },
        { key: 'n3', label: 'n3(i)', unit: '', color: '#fbbf24', defaultSelected: true },
        { key: 'scale', label: 'Scale', unit: 'cm', color: '#a78bfa', defaultSelected: false },
        { key: 'rotation', label: 'Rotation', unit: '°', color: '#fb923c', defaultSelected: false },
        { key: 'radius', label: 'Radius', unit: 'cm', color: '#2dd4bf', defaultSelected: false },
        { key: 'x', label: 'X Pos', unit: 'cm', color: '#60a5fa', defaultSelected: false },
        { key: 'y', label: 'Y Pos', unit: 'cm', color: '#c084fc', defaultSelected: false },
        { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
      ];

  return finalizeAlgorithmItems(rawShapes, params, errors, { seriesDefs, formulaSummary });
}
