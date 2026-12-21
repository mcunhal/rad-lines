import { mulberry32 } from './noise';
import {
  fitPolylinesToPaper,
  pointsToPathD,
  multiPolylinesToPathD,
  polylineLength,
  polylineStats,
  finalizeAlgorithmItems,
} from './helpers';

function sampleArc(cx, cy, r, a0, a1, steps = 16) {
  const pts = [];
  for (let s = 0; s <= steps; s++) {
    const ang = a0 + ((a1 - a0) * s) / steps;
    pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
  }
  return pts;
}

function generateTruchet(width, height, seed, cfg) {
  const rand = mulberry32(seed || 10);
  const mode = cfg.tilingType || 'multiscale-truchet';
  const gridCols = Math.max(3, Math.min(28, Math.floor(Number(cfg.gridSize) || 8)));
  const maxDepth = mode === 'multiscale-truchet'
    ? Math.max(1, Math.min(3, Math.floor(Number(cfg.subdivisions) || 2)))
    : 1;
  const splitProb = Math.max(0.1, Math.min(0.85, Number(cfg.splitProb) || 0.48));
  const concentricArcs = Math.max(1, Math.min(4, Math.floor(Number(cfg.concentricArcs) || 2)));

  const margin = Math.min(width, height) * 0.07;
  const availW = width - 2 * margin;
  const availH = height - 2 * margin;
  const cellSize = availW / gridCols;
  const gridRows = Math.max(1, Math.floor(availH / cellSize));
  const startX = (width - gridCols * cellSize) / 2;
  const startY = (height - gridRows * cellSize) / 2;

  const tiles = [];
  const subdivide = (x, y, size, depth) => {
    if (depth < maxDepth && rand() < splitProb) {
      const half = size * 0.5;
      subdivide(x, y, half, depth + 1);
      subdivide(x + half, y, half, depth + 1);
      subdivide(x, y + half, half, depth + 1);
      subdivide(x + half, y + half, half, depth + 1);
    } else {
      tiles.push({ x, y, size, depth, flip: rand() < 0.5 });
    }
  };

  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      subdivide(startX + c * cellSize, startY + r * cellSize, cellSize, 1);
    }
  }

  // Sort center-out for pleasing step-by-step animation
  const cxP = width / 2;
  const cyP = height / 2;
  tiles.sort((a, b) => {
    const da = Math.hypot(a.x + a.size / 2 - cxP, a.y + a.size / 2 - cyP);
    const db = Math.hypot(b.x + b.size / 2 - cxP, b.y + b.size / 2 - cyP);
    return da - db;
  });

  const rawShapes = [];
  for (const tile of tiles) {
    const { x, y, size, depth, flip } = tile;
    const polylines = [];

    if (mode === 'diagonal-truchet') {
      if (flip) {
        polylines.push([[x, y], [x + size, y + size]]);
      } else {
        polylines.push([[x + size, y], [x, y + size]]);
      }
      if (concentricArcs > 1) {
        const off = size * 0.35;
        if (flip) {
          polylines.push([[x + off, y], [x + size, y + size - off]]);
          polylines.push([[x, y + off], [x + size - off, y + size]]);
        } else {
          polylines.push([[x + size - off, y], [x, y + size - off]]);
          polylines.push([[x + size, y + off], [x + off, y + size]]);
        }
      }
    } else {
      // Quarter-circle Truchet arcs (with concentric rings!)
      for (let k = 0; k < concentricArcs; k++) {
        const frac = concentricArcs === 1
          ? 0.5
          : 0.25 + (0.5 * k) / (concentricArcs - 1);
        const r1 = size * frac;
        const r2 = size * (1 - frac);
        if (flip) {
          polylines.push(sampleArc(x, y, r1, 0, Math.PI / 2, 16));
          polylines.push(sampleArc(x + size, y + size, r2, Math.PI, Math.PI * 1.5, 16));
        } else {
          polylines.push(sampleArc(x + size, y, r1, Math.PI / 2, Math.PI, 16));
          polylines.push(sampleArc(x, y + size, r2, Math.PI * 1.5, Math.PI * 2, 16));
        }
      }
    }

    const len = polylines.reduce((acc, p) => acc + polylineLength(p, false), 0);
    rawShapes.push({
      scale: size,
      radius: len,
      rotation: flip ? 90 : 0,
      x: x + size * 0.5,
      y: y + size * 0.5,
      closed: false,
      group: depth - 1,
      preferredPenIndex: depth - 1,
      polylines,
      pathD: multiPolylinesToPathD(polylines, false),
    });
  }

  return rawShapes;
}

