import { createSafeguard } from './safeguard';
import { getPenStrokeWidthCm, describePenRule } from './pens';
import { fmtNum } from './algorithms/helpers';
import { mathHtml, numStr } from './prettyFormula';

const COMMON_PARAMS = [
  { key: 'seed', label: 'Random Seed', target: 'root', kind: 'number', integer: true, defaultStart: 1, defaultEnd: 16, defaultCount: 4 },
  { key: 'quantity', label: 'Quantity / Steps', target: 'root', kind: 'number', integer: true, defaultStart: 8, defaultEnd: 32, defaultCount: 4 },
  { key: 'roundness', label: 'Roundness', target: 'root', kind: 'number', defaultStart: -1.5, defaultEnd: 1.5, defaultCount: 4 },
];

const ALGO_PARAMS = {
  'rad-lines': [
    { key: 'sides', label: 'Number of Sides', target: 'root', kind: 'number', integer: true, defaultStart: 3, defaultEnd: 8, defaultCount: 4 },
    { key: 'minRadius', label: 'Min Radius (cm)', target: 'root', kind: 'number', defaultStart: 0.5, defaultEnd: 3.5, defaultCount: 4 },
    { key: 'minAngle', label: 'Starting Angle (°)', target: 'root', kind: 'number', defaultStart: 0, defaultEnd: 90, defaultCount: 4 },
    { key: 'maxAngle', label: 'Arc Extent (°)', target: 'root', kind: 'number', defaultStart: 120, defaultEnd: 360, defaultCount: 4 },
    { key: 'scaleFormula', label: 'Scale Formula', target: 'root', kind: 'string', defaultList: 'i*0.15, i*0.25, i*0.35, sin(i/2)*2' },
    { key: 'rotationFormula', label: 'Rotation Formula', target: 'root', kind: 'string', defaultList: '0, i*3, 10*sin(i/2), i*12' },
  ],
  superformula: [
    { key: 'mFormula', label: 'm (Lobes)', target: 'algoConfig', kind: 'number', defaultStart: 3, defaultEnd: 9, defaultCount: 4 },
    { key: 'n1Formula', label: 'n1', target: 'algoConfig', kind: 'number', defaultStart: 0.3, defaultEnd: 2.4, defaultCount: 4 },
    { key: 'n2Formula', label: 'n2', target: 'algoConfig', kind: 'number', defaultStart: 0.5, defaultEnd: 3.5, defaultCount: 4 },
    { key: 'n3Formula', label: 'n3', target: 'algoConfig', kind: 'number', defaultStart: 0.5, defaultEnd: 3.5, defaultCount: 4 },
    { key: 'a', label: 'Param a', target: 'algoConfig', kind: 'number', defaultStart: 0.6, defaultEnd: 1.8, defaultCount: 4 },
    { key: 'b', label: 'Param b', target: 'algoConfig', kind: 'number', defaultStart: 0.6, defaultEnd: 1.8, defaultCount: 4 },
    { key: 'roseP', label: 'Rose p', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 3, defaultEnd: 9, defaultCount: 4 },
    { key: 'roseQ', label: 'Rose q', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 1, defaultEnd: 5, defaultCount: 4 },
    { key: 'samples', label: 'Samples / Curve', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 10, defaultEnd: 64, defaultCount: 4 },
  ],
  harmonograph: [
    { key: 'f1', label: 'Freq X1 (f1)', target: 'algoConfig', kind: 'number', defaultStart: 1.0, defaultEnd: 4.0, defaultCount: 4 },
    { key: 'f2', label: 'Freq X2 (f2)', target: 'algoConfig', kind: 'number', defaultStart: 1.0, defaultEnd: 4.0, defaultCount: 4 },
    { key: 'f3', label: 'Freq Y1 (f3)', target: 'algoConfig', kind: 'number', defaultStart: 1.0, defaultEnd: 4.0, defaultCount: 4 },
    { key: 'p2', label: 'Phase 2 (°)', target: 'algoConfig', kind: 'number', defaultStart: 0, defaultEnd: 180, defaultCount: 4 },
    { key: 'damping', label: 'Damping', target: 'algoConfig', kind: 'number', defaultStart: 0.002, defaultEnd: 0.02, defaultCount: 4 },
    { key: 'R', label: 'Spirograph R', target: 'algoConfig', kind: 'number', defaultStart: 4, defaultEnd: 10, defaultCount: 4 },
    { key: 'r', label: 'Spirograph r', target: 'algoConfig', kind: 'number', defaultStart: 1, defaultEnd: 4, defaultCount: 4 },
    { key: 'd', label: 'Spirograph d', target: 'algoConfig', kind: 'number', defaultStart: 1, defaultEnd: 6, defaultCount: 4 },
  ],
  lsystem: [
    { key: 'depth', label: 'Recursion Depth', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 1, defaultEnd: 4, defaultCount: 4 },
    { key: 'angle', label: 'Turn Angle (°)', target: 'algoConfig', kind: 'number', defaultStart: 45, defaultEnd: 120, defaultCount: 4 },
    { key: 'startAngle', label: 'Start Angle (°)', target: 'algoConfig', kind: 'number', defaultStart: 0, defaultEnd: 90, defaultCount: 4 },
  ],
  'differential-growth': [
    { key: 'repulsionRadius', label: 'Repulsion (cm)', target: 'algoConfig', kind: 'number', defaultStart: 0.6, defaultEnd: 2.0, defaultCount: 3 },
    { key: 'growthForce', label: 'Growth Force', target: 'algoConfig', kind: 'number', defaultStart: 0.15, defaultEnd: 0.6, defaultCount: 3 },
    { key: 'noiseStrength', label: 'Noise Bias', target: 'algoConfig', kind: 'number', defaultStart: 0, defaultEnd: 0.8, defaultCount: 3 },
    { key: 'stepsPerContour', label: 'Steps / Ring', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 2, defaultEnd: 8, defaultCount: 3 },
  ],
  'flow-field': [
    { key: 'noiseScale', label: 'Noise Scale', target: 'algoConfig', kind: 'number', defaultStart: 0.05, defaultEnd: 0.35, defaultCount: 4 },
    { key: 'octaves', label: 'Octaves', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 1, defaultEnd: 4, defaultCount: 4 },
    { key: 'minSpacingCm', label: 'Min Spacing (cm)', target: 'algoConfig', kind: 'number', defaultStart: 0.2, defaultEnd: 0.8, defaultCount: 4 },
    { key: 'maxSteps', label: 'Max Steps', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 25, defaultEnd: 140, defaultCount: 4 },
  ],
  'flow-lines': [
    { key: 'bound', label: 'Domain Extent', target: 'algoConfig', kind: 'number', defaultStart: 2, defaultEnd: 8, defaultCount: 4 },
    { key: 'dSep', label: 'Separation (dSep)', target: 'algoConfig', kind: 'number', defaultStart: 0.25, defaultEnd: 0.85, defaultCount: 4 },
    { key: 'dTestRatio', label: 'Test Ratio', target: 'algoConfig', kind: 'number', defaultStart: 0.35, defaultEnd: 0.85, defaultCount: 4 },
    { key: 'xFormula', label: 'vx(x, y) Formula', target: 'algoConfig', kind: 'string', defaultList: 'cos(y), sin(y) - 0.2*x, cos(cos(y) - x*y), -y' },
    { key: 'yFormula', label: 'vy(x, y) Formula', target: 'algoConfig', kind: 'string', defaultList: 'x, cos(x) - 0.2*y, sin(x*y), x - 0.2*y' },
  ],
  attractor: [
    { key: 'a', label: 'Param a', target: 'algoConfig', kind: 'number', defaultStart: -2.2, defaultEnd: -0.8, defaultCount: 4 },
    { key: 'b', label: 'Param b', target: 'algoConfig', kind: 'number', defaultStart: 0.4, defaultEnd: 2.2, defaultCount: 4 },
    { key: 'c', label: 'Param c', target: 'algoConfig', kind: 'number', defaultStart: -1.2, defaultEnd: 1.8, defaultCount: 4 },
    { key: 'd', label: 'Param d', target: 'algoConfig', kind: 'number', defaultStart: -2.0, defaultEnd: 1.5, defaultCount: 4 },
    { key: 'yaw', label: '3D Yaw (°)', target: 'algoConfig', kind: 'number', defaultStart: 0, defaultEnd: 135, defaultCount: 4 },
    { key: 'pitch', label: '3D Pitch (°)', target: 'algoConfig', kind: 'number', defaultStart: -30, defaultEnd: 60, defaultCount: 4 },
  ],
  'reaction-diffusion': [
    { key: 'feed', label: 'Feed Rate (f)', target: 'algoConfig', kind: 'number', defaultStart: 0.028, defaultEnd: 0.068, defaultCount: 3 },
    { key: 'kill', label: 'Kill Rate (k)', target: 'algoConfig', kind: 'number', defaultStart: 0.056, defaultEnd: 0.065, defaultCount: 3 },
    { key: 'levels', label: 'Isoline Levels', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 1, defaultEnd: 5, defaultCount: 3 },
  ],
  tilings: [
    { key: 'gridSize', label: 'Grid Columns', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 4, defaultEnd: 12, defaultCount: 4 },
    { key: 'subdivisions', label: 'Depth / Subdiv', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 1, defaultEnd: 4, defaultCount: 4 },
    { key: 'splitProb', label: 'Split Prob', target: 'algoConfig', kind: 'number', defaultStart: 0.2, defaultEnd: 0.8, defaultCount: 4 },
    { key: 'concentricArcs', label: 'Concentric / Hatch', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 1, defaultEnd: 4, defaultCount: 4 },
  ],
  'voronoi-tsp': [
    { key: 'pointCount', label: 'Points', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 30, defaultEnd: 180, defaultCount: 4 },
    { key: 'lloydIterations', label: 'Lloyd Iters', target: 'algoConfig', kind: 'number', integer: true, defaultStart: 0, defaultEnd: 9, defaultCount: 4 },
    { key: 'cellInset', label: 'Cell Inset', target: 'algoConfig', kind: 'number', defaultStart: 0, defaultEnd: 0.3, defaultCount: 4 },
  ],
};

