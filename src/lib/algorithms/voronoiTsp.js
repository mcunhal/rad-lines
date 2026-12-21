import { Delaunay, polygonCentroid } from 'd3';
import { mulberry32, createNoise2D } from './noise';
import {
  pointsToPathD,
  multiPolylinesToPathD,
  polylineLength,
  polylineStats,
  finalizeAlgorithmItems,
} from './helpers';

function generateSeedPoints(count, width, height, margin, distribution, seed, imageDensity) {
  const rand = mulberry32(seed || 10);
  const { fbm } = createNoise2D((seed || 10) + 53);
  const minX = margin;
  const maxX = width - margin;
  const minY = margin;
  const maxY = height - margin;
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const cx = width / 2;
  const cy = height / 2;
  const pts = [];

  if (imageDensity && imageDensity.data && imageDensity.width > 0 && imageDensity.height > 0) {
    // Weighted rejection sampling from uploaded image darkness!
    let tries = 0;
    const maxTries = count * 30;
    while (pts.length < count && tries < maxTries) {
      tries++;
      const u = rand();
      const v = rand();
      const ix = Math.min(imageDensity.width - 1, Math.floor(u * imageDensity.width));
      const iy = Math.min(imageDensity.height - 1, Math.floor(v * imageDensity.height));
      const darkness = imageDensity.data[iy * imageDensity.width + ix]; // 0 = white, 1 = black
      if (rand() < darkness * darkness + 0.03) {
        pts.push([minX + u * spanX, minY + v * spanY]);
      }
    }
    return pts;
  }

  if (distribution === 'phyllotaxis') {
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const maxR = Math.min(spanX, spanY) * 0.48;
    for (let i = 0; i < count; i++) {
      const r = maxR * Math.sqrt((i + 0.5) / count);
      const ang = i * goldenAngle;
      pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
    }
    return pts;
  }

  if (distribution === 'radial') {
    let tries = 0;
    const maxR = Math.min(spanX, spanY) * 0.48;
    while (pts.length < count && tries < count * 12) {
      tries++;
      const ang = rand() * Math.PI * 2;
      const u = rand();
      const r = maxR * Math.pow(u, 0.78);
      pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
    }
    return pts;
  }

  // Noise-weighted clustered stippling (default)
  let tries = 0;
  while (pts.length < count && tries < count * 20) {
    tries++;
    const x = minX + rand() * spanX;
    const y = minY + rand() * spanY;
    const n = fbm(x * 0.2, y * 0.2, 2) * 0.5 + 0.5; // ~0..1
    if (rand() < n * n + 0.08) {
      pts.push([x, y]);
    }
  }
  while (pts.length < count) {
    pts.push([minX + rand() * spanX, minY + rand() * spanY]);
  }
  return pts;
}

function sampleDensityWeight(x, y, minX, minY, spanX, spanY, imageDensity, fbm) {
  if (imageDensity && imageDensity.data && imageDensity.width > 0) {
    const u = Math.max(0, Math.min(0.9999, (x - minX) / Math.max(1e-5, spanX)));
    const v = Math.max(0, Math.min(0.9999, (y - minY) / Math.max(1e-5, spanY)));
    const ix = Math.floor(u * imageDensity.width);
    const iy = Math.floor(v * imageDensity.height);
    return 0.08 + imageDensity.data[iy * imageDensity.width + ix];
  }
  return 0.25 + Math.max(0, fbm(x * 0.2, y * 0.2, 2) * 0.5 + 0.5);
}

/**
 * Nearest-neighbor TSP tour + 2-opt uncrossing optimization for clean single-line plotter art!
 */
