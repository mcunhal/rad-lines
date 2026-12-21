import math from '../math';
import { createNoise2D, mulberry32 } from './noise';
import {
  pointsToPathD,
  polylineLength,
  polylineStats,
  finalizeAlgorithmItems,
} from './helpers';

export function generateFlowField(params) {
  const { width, height, quantity, seed, algoConfig, safeguard } = params;
  const cfg = algoConfig || {};

  const safeQty = Math.max(1, Math.floor(Number(quantity) || 90));
  const fieldType = cfg.fieldType || 'curl'; // 'curl' | 'noise' | 'formula'
  const seedLayout = cfg.seedLayout || 'grid'; // 'grid' | 'random' | 'ring'
  const noiseScale = Math.max(0.005, Number(cfg.noiseScale) || 0.14);
  const octaves = Math.max(1, Math.min(8, Math.floor(Number(cfg.octaves) || 2)));
  const stepSizeCm = Math.max(0.02, Number(cfg.stepSizeCm) || 0.2);
  const maxSteps = Math.max(5, Math.floor(Number(cfg.maxSteps) || 85));
  const minSpacingCm = Math.max(0, Number(cfg.minSpacingCm) || 0.28);
  const angleFormula = cfg.angleFormula || 'sin(x * 0.4) * cos(y * 0.4) * 3.14';

  const rand = mulberry32(seed || 10);
  const { fbm, curl } = createNoise2D(seed || 10);

  let compiledAngle = null;
  const errors = {};
  if (fieldType === 'formula') {
    try {
      compiledAngle = math.compile(String(angleFormula));
    } catch (e) {
      errors.rotation = e.message || String(e);
    }
  }

  const marginX = width * 0.06;
  const marginY = height * 0.06;
  const minX = marginX;
  const maxX = width - marginX;
  const minY = marginY;
  const maxY = height - marginY;

  const sampleDirection = (x, y) => {
    if (fieldType === 'curl') {
      const [vx, vy] = curl(x * noiseScale, y * noiseScale, octaves);
      const mag = Math.hypot(vx, vy);
      if (mag < 1e-7) return [1, 0];
      return [vx / mag, vy / mag];
    }
    if (fieldType === 'formula' && compiledAngle) {
      try {
        const ang = Number(
          compiledAngle.evaluate({
            x,
            y,
            w: width,
            h: height,
            cx: width / 2,
            cy: height / 2,
            r: Math.hypot(x - width / 2, y - height / 2),
            theta: Math.atan2(y - height / 2, x - width / 2),
          })
        );
        if (Number.isFinite(ang)) {
          return [Math.cos(ang), Math.sin(ang)];
        }
      } catch (e) {
        if (!errors.rotation) errors.rotation = e.message || String(e);
      }
      return [1, 0];
    }
    // Simplex/gradient FBM angle
    const ang = fbm(x * noiseScale, y * noiseScale, octaves) * Math.PI * 4;
    return [Math.cos(ang), Math.sin(ang)];
  };

  // Spatial grid for minimum streamline spacing
  const useSpacing = minSpacingCm > 0.01;
  const cell = Math.max(0.1, minSpacingCm);
  const grid = new Map();
  const minSq = minSpacingCm * minSpacingCm;

  const isOccupied = (x, y, selfPts) => {
    if (!useSpacing) return false;
    const gx = Math.floor(x / cell);
    const gy = Math.floor(y / cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const bucket = grid.get(`${gx + dx},${gy + dy}`);
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) {
          const p = bucket[k];
          const ddx = x - p[0];
          const ddy = y - p[1];
          if (ddx * ddx + ddy * ddy < minSq) return true;
        }
      }
    }
    // Also avoid tight self-looping
    if (selfPts && selfPts.length > 6) {
      for (let k = 0; k < selfPts.length - 5; k++) {
        const ddx = x - selfPts[k][0];
        const ddy = y - selfPts[k][1];
        if (ddx * ddx + ddy * ddy < minSq * 0.7) return true;
      }
    }
    return false;
  };

  const insertOccupied = (pts) => {
    if (!useSpacing) return;
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k];
      const gx = Math.floor(p[0] / cell);
      const gy = Math.floor(p[1] / cell);
      const key = `${gx},${gy}`;
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      bucket.push(p);
    }
  };

  // Build candidate seed points
  const candidates = [];
  if (seedLayout === 'ring') {
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.min(width, height) * 0.42;
    const rings = Math.max(2, Math.round(Math.sqrt(safeQty / 4)));
    for (let rIdx = 1; rIdx <= rings; rIdx++) {
      const rad = (maxR * rIdx) / rings;
      const countOnRing = Math.max(6, Math.round((safeQty * rIdx) / ((rings * (rings + 1)) / 2) * 1.4));
      for (let k = 0; k < countOnRing; k++) {
        const ang = (Math.PI * 2 * k) / countOnRing + rIdx * 0.37;
        candidates.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad]);
      }
    }
  } else if (seedLayout === 'grid') {
    const aspect = (maxX - minX) / Math.max(0.1, maxY - minY);
    const cols = Math.max(2, Math.round(Math.sqrt(safeQty * 1.6 * aspect)));
    const rows = Math.max(2, Math.round((safeQty * 1.6) / cols));
    const dx = (maxX - minX) / cols;
    const dy = (maxY - minY) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        candidates.push([
          minX + (c + 0.15 + rand() * 0.7) * dx,
          minY + (r + 0.15 + rand() * 0.7) * dy,
        ]);
      }
    }
    // Shuffle candidates for balanced center/edge density
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }
  } else {
    for (let k = 0; k < safeQty * 3; k++) {
      candidates.push([minX + rand() * (maxX - minX), minY + rand() * (maxY - minY)]);
    }
  }

  const traceHalf = (sx, sy, dirSign) => {
    const pts = [];
    let x = sx;
    let y = sy;
    const halfSteps = Math.floor(maxSteps / 2);
    for (let s = 0; s < halfSteps; s++) {
      // RK2 Midpoint integration
      const [vx1, vy1] = sampleDirection(x, y);
      const mx = x + dirSign * vx1 * stepSizeCm * 0.5;
      const my = y + dirSign * vy1 * stepSizeCm * 0.5;
      const [vx2, vy2] = sampleDirection(mx, my);
      const nx = x + dirSign * vx2 * stepSizeCm;
      const ny = y + dirSign * vy2 * stepSizeCm;
      if (nx < minX || nx > maxX || ny < minY || ny > maxY) break;
      if (isOccupied(nx, ny, pts)) break;
      x = nx;
      y = ny;
      pts.push([x, y]);
    }
    return pts;
  };

  const rawShapes = [];
  for (let c = 0; c < candidates.length && rawShapes.length < safeQty; c++) {
    if (safeguard && safeguard.shouldStop()) break;
    const [sx, sy] = candidates[c];
    if (sx < minX || sx > maxX || sy < minY || sy > maxY) continue;
    if (isOccupied(sx, sy, null)) continue;

    const backward = traceHalf(sx, sy, -1).reverse();
    const forward = traceHalf(sx, sy, 1);
    const linePts = [...backward, [sx, sy], ...forward];
    if (linePts.length < 3) continue;
    if (safeguard && (!safeguard.addItem() || !safeguard.addVertices(linePts.length))) break;

    insertOccupied(linePts);
    const stats = polylineStats(linePts);
    const len = polylineLength(linePts, false);
    const [vx0, vy0] = sampleDirection(sx, sy);
    const fieldAngleDeg = (Math.atan2(vy0, vx0) * 180) / Math.PI;
    let totalTurnDeg = 0;
    for (let k = 1; k < linePts.length - 1; k++) {
      const a1 = Math.atan2(linePts[k][1] - linePts[k - 1][1], linePts[k][0] - linePts[k - 1][0]);
      const a2 = Math.atan2(linePts[k + 1][1] - linePts[k][1], linePts[k + 1][0] - linePts[k][0]);
      let dA = a2 - a1;
      while (dA > Math.PI) dA -= Math.PI * 2;
      while (dA < -Math.PI) dA += Math.PI * 2;
      totalTurnDeg += Math.abs((dA * 180) / Math.PI);
    }
    const distCenter = Math.hypot(stats.cx - width / 2, stats.cy - height / 2);

    rawShapes.push({
      scale: len,
      radius: distCenter,
      rotation: fieldAngleDeg,
      x: stats.cx,
      y: stats.cy,
      metrics: {
        segLen: len,
        fieldAngle: fieldAngleDeg,
        curvature: totalTurnDeg,
        distCenter,
      },
      closed: false,
      points: linePts,
      pathD: pointsToPathD(linePts, false),
    });
  }

  let formulaSummary;
  if (fieldType === 'formula') {
    formulaSummary = {
      title: 'Formula Vector Flow Field (RK2 Midpoint Streamlines)',
      symbolic: [
        'θ(x, y) = f_angle(x, y),   v(x, y) = (cos θ, sin θ)',
        'p_{k+1} = p_k + Δs · v(p_k + ½·Δs·v(p_k))',
      ],
      substituted: [
        `θ(x, y) = ${angleFormula}`,
        `RK2 step Δs = ${stepSizeCm} cm,  maxSteps = ${maxSteps},  minSpacing = ${minSpacingCm} cm,  seeds = ${seedLayout} (n = ${rawShapes.length})`,
      ],
    };
  } else if (fieldType === 'curl') {
    formulaSummary = {
      title: 'Divergence-Free Curl Noise Flow Field (RK2 Streamlines)',
      symbolic: [
        'v(x, y) = normalize( ∂ψ/∂y, −∂ψ/∂x ),   ψ(x, y) = fbm_oct(s_n·x, s_n·y)',
        'p_{k+1} = p_k + Δs · v(p_k + ½·Δs·v(p_k))',
      ],
      substituted: [
        `ψ(x, y) = fbm_${octaves}(${noiseScale}·x, ${noiseScale}·y; seed=${seed})`,
        `RK2 step Δs = ${stepSizeCm} cm,  maxSteps = ${maxSteps},  minSpacing = ${minSpacingCm} cm,  seeds = ${seedLayout} (n = ${rawShapes.length})`,
      ],
    };
  } else {
    formulaSummary = {
      title: 'Simplex FBM Angle Flow Field (RK2 Streamlines)',
      symbolic: [
        'θ(x, y) = 4π · fbm_oct(s_n·x, s_n·y),   v = (cos θ, sin θ)',
        'p_{k+1} = p_k + Δs · v(p_k + ½·Δs·v(p_k))',
      ],
      substituted: [
        `θ(x, y) = 4π · fbm_${octaves}(${noiseScale}·x, ${noiseScale}·y; seed=${seed})`,
        `RK2 step Δs = ${stepSizeCm} cm,  maxSteps = ${maxSteps},  minSpacing = ${minSpacingCm} cm,  seeds = ${seedLayout} (n = ${rawShapes.length})`,
      ],
    };
  }

  const seriesDefs = [
    { key: 'segLen', label: 'Streamline Len', unit: 'cm', color: '#38bdf8', defaultSelected: true },
    { key: 'fieldAngle', label: 'Field Angle θ', unit: '°', color: '#f472b6', defaultSelected: true },
    { key: 'curvature', label: 'Total Turn', unit: '°', color: '#4ade80', defaultSelected: true },
    { key: 'distCenter', label: 'Dist Center', unit: 'cm', color: '#fbbf24', defaultSelected: true },
    { key: 'x', label: 'Mid X', unit: 'cm', color: '#a78bfa', defaultSelected: false },
    { key: 'y', label: 'Mid Y', unit: 'cm', color: '#2dd4bf', defaultSelected: false },
    { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
  ];

  return finalizeAlgorithmItems(rawShapes, params, errors, { seriesDefs, formulaSummary });
}
