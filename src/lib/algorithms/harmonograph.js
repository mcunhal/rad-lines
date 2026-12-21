import { degToRad, pointsToPathD, polylineStats, polylineLength, finalizeAlgorithmItems } from './helpers';

export const HARMONOGRAPH_PRESETS = {
  lateral: {
    label: 'Classic Lateral',
    mode: 'harmonograph',
    f1: 2.01, f2: 3.0, f3: 3.02, f4: 2.0,
    p1: 0, p2: 90, p3: 45, p4: 0,
    damping: 0.008,
    turns: 45,
  },
  rotary: {
    label: 'Rotary Swirl',
    mode: 'harmonograph',
    f1: 2.0, f2: 2.01, f3: 4.0, f4: 4.02,
    p1: 0, p2: 90, p3: 15, p4: 105,
    damping: 0.006,
    turns: 55,
  },
  octave: {
    label: '3:2 Damped Knot',
    mode: 'harmonograph',
    f1: 3.0, f2: 2.005, f3: 1.0, f4: 2.0,
    p1: 30, p2: 120, p3: 0, p4: 60,
    damping: 0.01,
    turns: 40,
  },
  spiroStar: {
    label: 'Hypotrochoid Star',
    mode: 'hypotrochoid',
    R: 7.0,
    r: 2.1,
    d: 3.8,
    turns: 21,
    damping: 0.004,
  },
  epiFlower: {
    label: 'Epitrochoid Bloom',
    mode: 'epitrochoid',
    R: 5.0,
    r: 1.3,
    d: 2.6,
    turns: 18,
    damping: 0.003,
  },
};

export function generateHarmonograph(params) {
  const { width, height, quantity, algoConfig } = params;
  const cfg = algoConfig || {};
  const mode = cfg.mode || 'harmonograph';
  const safeQty = Math.max(1, Math.min(300, Math.floor(Number(quantity) || 32)));
  const turns = Math.max(2, Math.min(150, Number(cfg.turns) || 45));
  const damping = Math.max(0, Math.min(0.1, Number(cfg.damping) || 0.008));

  const cxPaper = width / 2;
  const cyPaper = height / 2;
  const maxAmp = Math.min(width, height) * 0.42;

  const totalSamples = Math.min(14000, Math.max(1200, Math.round(turns * 140)));
  const tMax = turns * Math.PI * 2;

  const allPts = new Array(totalSamples + 1);

  if (mode === 'hypotrochoid' || mode === 'epitrochoid') {
    const R = Math.max(0.5, Number(cfg.R) || 7.0);
    const r = Math.max(0.1, Number(cfg.r) || 2.1);
    const d = Math.max(0.1, Number(cfg.d) || 3.8);
    const normMax = mode === 'hypotrochoid'
      ? Math.max(1e-4, Math.abs(R - r) + d)
      : Math.max(1e-4, R + r + d);
    const scale = maxAmp / normMax;

    for (let s = 0; s <= totalSamples; s++) {
      const th = (tMax * s) / totalSamples;
      const decay = damping > 0 ? Math.exp(-damping * th * 0.15) : 1;
      let x, y;
      if (mode === 'hypotrochoid') {
        const diff = R - r;
        const ratio = (diff / r) * th;
        x = diff * Math.cos(th) + d * Math.cos(ratio);
        y = diff * Math.sin(th) - d * Math.sin(ratio);
      } else {
        const sum = R + r;
        const ratio = (sum / r) * th;
        x = sum * Math.cos(th) - d * Math.cos(ratio);
        y = sum * Math.sin(th) - d * Math.sin(ratio);
      }
      allPts[s] = [cxPaper + x * scale * decay, cyPaper + y * scale * decay];
    }
  } else {
    const f1 = Number(cfg.f1) || 2.01;
    const f2 = Number(cfg.f2) || 3.0;
    const f3 = Number(cfg.f3) || 3.02;
    const f4 = Number(cfg.f4) || 2.0;
    const p1 = degToRad(Number(cfg.p1) || 0);
    const p2 = degToRad(Number(cfg.p2) || 90);
    const p3 = degToRad(Number(cfg.p3) || 45);
    const p4 = degToRad(Number(cfg.p4) || 0);
    const a = maxAmp * 0.5;

    for (let s = 0; s <= totalSamples; s++) {
      const t = (tMax * s) / totalSamples;
      const d1 = Math.exp(-damping * t);
      const d2 = Math.exp(-damping * 1.15 * t);
      const x = a * (Math.sin(f1 * t + p1) * d1 + Math.sin(f2 * t + p2) * d2);
      const y = a * (Math.sin(f3 * t + p3) * d1 + Math.sin(f4 * t + p4) * d2);
      allPts[s] = [cxPaper + x, cyPaper + y];
    }
  }

  // Split continuous trajectory into `quantity` overlapping-endpoint chunks
  // so multi-pen layers, step-by-step playback, and formula plots work smoothly.
  const rawShapes = [];
  for (let i = 0; i < safeQty; i++) {
    const startIdx = Math.floor((i * totalSamples) / safeQty);
    const endIdx = Math.min(totalSamples, Math.floor(((i + 1) * totalSamples) / safeQty));
    const seg = allPts.slice(startIdx, endIdx + 1);
    if (seg.length < 2) continue;

    const stats = polylineStats(seg);
    const len = polylineLength(seg, false);

    rawShapes.push({
      scale: len,
      radius: stats.radius,
      rotation: stats.angle,
      x: stats.cx,
      y: stats.cy,
      closed: false,
      points: seg,
      pathD: pointsToPathD(seg, false),
    });
  }

  return finalizeAlgorithmItems(rawShapes, params);
}
