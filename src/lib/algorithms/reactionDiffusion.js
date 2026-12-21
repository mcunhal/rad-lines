import { contours } from 'd3';
import { mulberry32 } from './noise';
import {
  chaikinSmooth,
  pointsToPathD,
  polylineLength,
  polylineStats,
  finalizeAlgorithmItems,
} from './helpers';

export const RD_PRESETS = {
  coral: { label: 'Coral Labyrinth', feed: 0.0545, kill: 0.062, steps: 2200 },
  mitosis: { label: 'Mitosis Cells', feed: 0.0367, kill: 0.0649, steps: 2400 },
  maze: { label: 'Fingerprint Maze', feed: 0.029, kill: 0.057, steps: 2200 },
  worms: { label: 'Worms & Spots', feed: 0.078, kill: 0.061, steps: 2000 },
  solitons: { label: 'Solitons', feed: 0.03, kill: 0.06, steps: 2400 },
};

let cachedSimKey = '';
let cachedField = null;

function runGrayScott({ gridW, gridH, feed, kill, steps, seed, safeguard }) {
  const key = `${gridW}x${gridH}:${feed}:${kill}:${steps}:${seed}`;
  if (key === cachedSimKey && cachedField) {
    return cachedField;
  }

  const size = gridW * gridH;
  let u = new Float32Array(size).fill(1);
  let v = new Float32Array(size).fill(0);
  let uNext = new Float32Array(size);
  let vNext = new Float32Array(size);

  const rand = mulberry32(seed || 10);

  // Seed several organic patches of chemical V near center & distributed across canvas
  const patchCount = Math.max(8, Math.floor((gridW * gridH) / 700));
  for (let p = 0; p < patchCount; p++) {
    const px = Math.floor((0.15 + rand() * 0.7) * gridW);
    const py = Math.floor((0.15 + rand() * 0.7) * gridH);
    const r = 2 + Math.floor(rand() * 3);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const x = (px + dx + gridW) % gridW;
        const y = (py + dy + gridH) % gridH;
        const idx = y * gridW + x;
        u[idx] = 0.5 + (rand() - 0.5) * 0.1;
        v[idx] = 0.25 + (rand() - 0.5) * 0.1;
      }
    }
  }

  const dU = 1.0;
  const dV = 0.5;
  const dt = 1.0;
  let completedAll = true;

  for (let step = 0; step < steps; step++) {
    if (safeguard && (step & 31) === 0 && safeguard.shouldStop(true)) {
      completedAll = false;
      break;
    }
    for (let y = 0; y < gridH; y++) {
      const yUp = (y === 0 ? gridH - 1 : y - 1) * gridW;
      const yMid = y * gridW;
      const yDn = (y === gridH - 1 ? 0 : y + 1) * gridW;

      for (let x = 0; x < gridW; x++) {
        const xL = x === 0 ? gridW - 1 : x - 1;
        const xR = x === gridW - 1 ? 0 : x + 1;
        const idx = yMid + x;

        const uc = u[idx];
        const vc = v[idx];

        const lapU =
          0.2 * (u[yMid + xL] + u[yMid + xR] + u[yUp + x] + u[yDn + x]) +
          0.05 * (u[yUp + xL] + u[yUp + xR] + u[yDn + xL] + u[yDn + xR]) -
          uc;

        const lapV =
          0.2 * (v[yMid + xL] + v[yMid + xR] + v[yUp + x] + v[yDn + x]) +
          0.05 * (v[yUp + xL] + v[yUp + xR] + v[yDn + xL] + v[yDn + xR]) -
          vc;

        const uvv = uc * vc * vc;
        let nu = uc + (dU * lapU - uvv + feed * (1 - uc)) * dt;
        let nv = vc + (dV * lapV + uvv - (feed + kill) * vc) * dt;

        if (nu < 0) nu = 0;
        else if (nu > 1) nu = 1;
        if (nv < 0) nv = 0;
        else if (nv > 1) nv = 1;

        uNext[idx] = nu;
        vNext[idx] = nv;
      }
    }
    const tmpU = u; u = uNext; uNext = tmpU;
    const tmpV = v; v = vNext; vNext = tmpV;
  }

  if (completedAll) {
    cachedSimKey = key;
    cachedField = v;
  }
  return v;
}

