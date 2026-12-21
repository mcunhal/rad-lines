import {
  degToRad,
  fitPolylinesToPaper,
  pointsToPathD,
  multiPolylinesToPathD,
  polylineStats,
  polylineLength,
  finalizeAlgorithmItems,
} from './helpers';

export const LSYSTEM_PRESETS = {
  hilbert: {
    label: 'Hilbert Space-Filling',
    axiom: 'A',
    rules: 'A=-BF+AFA+FB-\nB=+AF-BFB-FA+',
    angle: 90,
    depth: 5,
    startAngle: 0,
    drawSymbols: 'F',
  },
  gosper: {
    label: 'Gosper Flowsnake',
    axiom: 'A',
    rules: 'A=A-B--B+A++AA+B-\nB=+A-BB--B-A++A+B',
    angle: 60,
    depth: 4,
    startAngle: 0,
    drawSymbols: 'AB',
  },
  dragon: {
    label: 'Heighway Dragon',
    axiom: 'FX',
    rules: 'X=X+YF+\nY=-FX-Y',
    angle: 90,
    depth: 11,
    startAngle: 0,
    drawSymbols: 'F',
  },
  koch: {
    label: 'Koch Snowflake',
    axiom: 'F--F--F',
    rules: 'F=F+F--F+F',
    angle: 60,
    depth: 4,
    startAngle: 0,
    drawSymbols: 'F',
  },
  sierpinski: {
    label: 'Sierpinski Arrowhead',
    axiom: 'A',
    rules: 'A=B-A-B\nB=A+B+A',
    angle: 60,
    depth: 6,
    startAngle: 0,
    drawSymbols: 'AB',
  },
  peano: {
    label: 'Peano Curve',
    axiom: 'X',
    rules: 'X=XFYFX+F+YFXFY-F-XFYFX\nY=YFXFY-F-XFYFX+F+YFXFY',
    angle: 90,
    depth: 3,
    startAngle: 0,
    drawSymbols: 'F',
  },
  fern: {
    label: 'Botanical Fern',
    axiom: 'X',
    rules: 'X=F+[[X]-X]-F[-FX]+X\nF=FF',
    angle: 25,
    depth: 5,
    startAngle: -75,
    drawSymbols: 'F',
  },
  levy: {
    label: 'Lévy C Curve',
    axiom: 'F',
    rules: 'F=+F--F+',
    angle: 45,
    depth: 10,
    startAngle: 0,
    drawSymbols: 'F',
  },
};

const MAX_STRING_LEN = 120000;
const MAX_SEGMENTS = 28000;

function parseRules(rulesText) {
  const map = {};
  const lines = String(rulesText || '').split(/[\n;]+/);
  for (const raw of lines) {
    const line = raw.trim();
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (key.length === 1) {
      map[key] = val;
    }
  }
  return map;
}

function expandLSystem(axiom, rulesMap, depth) {
  let str = String(axiom || 'F');
  for (let d = 0; d < depth; d++) {
    let next = '';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      next += rulesMap[ch] !== undefined ? rulesMap[ch] : ch;
      if (next.length > MAX_STRING_LEN) {
        return next.slice(0, MAX_STRING_LEN);
      }
    }
    str = next;
  }
  return str;
}

function interpretTurtle(str, angleDeg, startAngleDeg, drawSymbols = 'FGAB') {
  const stepAngle = degToRad(angleDeg);
  let x = 0;
  let y = 0;
  let heading = degToRad(startAngleDeg);

  const stack = [];
  const polylines = [];
  let active = [[x, y]];
  let segCount = 0;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (drawSymbols.indexOf(ch) !== -1) {
      x += Math.cos(heading);
      y += Math.sin(heading);
      active.push([x, y]);
      segCount += 1;
      if (segCount >= MAX_SEGMENTS) break;
    } else if (ch === 'f') {
      if (active.length > 1) polylines.push(active);
      x += Math.cos(heading);
      y += Math.sin(heading);
      active = [[x, y]];
    } else if (ch === '+') {
      heading += stepAngle;
    } else if (ch === '-') {
      heading -= stepAngle;
    } else if (ch === '|') {
      heading += Math.PI;
    } else if (ch === '[') {
      stack.push({ x, y, heading });
    } else if (ch === ']') {
      if (active.length > 1) polylines.push(active);
      const state = stack.pop();
      if (state) {
        x = state.x;
        y = state.y;
        heading = state.heading;
      }
      active = [[x, y]];
    }
  }

  if (active.length > 1) polylines.push(active);
  return polylines;
}

