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
  const { width, height, quantity, algoConfig, safeguard } = params;
  const cfg = algoConfig || {};
  const mode = cfg.mode || 'harmonograph';
  const safeQty = Math.max(1, Math.floor(Number(quantity) || 32));
  const turns = Math.max(1, Number(cfg.turns) || 45);
  const damping = Math.max(0, Number(cfg.damping) || 0.008);

  const cxPaper = width / 2;
  const cyPaper = height / 2;
  const maxAmp = Math.min(width, height) * 0.42;

  const requestedSamples = Math.max(1200, Math.round(turns * 140));
  const maxVertsAllowed = safeguard ? safeguard.maxVertices : 250000;
  let totalSamples = requestedSamples;
  if (totalSamples > maxVertsAllowed) {
    totalSamples = maxVertsAllowed;
    if (safeguard) safeguard.addVertices(maxVertsAllowed);
  } else if (safeguard) {
    safeguard.addVertices(totalSamples);
  }
  const tMax = turns * Math.PI * 2;

  const allPts = new Array(totalSamples + 1);

  const f1 = Number(cfg.f1) || 2.01;
  const f2 = Number(cfg.f2) || 3.0;
  const f3 = Number(cfg.f3) || 3.02;
  const f4 = Number(cfg.f4) || 2.0;
  const p1Deg = Number(cfg.p1) || 0;
  const p2Deg = Number(cfg.p2) || 90;
  const p3Deg = Number(cfg.p3) || 45;
  const p4Deg = Number(cfg.p4) || 0;
  const R = Math.max(0.5, Number(cfg.R) || 7.0);
  const r = Math.max(0.1, Number(cfg.r) || 2.1);
  const d = Math.max(0.1, Number(cfg.d) || 3.8);

  if (mode === 'hypotrochoid' || mode === 'epitrochoid') {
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
    const p1 = degToRad(p1Deg);
    const p2 = degToRad(p2Deg);
    const p3 = degToRad(p3Deg);
    const p4 = degToRad(p4Deg);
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
    const tMid = (((startIdx + endIdx) * 0.5) / totalSamples) * tMax;
    const envRate = mode === 'harmonograph' ? damping : damping * 0.15;
    const envelope = Math.exp(-envRate * tMid);
    let peakR = 0;
    for (let k = 0; k < seg.length; k++) {
      const dist = Math.hypot(seg[k][0] - cxPaper, seg[k][1] - cyPaper);
      if (dist > peakR) peakR = dist;
    }

    rawShapes.push({
      scale: len,
      radius: peakR,
      rotation: stats.angle,
      x: stats.cx,
      y: stats.cy,
      metrics: {
        envelope,
        amp: peakR,
        segLen: len,
        angle: stats.angle,
      },
      closed: false,
      points: seg,
      pathD: pointsToPathD(seg, false),
    });
  }

  const ampCm = (maxAmp * 0.5).toFixed(2);
  let formulaSummary;
  if (mode === 'hypotrochoid') {
    const diff = (R - r).toFixed(2);
    const ratio = ((R - r) / r).toFixed(3);
    formulaSummary = {
      title: 'Hypotrochoid (Spirograph) Parametric Equations',
      symbolic: [
        'x(θ) = c_x + s·e^(-0.15·d_amp·θ)·[(R − r)cos(θ) + d·cos(((R − r)/r)·θ)]',
        'y(θ) = c_y + s·e^(-0.15·d_amp·θ)·[(R − r)sin(θ) − d·sin(((R − r)/r)·θ)]',
      ],
      substituted: [
        `x(θ) = ${cxPaper.toFixed(2)} + s·e^(-${(damping * 0.15).toFixed(4)}θ)·[${diff}·cos(θ) + ${d}·cos(${ratio}·θ)]`,
        `y(θ) = ${cyPaper.toFixed(2)} + s·e^(-${(damping * 0.15).toFixed(4)}θ)·[${diff}·sin(θ) − ${d}·sin(${ratio}·θ)]`,
        `Params: R = ${R}, r = ${r}, d = ${d}, turns = ${turns}, damping = ${damping}, chunks = ${safeQty}`,
      ],
    };
  } else if (mode === 'epitrochoid') {
    const sum = (R + r).toFixed(2);
    const ratio = ((R + r) / r).toFixed(3);
    formulaSummary = {
      title: 'Epitrochoid Parametric Equations',
      symbolic: [
        'x(θ) = c_x + s·e^(-0.15·d_amp·θ)·[(R + r)cos(θ) − d·cos(((R + r)/r)·θ)]',
        'y(θ) = c_y + s·e^(-0.15·d_amp·θ)·[(R + r)sin(θ) − d·sin(((R + r)/r)·θ)]',
      ],
      substituted: [
        `x(θ) = ${cxPaper.toFixed(2)} + s·e^(-${(damping * 0.15).toFixed(4)}θ)·[${sum}·cos(θ) − ${d}·cos(${ratio}·θ)]`,
        `y(θ) = ${cyPaper.toFixed(2)} + s·e^(-${(damping * 0.15).toFixed(4)}θ)·[${sum}·sin(θ) − ${d}·sin(${ratio}·θ)]`,
        `Params: R = ${R}, r = ${r}, d = ${d}, turns = ${turns}, damping = ${damping}, chunks = ${safeQty}`,
      ],
    };
  } else {
    formulaSummary = {
      title: '4-Pendulum Damped Harmonograph',
      symbolic: [
        'x(t) = c_x + A·[sin(f1·t + p1)·e^(-d·t) + sin(f2·t + p2)·e^(-1.15·d·t)]',
        'y(t) = c_y + A·[sin(f3·t + p3)·e^(-d·t) + sin(f4·t + p4)·e^(-1.15·d·t)]',
      ],
      substituted: [
        `x(t) = ${cxPaper.toFixed(2)} + ${ampCm}·[sin(${f1}t + ${p1Deg}°)·e^(-${damping}t) + sin(${f2}t + ${p2Deg}°)·e^(-${(damping * 1.15).toFixed(4)}t)]`,
        `y(t) = ${cyPaper.toFixed(2)} + ${ampCm}·[sin(${f3}t + ${p3Deg}°)·e^(-${damping}t) + sin(${f4}t + ${p4Deg}°)·e^(-${(damping * 1.15).toFixed(4)}t)]`,
        `Domain: t ∈ [0, ${turns}·2π], chunks = ${safeQty}, A = ${ampCm} cm`,
      ],
    };
  }

  const seriesDefs = [
    { key: 'envelope', label: 'Damping e^(-dt)', unit: '', color: '#38bdf8', defaultSelected: true },
    { key: 'amp', label: 'Peak Radius', unit: 'cm', color: '#f472b6', defaultSelected: true },
    { key: 'segLen', label: 'Arc Length', unit: 'cm', color: '#4ade80', defaultSelected: true },
    { key: 'x', label: 'Mean X', unit: 'cm', color: '#fbbf24', defaultSelected: true },
    { key: 'y', label: 'Mean Y', unit: 'cm', color: '#a78bfa', defaultSelected: false },
    { key: 'angle', label: 'Heading', unit: '°', color: '#2dd4bf', defaultSelected: false },
    { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
  ];

  return finalizeAlgorithmItems(rawShapes, params, {}, { seriesDefs, formulaSummary });
}
