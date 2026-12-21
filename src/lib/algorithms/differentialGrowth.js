import { mulberry32, createNoise2D } from './noise';
import {
  chaikinSmooth,
  pointsToPathD,
  polylineLength,
  polylineStats,
  finalizeAlgorithmItems,
} from './helpers';

export function generateDifferentialGrowth(params) {
  const { width, height, quantity, seed, minRadius, algoConfig, safeguard } = params;
  const cfg = algoConfig || {};

  const safeQty = Math.max(1, Math.floor(Number(quantity) || 20));
  const stepsPerContour = Math.max(1, Math.floor(Number(cfg.stepsPerContour) || 5));
  const repulsionRadius = Math.max(0.1, Number(cfg.repulsionRadius) || 1.1);
  const maxEdgeLen = Math.max(0.08, Number(cfg.maxEdgeLen) || 0.45);
  const growthForce = Math.max(0.02, Number(cfg.growthForce) || 0.32);
  const noiseStrength = Math.max(0, Number(cfg.noiseStrength) || 0.25);
  const initialNodes = Math.max(8, Math.floor(Number(cfg.initialNodes) || 36));
  const maxNodes = 4000; // Per-ring cap; overall vertices & time guarded by safeguard

  const rand = mulberry32(seed || 10);
  const { noise2D } = createNoise2D((seed || 10) + 137);

  const cx = width / 2;
  const cy = height / 2;
  const startRadius = Math.max(0.5, Math.min(Math.min(width, height) * 0.25, Number(minRadius) || 1.5));
  const marginX = width * 0.07;
  const marginY = height * 0.07;

  // Initialize starting closed loop with subtle organic jitter
  let nodes = [];
  for (let k = 0; k < initialNodes; k++) {
    const ang = (Math.PI * 2 * k) / initialNodes;
    const jitter = 1 + (rand() - 0.5) * 0.14;
    nodes.push([
      cx + Math.cos(ang) * startRadius * jitter,
      cy + Math.sin(ang) * startRadius * jitter,
    ]);
  }

  const rawShapes = [];
  const repSq = repulsionRadius * repulsionRadius;
  const cellSize = repulsionRadius;

  const recordSnapshot = () => {
    const smooth = chaikinSmooth(nodes, true, 1);
    const stats = polylineStats(smooth);
    const perimeter = polylineLength(smooth, true);
    const foldRatio = perimeter / Math.max(0.1, 2 * Math.PI * stats.radius);
    rawShapes.push({
      scale: perimeter,
      radius: stats.radius,
      rotation: nodes.length,
      x: stats.cx,
      y: stats.cy,
      metrics: {
        perimeter,
        nodeCount: nodes.length,
        meanRadius: stats.radius,
        foldRatio,
      },
      closed: true,
      points: smooth,
      pathD: pointsToPathD(smooth, true),
    });
  };

  // Record initial contour
  recordSnapshot();

  for (let contour = 1; contour < safeQty; contour++) {
    if (safeguard && safeguard.shouldStop(true)) break;
    for (let step = 0; step < stepsPerContour; step++) {
      if (safeguard && safeguard.shouldStop()) break;
      const n = nodes.length;
      const fx = new Float64Array(n);
      const fy = new Float64Array(n);

      // Build spatial hash grid for fast O(N) neighbor repulsion
      const grid = new Map();
      for (let i = 0; i < n; i++) {
        const gx = Math.floor(nodes[i][0] / cellSize);
        const gy = Math.floor(nodes[i][1] / cellSize);
        const key = `${gx},${gy}`;
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(i);
      }

      for (let i = 0; i < n; i++) {
        const px = nodes[i][0];
        const py = nodes[i][1];

        // 1. Repulsion from nearby non-immediate nodes
        const gx = Math.floor(px / cellSize);
        const gy = Math.floor(py / cellSize);
        for (let dxCell = -1; dxCell <= 1; dxCell++) {
          for (let dyCell = -1; dyCell <= 1; dyCell++) {
            const bucket = grid.get(`${gx + dxCell},${gy + dyCell}`);
            if (!bucket) continue;
            for (let b = 0; b < bucket.length; b++) {
              const j = bucket[b];
              if (j === i) continue;
              const dx = px - nodes[j][0];
              const dy = py - nodes[j][1];
              const dSq = dx * dx + dy * dy;
              if (dSq > 1e-8 && dSq < repSq) {
                const d = Math.sqrt(dSq);
                const strength = ((repulsionRadius - d) / repulsionRadius) * growthForce;
                fx[i] += (dx / d) * strength;
                fy[i] += (dy / d) * strength;
              }
            }
          }
        }

        // 2. Spring alignment with immediate ring neighbors (smoothness & tension)
        const prev = nodes[(i - 1 + n) % n];
        const next = nodes[(i + 1) % n];
        const midX = (prev[0] + next[0]) * 0.5;
        const midY = (prev[1] + next[1]) * 0.5;
        fx[i] += (midX - px) * 0.28;
        fy[i] += (midY - py) * 0.28;

        // 3. Subtle outward + noise organic growth bias
        const outDx = px - cx;
        const outDy = py - cy;
        const outLen = Math.hypot(outDx, outDy) || 1;
        const nVal = noise2D(px * 0.35, py * 0.35);
        const outward = (0.04 + noiseStrength * 0.14 * (nVal + 0.5)) * growthForce;
        fx[i] += (outDx / outLen) * outward;
        fy[i] += (outDy / outLen) * outward;
      }

      // Integrate forces & softly clamp inside paper margins
      for (let i = 0; i < n; i++) {
        const stepLen = Math.hypot(fx[i], fy[i]);
        const maxMove = maxEdgeLen * 0.45;
        const scale = stepLen > maxMove ? maxMove / stepLen : 1;
        let nx = nodes[i][0] + fx[i] * scale;
        let ny = nodes[i][1] + fy[i] * scale;
        nx = Math.max(marginX, Math.min(width - marginX, nx));
        ny = Math.max(marginY, Math.min(height - marginY, ny));
        nodes[i] = [nx, ny];
      }

      // Subdivide overly long edges to drive buckling & coral folds
      if (nodes.length < maxNodes) {
        const nextNodes = [];
        for (let i = 0; i < nodes.length; i++) {
          const p0 = nodes[i];
          const p1 = nodes[(i + 1) % nodes.length];
          nextNodes.push(p0);
          if (nextNodes.length < maxNodes && Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > maxEdgeLen) {
            nextNodes.push([(p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5]);
          }
        }
        nodes = nextNodes;
      }
    }

    if (safeguard && (!safeguard.addItem() || !safeguard.addVertices(nodes.length * 2))) break;
    recordSnapshot();
  }

  const formulaSummary = {
    title: 'Differential Growth — Coupled Repulsion, Spring & Subdivision',
    symbolic: [
      'F_i = Σ_{d < R_rep} g·(1 − d/R_rep)·û_ij + 0.28·((p_{i−1}+p_{i+1})/2 − p_i) + g·(0.04 + 0.14·η·(N(p_i)+0.5))·r̂_i',
      'Subdivide edge (p_i, p_{i+1}) if |p_{i+1} − p_i| > L_max',
    ],
    substituted: [
      `F_i = Σ_{d < ${repulsionRadius}cm} ${growthForce}·(1 − d/${repulsionRadius})·û_ij + 0.28·(mid − p_i) + ${growthForce}·(0.04 + ${(0.14 * noiseStrength).toFixed(3)}·(N(p_i)+0.5))·r̂_i`,
      `Subdivide if |Δp| > ${maxEdgeLen} cm;  steps/ring = ${stepsPerContour},  N₀ = ${initialNodes},  r₀ = ${startRadius.toFixed(2)} cm,  rings = ${safeQty}`,
    ],
  };

  const seriesDefs = [
    { key: 'perimeter', label: 'Perimeter', unit: 'cm', color: '#38bdf8', defaultSelected: true },
    { key: 'nodeCount', label: 'Node Count', unit: 'pts', color: '#f472b6', defaultSelected: true },
    { key: 'meanRadius', label: 'Mean Radius', unit: 'cm', color: '#4ade80', defaultSelected: true },
    { key: 'foldRatio', label: 'Fold Index P/2πR', unit: '', color: '#fbbf24', defaultSelected: true },
    { key: 'x', label: 'Centroid X', unit: 'cm', color: '#a78bfa', defaultSelected: false },
    { key: 'y', label: 'Centroid Y', unit: 'cm', color: '#2dd4bf', defaultSelected: false },
    { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
  ];

  return finalizeAlgorithmItems(rawShapes, params, {}, { seriesDefs, formulaSummary });
}