export function generateLSystem(params) {
  const { width, height, quantity, algoConfig } = params;
  const cfg = algoConfig || {};
  const preset = LSYSTEM_PRESETS[cfg.preset] || LSYSTEM_PRESETS.hilbert;

  const axiom = cfg.axiom !== undefined && cfg.axiom !== '' ? cfg.axiom : preset.axiom;
  const rulesText = cfg.rules !== undefined && cfg.rules !== '' ? cfg.rules : preset.rules;
  const angle = Number.isFinite(Number(cfg.angle)) ? Number(cfg.angle) : preset.angle;
  const depth = Math.max(1, Math.min(13, Math.floor(Number(cfg.depth) || preset.depth)));
  const startAngle = Number.isFinite(Number(cfg.startAngle)) ? Number(cfg.startAngle) : (preset.startAngle || 0);
  const drawSymbols = cfg.drawSymbols || preset.drawSymbols || 'FGAB';
  const renderMode = cfg.renderMode || 'chunks'; // 'chunks' | 'generations'

  const rulesMap = parseRules(rulesText);
  const rawShapes = [];

  if (renderMode === 'generations') {
    // Plot every generation 1..depth on the same sheet (each generation is an iteration/pen!)
    const genDepth = Math.min(depth, 7);
    for (let d = 1; d <= genDepth; d++) {
      const expanded = expandLSystem(axiom, rulesMap, d);
      const rawPolys = interpretTurtle(expanded, angle, startAngle, drawSymbols);
      const fitted = fitPolylinesToPaper(rawPolys, width, height, 0.08);
      const allPts = fitted.flat();
      const stats = polylineStats(allPts);
      const totalLen = fitted.reduce((acc, p) => acc + polylineLength(p, false), 0);

      rawShapes.push({
        scale: totalLen,
        radius: stats.radius,
        rotation: d * angle,
        x: stats.cx,
        y: stats.cy,
        metrics: {
          segLen: totalLen,
          verts: allPts.length,
          heading: d * angle,
          distCenter: Math.hypot(stats.cx - width / 2, stats.cy - height / 2),
        },
        closed: false,
        polylines: fitted,
        pathD: multiPolylinesToPathD(fitted, false),
        preferredPenIndex: d - 1,
      });
    }
  } else {
    // Single target depth split across `quantity` chunks for step-by-step playback & multi-pen
    const expanded = expandLSystem(axiom, rulesMap, depth);
    const rawPolys = interpretTurtle(expanded, angle, startAngle, drawSymbols);
    const fitted = fitPolylinesToPaper(rawPolys, width, height, 0.08);

    const safeQty = Math.max(1, Math.min(300, Math.floor(Number(quantity) || 25)));

    // Flatten into individual segments with continuity markers so branching L-systems split cleanly
    const flatSegments = [];
    for (const poly of fitted) {
      for (let k = 0; k < poly.length - 1; k++) {
        flatSegments.push([poly[k], poly[k + 1]]);
      }
    }

    const totalSegs = flatSegments.length;
    const chunks = Math.min(safeQty, Math.max(1, totalSegs));

    for (let i = 0; i < chunks; i++) {
      const s0 = Math.floor((i * totalSegs) / chunks);
      const s1 = Math.floor(((i + 1) * totalSegs) / chunks);
      if (s1 <= s0) continue;

      // Stitch contiguous segments into clean polylines
      const chunkPolys = [];
      let cur = [flatSegments[s0][0], flatSegments[s0][1]];
      chunkPolys.push(cur);
      for (let s = s0 + 1; s < s1; s++) {
        const seg = flatSegments[s];
        const prevEnd = cur[cur.length - 1];
        if (Math.hypot(prevEnd[0] - seg[0][0], prevEnd[1] - seg[0][1]) < 1e-4) {
          cur.push(seg[1]);
        } else {
          cur = [seg[0], seg[1]];
          chunkPolys.push(cur);
        }
      }

      const flatPts = chunkPolys.flat();
      const stats = polylineStats(flatPts);
      const len = chunkPolys.reduce((acc, p) => acc + polylineLength(p, false), 0);

      rawShapes.push({
        scale: len,
        radius: stats.radius,
        rotation: stats.angle,
        x: stats.cx,
        y: stats.cy,
        metrics: {
          segLen: len,
          verts: flatPts.length,
          heading: stats.angle,
          distCenter: Math.hypot(stats.cx - width / 2, stats.cy - height / 2),
        },
        closed: false,
        polylines: chunkPolys,
        pathD: multiPolylinesToPathD(chunkPolys, false),
      });
    }
  }

  const compactRules = String(rulesText).replace(/\n+/g, ' ; ');
  const formulaSummary = {
    title: `L-System Rewriting Grammar & Turtle (${preset.label})`,
    symbolic: [
      'ω₀ = Axiom,   ω_{d+1} = Rewrite(ω_d, Rules)',
      'Turtle: (x_{k+1}, y_{k+1}) = (x_k + L·cos θ_k, y_k + L·sin θ_k),   θ_{k+1} = θ_k ± δ',
    ],
    substituted: [
      `ω₀ = "${axiom}",   Rules: { ${compactRules} }   (draw: "${drawSymbols}")`,
      `δ = ${angle}°,  θ₀ = ${startAngle}°,  depth D = ${depth},  mode = ${renderMode}`,
    ],
  };

  const seriesDefs = [
    { key: 'segLen', label: 'Path Length', unit: 'cm', color: '#38bdf8', defaultSelected: true },
    { key: 'verts', label: 'Vertices', unit: 'pts', color: '#f472b6', defaultSelected: true },
    { key: 'heading', label: 'Heading', unit: '°', color: '#4ade80', defaultSelected: true },
    { key: 'distCenter', label: 'Dist Center', unit: 'cm', color: '#fbbf24', defaultSelected: true },
    { key: 'x', label: 'Mean X', unit: 'cm', color: '#a78bfa', defaultSelected: false },
    { key: 'y', label: 'Mean Y', unit: 'cm', color: '#2dd4bf', defaultSelected: false },
    { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
  ];

  return finalizeAlgorithmItems(rawShapes, params, {}, {
    seriesDefs,
    formulaSummary: { ...formulaSummary, presetLabel: preset.label },
  });
}
