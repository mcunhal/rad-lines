import math from '../math';
import { mulberry32 } from './noise';
import {
  polylineLength,
  polylineStats,
  finalizeAlgorithmItems,
} from './helpers';

export const FLOW_LINES_PRESETS = {
  classic: {
    label: 'Classic Swirl',
    xFormula: 'cos(cos(y) - x * y)',
    yFormula: 'x',
    bound: 5,
    dSep: 0.35,
    dTestRatio: 0.55,
    timeStep: 0.05,
    maxSteps: 350,
    simplification: 0.03,
  },
  dipole: {
    label: 'Dipole Vortex',
    xFormula: 'sin(y) - 0.2 * x',
    yFormula: 'cos(x) - 0.2 * y',
    bound: 5,
    dSep: 0.35,
    dTestRatio: 0.55,
    timeStep: 0.06,
    maxSteps: 350,
    simplification: 0.03,
  },
  saddle: {
    label: 'Saddle & Rings',
    xFormula: 'sin(x * y * 0.5)',
    yFormula: 'cos(x - y)',
    bound: 4.5,
    dSep: 0.32,
    dTestRatio: 0.55,
    timeStep: 0.05,
    maxSteps: 350,
    simplification: 0.03,
  },
  lattice: {
    label: 'Harmonic Lattice',
    xFormula: 'sin(y * 1.6) + cos(x)',
    yFormula: 'cos(x * 1.6) - sin(y)',
    bound: 5,
    dSep: 0.35,
    dTestRatio: 0.55,
    timeStep: 0.05,
    maxSteps: 320,
    simplification: 0.03,
  },
  spiral: {
    label: 'Spiral Sink',
    xFormula: '-y - 0.15 * x',
    yFormula: 'x - 0.15 * y',
    bound: 5,
    dSep: 0.4,
    dTestRatio: 0.55,
    timeStep: 0.06,
    maxSteps: 450,
    simplification: 0.03,
  },
};

/**
 * Probabilistic vector-field formula generator inspired by msurguy/flow-lines.
 */
export function generateRandomFlowFormula() {
  const baseProb = 10;
  const weights = {
    POINT: baseProb,
    LENGTH: baseProb * 0.45,
    TRIG: baseProb * 0.9,
    ARITH: baseProb * 0.55,
    MINMAX: baseProb * 0.25,
    SIGN: baseProb * 0.08,
  };

  const nodes = [
    { cls: 'POINT', arity: 0, render: () => 'x' },
    { cls: 'POINT', arity: 0, render: () => 'y' },
    { cls: 'LENGTH', arity: 0, render: () => 'sqrt(x*x + y*y)' },
    { cls: 'TRIG', arity: 1, render: (a) => `sin(${a})` },
    { cls: 'TRIG', arity: 1, render: (a) => `cos(${a})` },
    { cls: 'ARITH', arity: 2, render: (a, b) => `(${a} + ${b})` },
    { cls: 'ARITH', arity: 2, render: (a, b) => `(${a} - ${b})` },
    { cls: 'ARITH', arity: 2, render: (a, b) => `(${a} * ${b})` },
    { cls: 'MINMAX', arity: 2, render: (a, b) => (a === b ? a : `min(${a}, ${b})`) },
    { cls: 'MINMAX', arity: 2, render: (a, b) => (a === b ? a : `max(${a}, ${b})`) },
    { cls: 'SIGN', arity: 1, render: (a) => `abs(${a})` },
  ];

  const pick = (depth) => {
    if (depth >= 4) {
      return Math.random() < 0.5 ? 'x' : 'y';
    }
    let total = 0;
    for (const n of nodes) total += weights[n.cls];
    let r = Math.random() * total;
    let chosen = nodes[0];
    for (const n of nodes) {
      r -= weights[n.cls];
      if (r <= 0) {
        chosen = n;
        break;
      }
    }
    if (chosen.arity === 0) return chosen.render();
    const prev = weights[chosen.cls];
    weights[chosen.cls] *= 0.28;
    const out = chosen.arity === 1
      ? chosen.render(pick(depth + 1))
      : chosen.render(pick(depth + 1), pick(depth + 1));
    weights[chosen.cls] = prev;
    return out;
  };

  return pick(0);
}