export function getSweepableParameters(algorithm) {
  return [...(ALGO_PARAMS[algorithm] || []), ...COMMON_PARAMS];
}

export function createDefaultGridConfig() {
  return {
    enabled: false,
    colParam: 'sides',
    colMode: 'range', // 'range' | 'list'
    colStart: 3,
    colEnd: 6,
    colCount: 4,
    colList: '3, 4, 5, 6',
    rowParam: 'none', // 'none' for 1D strip, or param key for 2D grid
    rowMode: 'range',
    rowStart: -1,
    rowEnd: 1,
    rowCount: 3,
    rowList: '-1, 0, 1',
    marginCm: 1.5,
    gapCm: 0.6,
    showFrames: true,
    showLabels: true,
  };
}

export function resolveAxisValues(paramDef, { mode, start, end, count, list }) {
  if (!paramDef) return [null];
  if (mode === 'list' || paramDef.kind === 'string') {
    const rawParts = String(list || paramDef.defaultList || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s !== '');
    if (rawParts.length === 0) return [paramDef.defaultStart ?? 1];
    if (paramDef.kind === 'string') return rawParts;
    return rawParts
      .map((s) => {
        const n = Number(s);
        return Number.isFinite(n) ? (paramDef.integer ? Math.round(n) : n) : null;
      })
      .filter((v) => v !== null);
  }

  const nCount = Math.max(1, Math.min(20, Math.floor(Number(count) || 3)));
  const sVal = Number.isFinite(Number(start)) ? Number(start) : (paramDef.defaultStart ?? 1);
  const eVal = Number.isFinite(Number(end)) ? Number(end) : (paramDef.defaultEnd ?? 5);
  if (nCount === 1) return [paramDef.integer ? Math.round(sVal) : sVal];

  const vals = [];
  for (let i = 0; i < nCount; i++) {
    const raw = sVal + ((eVal - sVal) * i) / (nCount - 1);
    vals.push(paramDef.integer ? Math.round(raw) : Number(raw.toFixed(4)));
  }
  return vals;
}