export function generateReactionDiffusion(params) {
  const { width, height, seed, algoConfig, safeguard } = params;
  const cfg = algoConfig || {};
  const preset = RD_PRESETS[cfg.preset] || RD_PRESETS.coral;

  const feed = Number.isFinite(Number(cfg.feed)) ? Number(cfg.feed) : preset.feed;
  const kill = Number.isFinite(Number(cfg.kill)) ? Number(cfg.kill) : preset.kill;
  const steps = Math.max(100, Math.floor(Number(cfg.steps) || preset.steps));
  const levels = Math.max(1, Math.min(24, Math.floor(Number(cfg.levels) || 3)));
  const smoothPasses = Math.max(0, Math.min(4, Math.floor(Number(cfg.smoothPasses) ?? 1)));
  const resolution = Math.max(32, Math.min(260, Math.floor(Number(cfg.resolution) || 88)));

  const aspect = width / Math.max(0.1, height);
  const gridW = aspect >= 1 ? resolution : Math.max(32, Math.round(resolution * aspect));
  const gridH = aspect >= 1 ? Math.max(32, Math.round(resolution / aspect)) : resolution;

  const field = runGrayScott({ gridW, gridH, feed, kill, steps, seed, safeguard });

  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < field.length; i++) {
    if (field[i] < minV) minV = field[i];
    if (field[i] > maxV) maxV = field[i];
  }

  const thresholds = [];
  const span = Math.max(1e-4, maxV - minV);
  for (let l = 0; l < levels; l++) {
    const frac = levels === 1 ? 0.45 : 0.2 + (0.62 * l) / (levels - 1);
    thresholds.push(minV + span * frac);
  }

  const contourGen = contours().size([gridW, gridH]).thresholds(thresholds);
  const multiPolys = contourGen(field);

  const marginX = width * 0.06;
  const marginY = height * 0.06;
  const scaleX = (width - 2 * marginX) / gridW;
  const scaleY = (height - 2 * marginY) / gridH;

  const rawShapes = [];
  multiPolys.forEach((mp, levelIdx) => {
    for (const polygon of mp.coordinates) {
      for (const ring of polygon) {
        if (!ring || ring.length < 4) continue;
        const mapped = ring.map(([gx, gy]) => [
          marginX + gx * scaleX,
          marginY + gy * scaleY,
        ]);
        // Remove duplicate closing point before Chaikin
        if (
          mapped.length > 2 &&
          Math.hypot(
            mapped[0][0] - mapped[mapped.length - 1][0],
            mapped[0][1] - mapped[mapped.length - 1][1]
          ) < 1e-4
        ) {
          mapped.pop();
        }
        const smoothed = smoothPasses > 0 ? chaikinSmooth(mapped, true, smoothPasses) : mapped;
        const perim = polylineLength(smoothed, true);
        if (perim < 0.25) continue; // drop tiny pixel specks

        const stats = polylineStats(smoothed);
        rawShapes.push({
          scale: perim,
          radius: stats.radius,
          rotation: mp.value * 360,
          x: stats.cx,
          y: stats.cy,
          metrics: {
            threshold: mp.value,
            perimeter: perim,
            meanRadius: stats.radius,
            levelIdx: levelIdx + 1,
          },
          closed: true,
          group: levelIdx,
          preferredPenIndex: levelIdx,
          points: smoothed,
          pathD: pointsToPathD(smoothed, true),
        });
      }
    }
  });

  // Sort by level then distance from center so step-by-step playback radiates smoothly
  const cx = width / 2;
  const cy = height / 2;
  rawShapes.sort((a, b) => {
    if (a.group !== b.group) return a.group - b.group;
    return Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy);
  });

  const threshList = thresholds.map((v) => v.toFixed(3)).join(', ');
  const formulaSummary = {
    title: `Gray-Scott Reaction-Diffusion PDE + Marching Squares (${preset.label})`,
    symbolic: [
      '∂u/∂t = D_u·∇²u − u·v² + f·(1 − u),   ∂v/∂t = D_v·∇²v + u·v² − (f + k)·v',
      'Isolines: { (x, y) : v(x, y) = c_l }  extracted via Marching Squares + Chaikin smoothing',
    ],
    substituted: [
      `∂u/∂t = 1.0·∇²u − u·v² + ${feed}·(1 − u),   ∂v/∂t = 0.5·∇²v + u·v² − ${(feed + kill).toFixed(4)}·v`,
      `Grid = ${gridW}×${gridH},  steps = ${steps},  smooth = ${smoothPasses},  thresholds v ∈ { ${threshList} }`,
    ],
  };

  const seriesDefs = [
    { key: 'threshold', label: 'Chem V Threshold', unit: '', color: '#38bdf8', defaultSelected: true },
    { key: 'perimeter', label: 'Contour Perim', unit: 'cm', color: '#f472b6', defaultSelected: true },
    { key: 'meanRadius', label: 'Contour Radius', unit: 'cm', color: '#4ade80', defaultSelected: true },
    { key: 'levelIdx', label: 'Isoline Band', unit: '#', color: '#fbbf24', isStep: true, defaultSelected: true },
    { key: 'x', label: 'Centroid X', unit: 'cm', color: '#a78bfa', defaultSelected: false },
    { key: 'y', label: 'Centroid Y', unit: 'cm', color: '#2dd4bf', defaultSelected: false },
    { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
  ];

  return finalizeAlgorithmItems(rawShapes, params, {}, {
    seriesDefs,
    formulaSummary: { ...formulaSummary, thresholds, gridW, gridH, presetLabel: preset.label },
  });
}