// Ramer-Douglas-Peucker polyline simplification in cm
function simplifyPolyline(pts, tol) {
  if (!pts || pts.length <= 2 || tol <= 1e-6) return pts;
  const tolSq = tol * tol;

  const sqSegDist = (p, a, b) => {
    let x = a[0];
    let y = a[1];
    let dx = b[0] - x;
    let dy = b[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) {
        x = b[0];
        y = b[1];
      } else if (t > 0) {
        x += dx * t;
        y += dy * t;
      }
    }
    dx = p[0] - x;
    dy = p[1] - y;
    return dx * dx + dy * dy;
  };

  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop();
    let maxDistSq = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const dSq = sqSegDist(pts[i], pts[first], pts[last]);
      if (dSq > maxDistSq) {
        maxDistSq = dSq;
        index = i;
      }
    }
    if (maxDistSq > tolSq && index !== -1) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }

  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

export function generateFlowLines(params) {
  const { width, height, seed, algoConfig, safeguard } = params;
  const cfg = algoConfig || {};
  const preset = FLOW_LINES_PRESETS[cfg.preset] || FLOW_LINES_PRESETS.classic;

  const xFormula = cfg.xFormula !== undefined ? String(cfg.xFormula) : preset.xFormula;
  const yFormula = cfg.yFormula !== undefined ? String(cfg.yFormula) : preset.yFormula;
  const bound = Math.max(0.5, Number(cfg.bound) || preset.bound);
  const dSep = Math.max(0.03, Number(cfg.dSep) || preset.dSep);
  const dTestRatio = Math.max(0.15, Math.min(0.98, Number(cfg.dTestRatio) || preset.dTestRatio));
  const dTest = dSep * dTestRatio;
  const timeStep = Math.max(0.005, Number(cfg.timeStep) || preset.timeStep);
  const maxSteps = Math.max(10, Math.floor(Number(cfg.maxSteps) || preset.maxSteps));
  const simplification = Math.max(0, Number(cfg.simplification) ?? preset.simplification);

  const errors = {};
  let vxCompiled = null;
  let vyCompiled = null;
  try {
    vxCompiled = math.compile(xFormula || '1');
  } catch (e) {
    errors.x = e.message || String(e);
  }
  try {
    vyCompiled = math.compile(yFormula || '0');
  } catch (e) {
    errors.y = e.message || String(e);
  }

  if (!vxCompiled || !vyCompiled) {
    return finalizeAlgorithmItems([], params, errors);
  }

  // Match mathematical domain aspect ratio to the physical paper
  const margin = Math.min(width, height) * 0.06;
  const availW = width - 2 * margin;
  const availH = height - 2 * margin;
  const aspect = availW / Math.max(0.1, availH);
  const halfX = aspect >= 1 ? bound * aspect : bound;
  const halfY = aspect >= 1 ? bound : bound / Math.max(0.1, aspect);

  const minX = -halfX;
  const maxX = halfX;
  const minY = -halfY;
  const maxY = halfY;

  const evalField = (x, y) => {
    try {
      const scope = { x, y, r: Math.hypot(x, y), theta: Math.atan2(y, x) };
      const vx = Number(vxCompiled.evaluate(scope));
      const vy = Number(vyCompiled.evaluate(scope));
      if (!Number.isFinite(vx) || !Number.isFinite(vy)) return null;
      return [vx, vy];
    } catch (e) {
      if (!errors.x) errors.x = e.message || String(e);
      return null;
    }
  };

  // Spatial grid of cell size dSep for Jobard-Lefer fast collision tests
  const cellSize = dSep;
  const grid = new Map();
  const dSepSq = dSep * dSep;
  const dTestSq = dTest * dTest;

  const isTooClose = (x, y, threshSq) => {
    const gx = Math.floor((x - minX) / cellSize);
    const gy = Math.floor((y - minY) / cellSize);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const bucket = grid.get(`${gx + dx},${gy + dy}`);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const p = bucket[i];
          const ddx = x - p[0];
          const ddy = y - p[1];
          if (ddx * ddx + ddy * ddy < threshSq) return true;
        }
      }
    }
    return false;
  };

  const insertSample = (x, y) => {
    const gx = Math.floor((x - minX) / cellSize);
    const gy = Math.floor((y - minY) / cellSize);
    const key = `${gx},${gy}`;
    let bucket = grid.get(key);
    if (!bucket) {
      bucket = [];
      grid.set(key, bucket);
    }
    bucket.push([x, y]);
  };

  const traceHalf = (sx, sy, sign) => {
    const pts = [];
    let x = sx;
    let y = sy;
    let speedSum = 0;
    const halfLimit = Math.ceil(maxSteps / 2);

    for (let step = 0; step < halfLimit; step++) {
      if (safeguard && safeguard.shouldStop()) break;
      const v1 = evalField(x, y);
      if (!v1) break;
      const mag1 = Math.hypot(v1[0], v1[1]);
      if (mag1 < 1e-6) break;
      const ux1 = (v1[0] / mag1) * sign;
      const uy1 = (v1[1] / mag1) * sign;

      const mx = x + ux1 * timeStep * 0.5;
      const my = y + uy1 * timeStep * 0.5;
      const v2 = evalField(mx, my);
      if (!v2) break;
      const mag2 = Math.hypot(v2[0], v2[1]);
      if (mag2 < 1e-6) break;
      const ux2 = (v2[0] / mag2) * sign;
      const uy2 = (v2[1] / mag2) * sign;

      const nx = x + ux2 * timeStep;
      const ny = y + uy2 * timeStep;

      if (nx < minX || nx > maxX || ny < minY || ny > maxY) break;
      if (isTooClose(nx, ny, dTestSq)) break;

      // Avoid tight self-looping
      let selfHit = false;
      if (pts.length > 8) {
        for (let k = 0; k < pts.length - 6; k++) {
          const ddx = nx - pts[k][0];
          const ddy = ny - pts[k][1];
          if (ddx * ddx + ddy * ddy < dTestSq * 0.85) {
            selfHit = true;
            break;
          }
        }
      }
      if (selfHit) break;

      x = nx;
      y = ny;
      pts.push([x, y]);
      speedSum += mag2;
    }

    return { pts, speedSum };
  };

  const rand = mulberry32(seed || 10);
  const streamlines = [];
  const queue = [];

  const trySpawn = (sx, sy) => {
    if (safeguard && safeguard.shouldStop()) return false;
    if (sx < minX || sx > maxX || sy < minY || sy > maxY) return false;
    if (isTooClose(sx, sy, dSepSq)) return false;

    const back = traceHalf(sx, sy, -1);
    const fwd = traceHalf(sx, sy, 1);
    const combined = [...back.pts.reverse(), [sx, sy], ...fwd.pts];
    if (combined.length < 3) return false;

    if (safeguard) {
      if (!safeguard.addItem()) return false;
      if (!safeguard.addVertices(combined.length)) return false;
    }

    for (let k = 0; k < combined.length; k++) {
      insertSample(combined[k][0], combined[k][1]);
    }
    const meanSpeed = (back.speedSum + fwd.speedSum) / Math.max(1, combined.length - 1);
    const entry = { pts: combined, meanSpeed };
    streamlines.push(entry);
    queue.push(entry);
    return true;
  };

  // Initial seed near center + fallback grid seeds in case center is a singular point
  trySpawn((rand() - 0.5) * dSep, (rand() - 0.5) * dSep);
  if (streamlines.length === 0) {
    for (let tries = 0; tries < 25 && streamlines.length === 0; tries++) {
      trySpawn(minX + rand() * (maxX - minX), minY + rand() * (maxY - minY));
    }
  }

  // Jobard-Lefer BFS: seed new streamlines perpendicular at distance dSep along existing lines
  const stride = Math.max(1, Math.round(dSep / Math.max(0.01, timeStep)));
  let qIdx = 0;
  while (qIdx < queue.length) {
    if (safeguard && safeguard.shouldStop()) break;
    const { pts } = queue[qIdx++];
    for (let k = 0; k < pts.length - 1; k += stride) {
      if (safeguard && safeguard.shouldStop()) break;
      const p0 = pts[k];
      const p1 = pts[Math.min(pts.length - 1, k + 1)];
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      // Normal vector perpendicular to streamline
      const nx = -dy / len;
      const ny = dx / len;
      const offset = dSep * 1.02;
      trySpawn(p0[0] + nx * offset, p0[1] + ny * offset);
      trySpawn(p0[0] - nx * offset, p0[1] - ny * offset);
    }
  }

  // Fill any disconnected regions (e.g. separate vortices/basins) with a sparse jittered pass
  const fillCols = Math.min(36, Math.max(4, Math.floor((maxX - minX) / (dSep * 1.4))));
  const fillRows = Math.min(36, Math.max(4, Math.floor((maxY - minY) / (dSep * 1.4))));
  for (let r = 0; r < fillRows; r++) {
    if (safeguard && safeguard.shouldStop()) break;
    for (let c = 0; c < fillCols; c++) {
      if (safeguard && safeguard.shouldStop()) break;
      const sx = minX + ((c + 0.5) / fillCols) * (maxX - minX);
      const sy = minY + ((r + 0.5) / fillRows) * (maxY - minY);
      trySpawn(sx, sy);
    }
  }

  // Map mathematical coordinates [minX..maxX, minY..maxY] -> physical paper cm
  const scaleX = availW / Math.max(1e-6, maxX - minX);
  const scaleY = availH / Math.max(1e-6, maxY - minY);
  const rawShapes = [];
  const cxP = width / 2;
  const cyP = height / 2;

  for (const sl of streamlines) {
    let mapped = sl.pts.map(([mx, my]) => [
      margin + (mx - minX) * scaleX,
      margin + (maxY - my) * scaleY, // mathematical +Y points upward
    ]);
    if (simplification > 0) {
      mapped = simplifyPolyline(mapped, simplification);
    }
    if (mapped.length < 2) continue;

    const stats = polylineStats(mapped);
    const len = polylineLength(mapped, false);
    const distCenter = Math.hypot(stats.cx - cxP, stats.cy - cyP);

    rawShapes.push({
      scale: len,
      radius: distCenter,
      rotation: stats.angle,
      x: stats.cx,
      y: stats.cy,
      metrics: {
        segLen: len,
        meanSpeed: sl.meanSpeed,
        meanAngle: stats.angle,
        distCenter,
      },
      closed: false,
      points: mapped,
    });
  }

  const seriesDefs = [
    { key: 'segLen', label: 'Streamline Len', unit: 'cm', color: '#38bdf8', defaultSelected: true },
    { key: 'meanSpeed', label: 'Field Speed |v|', unit: '', color: '#f472b6', defaultSelected: true },
    { key: 'meanAngle', label: 'Mean Heading', unit: '°', color: '#4ade80', defaultSelected: true },
    { key: 'distCenter', label: 'Dist Center', unit: 'cm', color: '#fbbf24', defaultSelected: true },
    { key: 'x', label: 'Mid X', unit: 'cm', color: '#a78bfa', defaultSelected: false },
    { key: 'y', label: 'Mid Y', unit: 'cm', color: '#2dd4bf', defaultSelected: false },
    { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
  ];

  return finalizeAlgorithmItems(rawShapes, params, errors, { seriesDefs });
}