/**
 * Exact pure-JS affine transform of an absolute SVG path string (M, L, H, V, C, Q, Z).
 * Maps (x, y) -> ((x + preDx) * scale + tx, (y + preDy) * scale + ty).
 */
export function transformSvgPathD(pathD, scale, tx, ty, preDx = 0, preDy = 0) {
  if (!pathD || typeof pathD !== 'string') return '';
  const tokens = pathD.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return '';

  const out = [];
  let idx = 0;
  let cmd = '';

  const mapX = (x) => fmtNum((x + preDx) * scale + tx);
  const mapY = (y) => fmtNum((y + preDy) * scale + ty);
  const nextNum = () => parseFloat(tokens[idx++]);
  const isCmd = (t) => /^[a-zA-Z]$/.test(t);

  while (idx < tokens.length) {
    if (isCmd(tokens[idx])) {
      cmd = tokens[idx++];
      if (cmd === 'Z' || cmd === 'z') {
        out.push('Z');
        cmd = '';
        continue;
      }
      out.push(cmd);
    }
    switch (cmd) {
      case 'M':
      case 'L':
      case 'T': {
        const x = nextNum();
        const y = nextNum();
        out.push(`${mapX(x)},${mapY(y)}`);
        break;
      }
      case 'H': {
        const x = nextNum();
        out.push(mapX(x));
        break;
      }
      case 'V': {
        const y = nextNum();
        out.push(mapY(y));
        break;
      }
      case 'Q':
      case 'S': {
        const x1 = nextNum(), y1 = nextNum();
        const x2 = nextNum(), y2 = nextNum();
        out.push(`${mapX(x1)},${mapY(y1)},${mapX(x2)},${mapY(y2)}`);
        break;
      }
      case 'C': {
        const x1 = nextNum(), y1 = nextNum();
        const x2 = nextNum(), y2 = nextNum();
        const x3 = nextNum(), y3 = nextNum();
        out.push(`${mapX(x1)},${mapY(y1)},${mapX(x2)},${mapY(y2)},${mapX(x3)},${mapY(y3)}`);
        break;
      }
      default:
        idx++;
        break;
    }
  }
  return out.join(' ');
}