function computeTspTour(points, twoOptPasses = 18, safeguard = null) {
  const n = points.length;
  if (n < 2) return points;

  const visited = new Uint8Array(n);
  const order = new Int32Array(n);
  order[0] = 0;
  visited[0] = 1;

  for (let step = 1; step < n; step++) {
    if (safeguard && safeguard.shouldStop()) {
      for (let rem = 0; rem < n; rem++) {
        if (!visited[rem]) { order[step++] = rem; visited[rem] = 1; }
      }
      break;
    }
    const prev = points[order[step - 1]];
    let bestIdx = -1;
    let bestD = Infinity;
    for (let j = 0; j < n; j++) {
      if (visited[j]) continue;
      const dx = prev[0] - points[j][0];
      const dy = prev[1] - points[j][1];
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        bestIdx = j;
      }
    }
    order[step] = bestIdx;
    visited[bestIdx] = 1;
  }

  const distSq = (aIdx, bIdx) => {
    const dx = points[aIdx][0] - points[bIdx][0];
    const dy = points[aIdx][1] - points[bIdx][1];
    return dx * dx + dy * dy;
  };

  // Fast 2-opt local uncrossing
  for (let pass = 0; pass < twoOptPasses; pass++) {
    if (safeguard && safeguard.shouldStop(true)) break;
    let improved = false;
    for (let i = 0; i < n - 2; i++) {
      const a = order[i];
      const b = order[i + 1];
      const dAB = Math.sqrt(distSq(a, b));
      for (let k = i + 2; k < n - 1; k++) {
        const c = order[k];
        const d = order[k + 1];
        const oldLen = dAB + Math.sqrt(distSq(c, d));
        const newLen = Math.sqrt(distSq(a, c)) + Math.sqrt(distSq(b, d));
        if (newLen + 1e-6 < oldLen) {
          // Reverse slice i+1 .. k
          let l = i + 1;
          let r = k;
          while (l < r) {
            const tmp = order[l];
            order[l] = order[r];
            order[r] = tmp;
            l++;
            r--;
          }
          improved = true;
          break;
        }
      }
    }
    if (!improved) break;
  }

  const tour = new Array(n);
  for (let i = 0; i < n; i++) {
    tour[i] = points[order[i]];
  }
  return tour;
}