function generatePenrose(width, height, cfg) {
  const PHI = (1 + Math.sqrt(5)) / 2;
  const depth = Math.max(1, Math.min(5, Math.floor(Number(cfg.subdivisions) || 4)));
  const showArcs = cfg.showArcs !== false;

  // Initial wheel of 10 Robinson triangles (type 0 = half thin/acute golden triangle)
  let triangles = [];
  for (let i = 0; i < 10; i++) {
    const a1 = ((2 * i - 1) * Math.PI) / 10;
    const a2 = ((2 * i + 1) * Math.PI) / 10;
    const A = [0, 0];
    const B = [Math.cos(a1), Math.sin(a1)];
    const C = [Math.cos(a2), Math.sin(a2)];
    if (i % 2 === 0) {
      triangles.push({ type: 0, A, B, C });
    } else {
      triangles.push({ type: 0, A, B: C, C: B });
    }
  }

  const lerpPt = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

  for (let d = 0; d < depth; d++) {
    const next = [];
    for (const tri of triangles) {
      const { type, A, B, C } = tri;
      if (type === 0) {
        // Golden gnomon / acute triangle -> 1 acute + 1 obtuse
        const P = lerpPt(A, B, 1 / PHI);
        next.push({ type: 0, A: C, B: P, C: B });
        next.push({ type: 1, A: P, B: C, C: A });
      } else {
        // Obtuse triangle -> 2 obtuse + 1 acute
        const Q = lerpPt(B, A, 1 / PHI);
        const R = lerpPt(B, C, 1 / PHI);
        next.push({ type: 1, A: R, B: C, C: A });
        next.push({ type: 1, A: Q, B: R, C: B });
        next.push({ type: 0, A: R, B: Q, C: A });
      }
    }
    triangles = next;
  }

  // Pair mirror triangles sharing edge (B, C) into full P3 rhombi!
  const keyPt = (p) => `${Math.round(p[0] * 10000)},${Math.round(p[1] * 10000)}`;
  const edgeKey = (p, q) => {
    const kp = keyPt(p);
    const kq = keyPt(q);
    return kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;
  };

  const pairs = new Map();
  const rhombi = [];
  for (const tri of triangles) {
    const k = `${tri.type}:${edgeKey(tri.B, tri.C)}`;
    const partner = pairs.get(k);
    if (partner) {
      rhombi.push({
        type: tri.type,
        verts: [tri.A, tri.B, partner.A, tri.C],
      });
      pairs.delete(k);
    } else {
      pairs.set(k, tri);
    }
  }
  // Include any remaining boundary half-triangles cleanly
  for (const tri of pairs.values()) {
    rhombi.push({ type: tri.type, verts: [tri.A, tri.B, tri.C] });
  }

  const allPolys = rhombi.map((r) => r.verts);
  const fittedPolys = fitPolylinesToPaper(allPolys, width, height, 0.07);

  const rawShapes = [];
  const cxP = width / 2;
  const cyP = height / 2;

  rhombi.forEach((rh, idx) => {
    const pts = fittedPolys[idx];
    const stats = polylineStats(pts);
    const perim = polylineLength(pts, true);

    rawShapes.push({
      scale: perim,
      radius: Math.hypot(stats.cx - cxP, stats.cy - cyP),
      rotation: rh.type === 0 ? 36 : 72,
      x: stats.cx,
      y: stats.cy,
      closed: true,
      group: rh.type,
      preferredPenIndex: rh.type, // Pen 1 = Thin rhombi, Pen 2 = Thick rhombi
      points: pts,
      pathD: pointsToPathD(pts, true),
    });

    // Optional Penrose matching-rule arcs on Pen 3!
    if (showArcs && pts.length === 4) {
      const [p0, p1, p2, p3] = pts;
      const side = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const rArc = side * (rh.type === 0 ? 0.38 : 0.62);
      const a01 = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      const a03 = Math.atan2(p3[1] - p0[1], p3[0] - p0[0]);
      let dA = a03 - a01;
      while (dA > Math.PI) dA -= Math.PI * 2;
      while (dA < -Math.PI) dA += Math.PI * 2;
      const arcPts = sampleArc(p0[0], p0[1], rArc, a01, a01 + dA, 10);

      const a21 = Math.atan2(p1[1] - p2[1], p1[0] - p2[0]);
      const a23 = Math.atan2(p3[1] - p2[1], p3[0] - p2[0]);
      let dA2 = a23 - a21;
      while (dA2 > Math.PI) dA2 -= Math.PI * 2;
      while (dA2 < -Math.PI) dA2 += Math.PI * 2;
      const arcPts2 = sampleArc(p2[0], p2[1], side - rArc, a21, a21 + dA2, 10);

      rawShapes.push({
        scale: polylineLength(arcPts, false) + polylineLength(arcPts2, false),
        radius: Math.hypot(stats.cx - cxP, stats.cy - cyP),
        rotation: 108,
        x: stats.cx,
        y: stats.cy,
        closed: false,
        group: 2,
        preferredPenIndex: 2,
        polylines: [arcPts, arcPts2],
        pathD: multiPolylinesToPathD([arcPts, arcPts2], false),
      });
    }
  });

  // Sort center-out for smooth radial step playback
  rawShapes.sort((a, b) => a.radius - b.radius);
  return rawShapes;
}