function measureSvgPathBounds(d, preDx, preDy, bounds) {
  if (!d) return;
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return;
  let idx = 0;
  let cmd = '';
  const update = (x, y) => {
    const gx = x + preDx;
    const gy = y + preDy;
    if (!Number.isFinite(gx) || !Number.isFinite(gy)) return;
    if (gx < bounds.minX) bounds.minX = gx;
    if (gx > bounds.maxX) bounds.maxX = gx;
    if (gy < bounds.minY) bounds.minY = gy;
    if (gy > bounds.maxY) bounds.maxY = gy;
    bounds.hasPoints = true;
  };
  const nextNum = () => {
    if (idx >= tokens.length) return 0;
    const v = parseFloat(tokens[idx++]);
    return Number.isFinite(v) ? v : 0;
  };
  let curX = 0;
  let curY = 0;
  while (idx < tokens.length) {
    const tok = tokens[idx];
    if (/^[a-zA-Z]$/.test(tok)) {
      cmd = tok;
      idx++;
      if (cmd === 'Z' || cmd === 'z') continue;
    }
    switch (cmd) {
      case 'M':
      case 'L':
      case 'T': {
        curX = nextNum();
        curY = nextNum();
        update(curX, curY);
        if (cmd === 'M') cmd = 'L';
        break;
      }
      case 'H': {
        curX = nextNum();
        update(curX, curY);
        break;
      }
      case 'V': {
        curY = nextNum();
        update(curX, curY);
        break;
      }
      case 'Q':
      case 'S': {
        update(nextNum(), nextNum());
        curX = nextNum();
        curY = nextNum();
        update(curX, curY);
        break;
      }
      case 'C': {
        update(nextNum(), nextNum());
        update(nextNum(), nextNum());
        curX = nextNum();
        curY = nextNum();
        update(curX, curY);
        break;
      }
      default:
        idx++;
        break;
    }
  }
}