export function generateVoronoiTsp(params) {
  const { width, height, quantity, seed, algoConfig, safeguard } = params;
  const cfg = algoConfig || {};

  const outputMode = cfg.outputMode || 'voronoi'; // 'voronoi' | 'delaunay' | 'tsp' | 'stipple'
  const distribution = cfg.distribution || 'noise'; // 'noise' | 'phyllotaxis' | 'radial'
  const requestedPoints = Math.max(8, Math.floor(Number(cfg.pointCount) || 140));
  const maxItems = safeguard ? safeguard.maxItems : 6000;
  let pointCount = requestedPoints;
  if (outputMode !== 'tsp' && pointCount > maxItems) {
    pointCount = maxItems;
    if (safeguard) safeguard.addItem(maxItems);
  }
  const lloydIterations = Math.max(0, Math.floor(Number(cfg.lloydIterations) ?? 4));
  const cellInset = Math.max(0, Math.min(0.45, Number(cfg.cellInset) || 0.06));
  const imageDensity = cfg.imageDensity || null;

  const margin = Math.min(width, height) * 0.07;
  const minX = margin;
  const maxX = width - margin;
  const minY = margin;
  const maxY = height - margin;
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const { fbm } = createNoise2D((seed || 10) + 53);

  let points = generateSeedPoints(pointCount, width, height, margin, distribution, seed, imageDensity);

  // Weighted Lloyd relaxation via d3.Delaunay + Voronoi
  let delaunay = Delaunay.from(points);
  let voronoi = delaunay.voronoi([minX, minY, maxX, maxY]);

  for (let iter = 0; iter < lloydIterations; iter++) {
    if (safeguard && safeguard.shouldStop(true)) break;
    const nextPts = [];
    for (let i = 0; i < points.length; i++) {
      const cell = voronoi.cellPolygon(i);
      if (!cell || cell.length < 3) {
        nextPts.push(points[i]);
        continue;
      }
      const c = polygonCentroid(cell);
      if (!c || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) {
        nextPts.push(points[i]);
        continue;
      }
      // Subtle density-weighted pull toward higher-weight areas
      const wCenter = sampleDensityWeight(c[0], c[1], minX, minY, spanX, spanY, imageDensity, fbm);
      const wSite = sampleDensityWeight(points[i][0], points[i][1], minX, minY, spanX, spanY, imageDensity, fbm);
      const blend = 0.55 + 0.35 * (wCenter / Math.max(0.05, wCenter + wSite));
      const nx = Math.max(minX, Math.min(maxX, points[i][0] + (c[0] - points[i][0]) * blend));
      const ny = Math.max(minY, Math.min(maxY, points[i][1] + (c[1] - points[i][1]) * blend));
      nextPts.push([nx, ny]);
    }
    points = nextPts;
    delaunay = Delaunay.from(points);
    voronoi = delaunay.voronoi([minX, minY, maxX, maxY]);
  }

  const rawShapes = [];
  const cxP = width / 2;
  const cyP = height / 2;

  if (outputMode === 'tsp') {
    const tour = computeTspTour(points, 16, safeguard);
    const safeQty = Math.max(1, Math.floor(Number(quantity) || 30));
    const total = tour.length;
    for (let i = 0; i < safeQty; i++) {
      const s0 = Math.floor((i * (total - 1)) / safeQty);
      const s1 = Math.min(total - 1, Math.floor(((i + 1) * (total - 1)) / safeQty));
      if (s1 <= s0) continue;
      const seg = tour.slice(s0, s1 + 1);
      const stats = polylineStats(seg);
      const segLen = polylineLength(seg, false);
      const distC = Math.hypot(stats.cx - cxP, stats.cy - cyP);
      const wDens = sampleDensityWeight(stats.cx, stats.cy, minX, minY, spanX, spanY, imageDensity, fbm);
      rawShapes.push({
        scale: segLen,
        radius: distC,
        rotation: stats.angle,
        x: stats.cx,
        y: stats.cy,
        metrics: {
          metricLen: segLen,
          density: wDens,
          distCenter: distC,
          angle: stats.angle,
        },
        closed: false,
        points: seg,
        pathD: pointsToPathD(seg, false),
      });
    }
  } else if (outputMode === 'delaunay') {
    const { triangles } = delaunay;
    for (let t = 0; t < triangles.length; t += 3) {
      const p0 = points[triangles[t]];
      const p1 = points[triangles[t + 1]];
      const p2 = points[triangles[t + 2]];
      let tri = [p0, p1, p2];
      const cx = (p0[0] + p1[0] + p2[0]) / 3;
      const cy = (p0[1] + p1[1] + p2[1]) / 3;
      if (cellInset > 0) {
        tri = tri.map(([x, y]) => [cx + (x - cx) * (1 - cellInset), cy + (y - cy) * (1 - cellInset)]);
      }
      const perim = polylineLength(tri, true);
      const distC = Math.hypot(cx - cxP, cy - cyP);
      const ang = (Math.atan2(cy - cyP, cx - cxP) * 180) / Math.PI;
      const wDens = sampleDensityWeight(cx, cy, minX, minY, spanX, spanY, imageDensity, fbm);
      rawShapes.push({
        scale: perim,
        radius: distC,
        rotation: ang,
        x: cx,
        y: cy,
        metrics: {
          metricLen: perim,
          density: wDens,
          distCenter: distC,
          angle: ang,
        },
        closed: true,
        points: tri,
        pathD: pointsToPathD(tri, true),
      });
    }
    rawShapes.sort((a, b) => a.radius - b.radius);
  } else if (outputMode === 'stipple') {
    for (let i = 0; i < points.length; i++) {
      const cell = voronoi.cellPolygon(i);
      if (!cell || cell.length < 3) continue;
      const [px, py] = points[i];
      const stats = polylineStats(cell);
      const weight = sampleDensityWeight(px, py, minX, minY, spanX, spanY, imageDensity, fbm);
      const maxR = Math.max(0.08, Math.min(stats.radius * 0.55, 1.4));
      const r = maxR * Math.min(1, weight);
      const spiral = [];
      const steps = 28;
      const turns = 2.2;
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const ang = frac * turns * Math.PI * 2;
        spiral.push([px + Math.cos(ang) * r * frac, py + Math.sin(ang) * r * frac]);
      }
      const distC = Math.hypot(px - cxP, py - cyP);
      const ang = (Math.atan2(py - cyP, px - cxP) * 180) / Math.PI;
      rawShapes.push({
        scale: r,
        radius: distC,
        rotation: ang,
        x: px,
        y: py,
        metrics: {
          metricLen: r,
          density: weight,
          distCenter: distC,
          angle: ang,
        },
        closed: false,
        points: spiral,
        pathD: pointsToPathD(spiral, false),
      });
    }
    rawShapes.sort((a, b) => a.radius - b.radius);
  } else {
    for (let i = 0; i < points.length; i++) {
      const cell = voronoi.cellPolygon(i);
      if (!cell || cell.length < 4) continue;
      const ring = cell.slice(0, -1);
      const c = polygonCentroid(cell) || points[i];
      const insetRing = cellInset > 0
        ? ring.map(([x, y]) => [c[0] + (x - c[0]) * (1 - cellInset), c[1] + (y - c[1]) * (1 - cellInset)])
        : ring;
      const perim = polylineLength(insetRing, true);
      const distC = Math.hypot(c[0] - cxP, c[1] - cyP);
      const ang = (Math.atan2(c[1] - cyP, c[0] - cxP) * 180) / Math.PI;
      const wDens = sampleDensityWeight(c[0], c[1], minX, minY, spanX, spanY, imageDensity, fbm);
      rawShapes.push({
        scale: perim,
        radius: distC,
        rotation: ang,
        x: c[0],
        y: c[1],
        metrics: {
          metricLen: perim,
          density: wDens,
          distCenter: distC,
          angle: ang,
        },
        closed: true,
        points: insetRing,
        pathD: pointsToPathD(insetRing, true),
      });
    }
    rawShapes.sort((a, b) => a.radius - b.radius);
  }

  const densitySource = imageDensity ? `image("${cfg.imageName || 'uploaded'}")` : `distribution(${distribution})`;
  const formulaSummary = {
    title: `Weighted Voronoi / Delaunay / TSP (${outputMode.toUpperCase()})`,
    symbolic: [
      'Lloyd relaxation: p_i^(k+1) = p_i^(k) + β(w)·(Centroid(V(p_i^(k))) − p_i^(k))',
      outputMode === 'tsp'
        ? 'Single-Line TSP: min_π Σ |p_{π(k+1)} − p_{π(k)}|  (Nearest-Neighbor + 2-opt uncrossing)'
        : 'Cell inset: v\' = c + (1 − ε)·(v − c)',
    ],
    substituted: [
      `Sites N = ${pointCount},  Lloyd iters K = ${lloydIterations},  density = ${densitySource},  inset ε = ${cellInset},  seed = ${seed}`,
    ],
  };

  const seriesDefs = [
    { key: 'metricLen', label: outputMode === 'stipple' ? 'Spiral Radius' : 'Perim / Seg Len', unit: 'cm', color: '#38bdf8', defaultSelected: true },
    { key: 'density', label: 'Density Weight', unit: '', color: '#f472b6', defaultSelected: true },
    { key: 'distCenter', label: 'Radial Dist', unit: 'cm', color: '#4ade80', defaultSelected: true },
    { key: 'angle', label: 'Polar Angle', unit: '°', color: '#fbbf24', defaultSelected: true },
    { key: 'x', label: 'Center X', unit: 'cm', color: '#a78bfa', defaultSelected: false },
    { key: 'y', label: 'Center Y', unit: 'cm', color: '#2dd4bf', defaultSelected: false },
    { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
  ];

  return finalizeAlgorithmItems(rawShapes, params, {}, { seriesDefs, formulaSummary });
}
