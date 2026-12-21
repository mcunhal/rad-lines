import math from '../math';
import { createNoise2D, mulberry32 } from './noise';
import {
  pointsToPathD,
  polylineLength,
  polylineStats,
  finalizeAlgorithmItems,
} from './helpers';

export function generateFlowField(params) {
  const { width, height, quantity, seed, algoConfig } = params;
  const cfg = algoConfig || {};

  const safeQty = Math.max(5, Math.min(300, Math.floor(Number(quantity) || 90)));
  const fieldType = cfg.fieldType || 'curl'; // 'curl' | 'noise' | 'formula'
  const seedLayout = cfg.seedLayout || 'grid'; // 'grid' | 'random' | 'ring'
  const noiseScale = Math.max(0.02, Math.min(2, Number(cfg.noiseScale) || 0.14));
  const octaves = Math.max(1, Math.min(5, Math.floor(Number(cfg.octaves) || 2)));
  const stepSizeCm = Math.max(0.05, Math.min(1.5, Number(cfg.stepSizeCm) || 0.2));
  const maxSteps = Math.max(10, Math.min(250, Math.floor(Number(cfg.maxSteps) || 85)));
  const minSpacingCm = Math.max(0, Math.min(3, Number(cfg.minSpacingCm) || 0.28));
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
    const [sx, sy] = candidates[c];
    if (sx < minX || sx > maxX || sy < minY || sy > maxY) continue;
    if (isOccupied(sx, sy, null)) continue;

    const backward = traceHalf(sx, sy, -1).reverse();
    const forward = traceHalf(sx, sy, 1);
    const linePts = [...backward, [sx, sy], ...forward];
    if (linePts.length < 3) continue;

    insertOccupied(linePts);
    const stats = polylineStats(linePts);
    const len = polylineLength(linePts, false);

    rawShapes.push({
      scale: len,
      radius: Math.hypot(stats.cx - width / 2, stats.cy - height / 2),
      rotation: stats.angle,
      x: stats.cx,
      y: stats.cy,
      closed: false,
      points: linePts,
      pathD: pointsToPathD(linePts, false),
    });
  }

  return finalizeAlgorithmItems(rawShapes, params, errors);
}