function choose1DGridLayout(count, width, height) {
  if (count <= 1) return { cols: 1, rows: 1 };
  const targetRatio = width / Math.max(0.1, height);
  let bestCols = count;
  let bestRows = 1;
  let bestScore = Infinity;
  for (let c = 1; c <= count; c++) {
    const r = Math.ceil(count / c);
    const cellRatio = (width / c) / Math.max(0.1, height / r);
    const emptyPenalty = (c * r - count) * 0.35;
    const aspectPenalty = Math.abs(Math.log(Math.max(0.05, cellRatio)));
    const score = aspectPenalty + emptyPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestCols = c;
      bestRows = r;
    }
  }
  return { cols: bestCols, rows: bestRows };
}

function applyParamOverride(baseParams, paramDef, val) {
  if (!paramDef || val === null || val === undefined) return baseParams;
  if (paramDef.target === 'algoConfig') {
    const algId = baseParams.algorithm;
    const prevCfg = (baseParams.algoConfigs && baseParams.algoConfigs[algId]) || {};
    const nextVal = paramDef.key.endsWith('Formula') ? String(val) : val;
    return {
      ...baseParams,
      algoConfigs: {
        ...baseParams.algoConfigs,
        [algId]: {
          ...prevCfg,
          [paramDef.key]: nextVal,
        },
      },
    };
  }
  return {
    ...baseParams,
    [paramDef.key]: val,
  };
}