function generateIsometric(width, height, seed, cfg) {
  const rand = mulberry32(seed || 10);
  const gridCols = Math.max(3, Math.min(20, Math.floor(Number(cfg.gridSize) || 7)));
  const hatchLines = Math.max(0, Math.min(6, Math.floor(Number(cfg.concentricArcs) || 3)));

  const margin = Math.min(width, height) * 0.08;
  const hexR = (width - 2 * margin) / (gridCols * Math.sqrt(3));
  const dx = hexR * Math.sqrt(3);
  const dy = hexR * 1.5;
  const rows = Math.max(2, Math.floor((height - 2 * margin) / dy));

  const startX = (width - (gridCols - 0.5) * dx) / 2;
  const startY = (height - (rows - 1) * dy) / 2;

  const rawShapes = [];
  const cxP = width / 2;
  const cyP = height / 2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < gridCols; c++) {
      if (rand() < 0.14) continue; // Organic gaps
      const cx = startX + c * dx + (r % 2 === 1 ? dx * 0.5 : 0);
      const cy = startY + r * dy;
      if (cx - hexR < margin * 0.5 || cx + hexR > width - margin * 0.5) continue;
      if (cy - hexR < margin * 0.5 || cy + hexR > height - margin * 0.5) continue;

      const corners = [];
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 3) * k - Math.PI / 2;
        corners.push([cx + Math.cos(ang) * hexR, cy + Math.sin(ang) * hexR]);
      }
      const center = [cx, cy];

      // Three rhombus faces of an isometric cube
      const faces = [
        [center, corners[0], corners[1], corners[2]], // Right/Top
        [center, corners[2], corners[3], corners[4]], // Left/Bottom
        [center, corners[4], corners[5], corners[0]], // Top/Left
      ];

      faces.forEach((face, fIdx) => {
        const polylines = [[...face, face[0]]];
        // Add plotter shading hatch lines on faces 1 and 2
        if (fIdx > 0 && hatchLines > 0) {
          const count = fIdx === 1 ? hatchLines : Math.max(1, Math.floor(hatchLines * 0.6));
          for (let h = 1; h <= count; h++) {
            const t = h / (count + 1);
            const pA = [
              face[0][0] + (face[1][0] - face[0][0]) * t,
              face[0][1] + (face[1][1] - face[0][1]) * t,
            ];
            const pB = [
              face[3][0] + (face[2][0] - face[3][0]) * t,
              face[3][1] + (face[2][1] - face[3][1]) * t,
            ];
            polylines.push([pA, pB]);
          }
        }
        const stats = polylineStats(face);
        rawShapes.push({
          scale: hexR,
          radius: Math.hypot(cx - cxP, cy - cyP),
          rotation: fIdx * 120,
          x: stats.cx,
          y: stats.cy,
          closed: true,
          group: fIdx,
          preferredPenIndex: fIdx,
          polylines,
          pathD: multiPolylinesToPathD(polylines, false),
        });
      });
    }
  }

  rawShapes.sort((a, b) => a.radius - b.radius);
  return rawShapes;
}

export function generateTilings(params) {
  const { width, height, seed, algoConfig } = params;
  const cfg = algoConfig || {};
  const tilingType = cfg.tilingType || 'multiscale-truchet';

  let rawShapes;
  if (tilingType === 'penrose') {
    rawShapes = generatePenrose(width, height, cfg);
  } else if (tilingType === 'isometric') {
    rawShapes = generateIsometric(width, height, seed, cfg);
  } else {
    rawShapes = generateTruchet(width, height, seed, cfg);
  }

  return finalizeAlgorithmItems(rawShapes, params);
}