export function generateParameterGrid(baseParams, gridConfig, runSingleFn) {
  const { width, height, pens, penMode, penStep, penFormula } = baseParams;
  const safePens = Array.isArray(pens) && pens.length > 0
    ? pens
    : [{ id: 'pen-1', name: 'Black', color: '#111111', widthMm: 0.4, visible: true, range: '' }];

  const sweepable = getSweepableParameters(baseParams.algorithm);
  const colDef = sweepable.find((p) => p.key === gridConfig.colParam) || sweepable[0];
  const rowDef = gridConfig.rowParam && gridConfig.rowParam !== 'none'
    ? sweepable.find((p) => p.key === gridConfig.rowParam) || null
    : null;

  const colVals = resolveAxisValues(colDef, {
    mode: gridConfig.colMode,
    start: gridConfig.colStart,
    end: gridConfig.colEnd,
    count: gridConfig.colCount,
    list: gridConfig.colList,
  });

  const rowVals = rowDef
    ? resolveAxisValues(rowDef, {
        mode: gridConfig.rowMode,
        start: gridConfig.rowStart,
        end: gridConfig.rowEnd,
        count: gridConfig.rowCount,
        list: gridConfig.rowList,
      })
    : [null];

  const is2D = Boolean(rowDef);
  const layout1D = !is2D ? choose1DGridLayout(colVals.length, width, height) : null;
  const cols = is2D ? Math.max(1, colVals.length) : layout1D.cols;
  const rows = is2D ? Math.max(1, rowVals.length) : layout1D.rows;

  const margin = Math.max(0.2, Math.min(Math.min(width, height) * 0.25, Number(gridConfig.marginCm) || 1.5));
  const gap = Math.max(0, Number(gridConfig.gapCm) ?? 0.6);
  const labelTopOffset = gridConfig.showLabels ? Math.min(1.2, Math.max(0.65, margin * 0.6)) : 0;
  const labelLeftOffset = gridConfig.showLabels && is2D ? Math.min(1.8, Math.max(0.9, margin * 0.75)) : 0;
  const rowGap = !is2D && gridConfig.showLabels ? Math.max(gap, 0.95) : gap;

  const startX = margin + labelLeftOffset;
  const startY = margin + labelTopOffset;
  const availW = Math.max(1, width - startX - margin - (cols - 1) * gap);
  const availH = Math.max(1, height - startY - margin - (rows - 1) * rowGap);
  const cellW = availW / cols;
  const cellH = availH / rows;

  const gridSafeguard = createSafeguard({
    maxVertices: 380000,
    maxItems: 8000,
    maxMs: 4500,
  });

  const gridLabels = { cols: [], rows: [] };
  let mergedErrors = {};

  // Build list of grid cells to evaluate
  const cellSpecs = [];
  if (is2D) {
    for (let c = 0; c < cols; c++) {
      const cx = startX + c * (cellW + gap) + cellW / 2;
      gridLabels.cols.push({
        x: cx,
        y: Math.max(0.45, startY - 0.3),
        text: `${colDef.label}: ${colVals[c]}`,
      });
    }
    for (let r = 0; r < rows; r++) {
      const cy = startY + r * (cellH + rowGap) + cellH / 2;
      gridLabels.rows.push({
        x: Math.max(0.35, startX - 0.35),
        y: cy,
        text: `${rowDef.label}: ${rowVals[r]}`,
      });
      for (let c = 0; c < cols; c++) {
        cellSpecs.push({ r, c, colVal: colVals[c], rowVal: rowVals[r] });
      }
    }
  } else {
    for (let idx = 0; idx < colVals.length; idx++) {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const cellX = startX + c * (cellW + gap);
      const cellY = startY + r * (cellH + rowGap);
      gridLabels.cols.push({
        x: cellX + cellW / 2,
        y: Math.max(0.45, cellY - 0.25),
        text: `${colDef.label}: ${colVals[idx]}`,
      });
      cellSpecs.push({ r, c, colVal: colVals[idx], rowVal: null });
    }
  }

  // Pass 1: evaluate all cells and compute unified artwork bounding box
  const evaluated = [];
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, hasPoints: false };

  for (const spec of cellSpecs) {
    if (gridSafeguard.shouldStop(true)) break;

    let cellParams = applyParamOverride(baseParams, colDef, spec.colVal);
    if (is2D) {
      cellParams = applyParamOverride(cellParams, rowDef, spec.rowVal);
    }

    const cellRes = runSingleFn({
      ...cellParams,
      safeguard: gridSafeguard,
    });

    if (cellRes && cellRes.errors) {
      mergedErrors = { ...mergedErrors, ...cellRes.errors };
    }

    const preDx = cellRes && cellRes.useRadial ? width / 2 : 0;
    const preDy = cellRes && cellRes.useRadial ? height / 2 : 0;
    const cellItems = (cellRes && cellRes.items) || [];
    for (const it of cellItems) {
      if (!it.pathD || it.penVisible === false) continue;
      measureSvgPathBounds(it.pathD, preDx, preDy, bounds);
    }

    evaluated.push({ spec, cellRes, cellItems, preDx, preDy });
  }

  // Shared uniform scale across all cells so relative sizes stay accurate while filling each cell tightly
  const srcMinX = bounds.hasPoints ? bounds.minX : 0;
  const srcMinY = bounds.hasPoints ? bounds.minY : 0;
  const srcW = bounds.hasPoints ? Math.max(0.1, bounds.maxX - bounds.minX) : Math.max(0.1, width);
  const srcH = bounds.hasPoints ? Math.max(0.1, bounds.maxY - bounds.minY) : Math.max(0.1, height);

  const innerPadRatio = 0.07;
  const innerW = cellW * (1 - 2 * innerPadRatio);
  const innerH = cellH * (1 - 2 * innerPadRatio);
  const scaleToCell = Math.min(innerW / srcW, innerH / srcH);
  const fittedW = srcW * scaleToCell;
  const fittedH = srcH * scaleToCell;

  // Pass 2: pack transformed cell paths into each grid slot
  const items = [];
  const penCounts = safePens.map(() => 0);
  let itemIdx = 0;

  for (const entry of evaluated) {
    const { spec, cellItems, preDx, preDy } = entry;
    const cellX = startX + spec.c * (cellW + gap);
    const cellY = startY + spec.r * (cellH + rowGap);
    const tx = cellX + (cellW - fittedW) / 2 - srcMinX * scaleToCell;
    const ty = cellY + (cellH - fittedH) / 2 - srcMinY * scaleToCell;

    const byPen = new Map();
    for (const it of cellItems) {
      if (!it.pathD || it.penVisible === false) continue;
      const transformed = transformSvgPathD(it.pathD, scaleToCell, tx, ty, preDx, preDy);
      if (!transformed) continue;
      let arr = byPen.get(it.penIndex);
      if (!arr) {
        arr = [];
        byPen.set(it.penIndex, arr);
      }
      arr.push(transformed);
    }

    // Optional plotter cell frame on Pen 1
    if (gridConfig.showFrames) {
      const frameD = `M${fmtNum(cellX)},${fmtNum(cellY)} L${fmtNum(cellX + cellW)},${fmtNum(cellY)} L${fmtNum(cellX + cellW)},${fmtNum(cellY + cellH)} L${fmtNum(cellX)},${fmtNum(cellY + cellH)} Z`;
      let arr0 = byPen.get(0);
      if (!arr0) {
        arr0 = [];
        byPen.set(0, arr0);
      }
      arr0.unshift(frameD);
    }

    const colNum = Number(spec.colVal);
    const rowNum = is2D ? Number(spec.rowVal) : spec.r;
    const cellCx = cellX + cellW / 2;
    const cellCy = cellY + cellH / 2;

    for (const [penIdx, pathList] of byPen.entries()) {
      const pen = safePens[penIdx] || safePens[0];
      penCounts[penIdx] = (penCounts[penIdx] || 0) + 1;
      items.push({
        i: itemIdx++,
        scale: Number.isFinite(colNum) ? colNum : spec.c,
        radius: cellItems.length,
        rotation: Number.isFinite(rowNum) ? rowNum : spec.r,
        x: cellCx,
        y: cellCy,
        metrics: {
          colVal: Number.isFinite(colNum) ? colNum : spec.c,
          rowVal: Number.isFinite(rowNum) ? rowNum : spec.r,
          cellPaths: cellItems.length,
          x: cellCx,
          y: cellCy,
          penLayer: penIdx + 1,
        },
        penIndex: penIdx,
        penId: pen.id,
        penColor: pen.color,
        penWidthMm: pen.widthMm,
        penWidthCm: getPenStrokeWidthCm(pen),
        penVisible: pen.visible !== false,
        fill: 'none',
        closed: false,
        points: [],
        pathD: pathList.join(' '),
      });
    }
  }

  const colSummary = `${colDef.label} ∈ [${colVals.join(', ')}]`;
  const rowSummary = is2D ? `${rowDef.label} ∈ [${rowVals.join(', ')}]` : `1D auto-wrapped (${rows} × ${cols} sheet)`;
  const penRule = describePenRule({ pens: safePens, penMode, penStep, penFormula, quantity: items.length });

  const formulaSummary = {
    title: `Parameter Search Grid (${cellSpecs.length} variations · ${rows} × ${cols} layout)`,
    general: [
      mathHtml('Grid(r, c) = ScaleToCell( Alg( X = x_c , Y = y_r ) )'),
    ],
    active: [
      mathHtml(`Columns (${cols}): ${colSummary}`),
      mathHtml(`Rows (${rows}): ${rowSummary}`),
    ],
    badges: [
      `Cell: ${numStr(cellW, 2)} × ${numStr(cellH, 2)} cm`,
      `Scale: ${numStr(scaleToCell * 100, 1)}%`,
      `Paper: ${numStr(width, 2)} × ${numStr(height, 2)} cm`,
      penRule,
    ],
    penRule,
  };

  const seriesDefs = [
    { key: 'colVal', label: `Col: ${colDef.label}`, unit: '', color: '#38bdf8', defaultSelected: true },
    ...(rowDef ? [{ key: 'rowVal', label: `Row: ${rowDef.label}`, unit: '', color: '#f472b6', defaultSelected: true }] : []),
    { key: 'cellPaths', label: 'Cell Paths', unit: '#', color: '#4ade80', defaultSelected: true },
    { key: 'x', label: 'Cell X', unit: 'cm', color: '#fbbf24', defaultSelected: !rowDef },
    { key: 'y', label: 'Cell Y', unit: 'cm', color: '#a78bfa', defaultSelected: false },
    { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', isStep: true, defaultSelected: false },
  ];

  const stats = gridSafeguard.getStats();
  return {
    items,
    errors: mergedErrors,
    penCounts,
    useRadial: false,
    seriesDefs,
    formulaSummary,
    gridLabels: gridConfig.showLabels ? gridLabels : null,
    safeguard: stats,
  };
}
