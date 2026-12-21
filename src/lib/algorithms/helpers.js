import {
  line,
  curveBasis, curveBasisClosed, curveBasisOpen,
  curveBumpX, curveBumpY,
  curveBundle,
  curveCardinal, curveCardinalClosed, curveCardinalOpen,
  curveCatmullRom, curveCatmullRomClosed, curveCatmullRomOpen,
  curveLinear, curveLinearClosed,
  curveMonotoneX, curveMonotoneY,
  curveNatural,
  curveStep, curveStepAfter, curveStepBefore,
} from 'd3';
import { resolvePenIndex, getPenStrokeWidthCm, describePenRule } from '../pens';

const CURVE_MAP = {
  curveBasis,
  curveBasisClosed,
  curveBasisOpen,
  curveBumpX,
  curveBumpY,
  curveBundle: (r) => curveBundle.beta(r),
  curveCardinal: (r) => curveCardinal.tension(r),
  curveCardinalClosed: (r) => curveCardinalClosed.tension(r),
  curveCardinalOpen: (r) => curveCardinalOpen.tension(r),
  curveCatmullRom: (r) => curveCatmullRom.alpha(r),
  curveCatmullRomClosed: (r) => curveCatmullRomClosed.alpha(r),
  curveCatmullRomOpen: (r) => curveCatmullRomOpen.alpha(r),
  curveLinear,
  curveLinearClosed,
  curveMonotoneX,
  curveMonotoneY,
  curveNatural,
  curveStep,
  curveStepAfter,
  curveStepBefore,
};

const OPEN_COUNTERPART = {
  curveBasisClosed: 'curveBasis',
  curveCardinalClosed: 'curveCardinal',
  curveCatmullRomClosed: 'curveCatmullRom',
  curveLinearClosed: 'curveLinear',
};

function makeD3LineGenerator(curveName, roundness, isClosed) {
  let effectiveName = curveName || (isClosed ? 'curveLinearClosed' : 'curveLinear');
  if (!isClosed && OPEN_COUNTERPART[effectiveName]) {
    effectiveName = OPEN_COUNTERPART[effectiveName];
  }
  const selected = CURVE_MAP[effectiveName];
  const needsRoundness =
    effectiveName.indexOf('curveBundle') !== -1 ||
    effectiveName.indexOf('curveCardinal') !== -1 ||
    effectiveName.indexOf('curveCatmullRom') !== -1;

  const curveFn = typeof selected === 'function' && needsRoundness
    ? selected(Number.isFinite(Number(roundness)) ? Number(roundness) : 0.8)
    : selected;

  return {
    effectiveName,
    gen: line().curve(curveFn || curveLinear),
  };
}

/**
 * Convert an array of polylines into an SVG path string honoring the user's selected
 * D3 curve type & roundness. Automatically uses open curve variants on open strokes
 * so streamlines/orbits never draw unwanted closing chords.
 */
export function polylinesToCurvedPathD(polylines, { curve, roundness = 0.8, closed = false } = {}) {
  if (!Array.isArray(polylines) || polylines.length === 0) return '';

  const parts = [];
  for (let p = 0; p < polylines.length; p++) {
    const rawPoly = polylines[p];
    if (!rawPoly || rawPoly.length < 2) continue;

    const polyIsClosed = Boolean(closed) && rawPoly.length >= 3;
    const { effectiveName, gen } = makeD3LineGenerator(curve, roundness, polyIsClosed);

    // Avoid duplicate seam vertex on closed curves (prevents zero-length tangent kinks)
    let pts = rawPoly;
    if (
      polyIsClosed &&
      effectiveName.endsWith('Closed') &&
      rawPoly.length > 3 &&
      Math.hypot(
        rawPoly[0][0] - rawPoly[rawPoly.length - 1][0],
        rawPoly[0][1] - rawPoly[rawPoly.length - 1][1]
      ) < 1e-4
    ) {
      pts = rawPoly.slice(0, -1);
    }

    const d = gen(pts);
    if (d) parts.push(d);
  }
  return parts.join(' ');
}

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function lerpColor(hex1, hex2, t) {
  const c1 = (hex1 || '#ff0000').startsWith('#') ? hex1 : `#${hex1 || 'ff0000'}`;
  const c2 = (hex2 || '#0000ff').startsWith('#') ? hex2 : `#${hex2 || '0000ff'}`;
  const r1 = parseInt(c1.slice(1, 3), 16) || 0;
  const g1 = parseInt(c1.slice(3, 5), 16) || 0;
  const b1 = parseInt(c1.slice(5, 7), 16) || 0;
  const a1 = c1.length > 7 ? parseInt(c1.slice(7, 9), 16) : 255;

  const r2 = parseInt(c2.slice(1, 3), 16) || 0;
  const g2 = parseInt(c2.slice(3, 5), 16) || 0;
  const b2 = parseInt(c2.slice(5, 7), 16) || 0;
  const a2 = c2.length > 7 ? parseInt(c2.slice(7, 9), 16) : 255;

  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  const a = Math.round(a1 + (a2 - a1) * t);

  if (a < 255) {
    return '#' + [r, g, b, a].map((c) => c.toString(16).padStart(2, '0')).join('');
  }
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
}

export function fmtNum(n) {
  if (!Number.isFinite(n)) return '0';
  return (Math.round(n * 10000) / 10000).toString();
}

/**
 * Convert an array of [x, y] points into an SVG path string.
 */
export function pointsToPathD(points, closed = false) {
  if (!points || points.length < 2) return '';
  let d = `M${fmtNum(points[0][0])},${fmtNum(points[0][1])}`;
  for (let k = 1; k < points.length; k++) {
    d += `L${fmtNum(points[k][0])},${fmtNum(points[k][1])}`;
  }
  if (closed) d += 'Z';
  return d;
}

/**
 * Convert an array of sub-polylines (each an array of [x, y] points) into a single SVG path string.
 */
export function multiPolylinesToPathD(polylines, closed = false) {
  const parts = [];
  for (const poly of polylines) {
    const d = pointsToPathD(poly, closed);
    if (d) parts.push(d);
  }
  return parts.join(' ');
}

/**
 * Compute total polyline length in cm.
 */
export function polylineLength(points, closed = false) {
  if (!points || points.length < 2) return 0;
  let len = 0;
  for (let k = 1; k < points.length; k++) {
    const dx = points[k][0] - points[k - 1][0];
    const dy = points[k][1] - points[k - 1][1];
    len += Math.hypot(dx, dy);
  }
  if (closed && points.length > 2) {
    const dx = points[0][0] - points[points.length - 1][0];
    const dy = points[0][1] - points[points.length - 1][1];
    len += Math.hypot(dx, dy);
  }
  return len;
}

/**
 * Compute centroid and mean radius of a point list.
 */
export function polylineStats(points) {
  if (!points || points.length === 0) {
    return { cx: 0, cy: 0, radius: 0, angle: 0 };
  }
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p[0];
    sy += p[1];
  }
  const cx = sx / points.length;
  const cy = sy / points.length;

  let sr = 0;
  for (const p of points) {
    sr += Math.hypot(p[0] - cx, p[1] - cy);
  }
  const radius = sr / points.length;

  const first = points[0];
  const last = points[points.length - 1];
  const angle = (Math.atan2(last[1] - first[1], last[0] - first[0]) * 180) / Math.PI;
  return { cx, cy, radius, angle };
}

/**
 * Chaikin corner-cutting smoothing for plotter-friendly curves.
 */
export function chaikinSmooth(points, closed = false, iterations = 1) {
  if (!points || points.length < 3 || iterations <= 0) return points;
  let pts = points;
  for (let iter = 0; iter < iterations; iter++) {
    const next = [];
    const n = pts.length;
    if (!closed) next.push(pts[0]);
    const limit = closed ? n : n - 1;
    for (let i = 0; i < limit; i++) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % n];
      next.push([0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]]);
      next.push([0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]]);
    }
    if (!closed) next.push(pts[n - 1]);
    pts = next;
  }
  return pts;
}

/**
 * Uniformly scale and center a set of raw polylines into the physical cm paper bounds.
 */
export function fitPolylinesToPaper(polylines, widthCm, heightCm, marginRatio = 0.08) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const poly of polylines) {
    for (const pt of poly) {
      if (pt[0] < minX) minX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] > maxY) maxY = pt[1];
    }
  }

  if (!Number.isFinite(minX)) return polylines;
  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);
  const availW = widthCm * (1 - 2 * marginRatio);
  const availH = heightCm * (1 - 2 * marginRatio);
  const scale = Math.min(availW / spanX, availH / spanY);

  const cxRaw = (minX + maxX) / 2;
  const cyRaw = (minY + maxY) / 2;
  const cxPaper = widthCm / 2;
  const cyPaper = heightCm / 2;

  return polylines.map((poly) =>
    poly.map((pt) => [
      (pt[0] - cxRaw) * scale + cxPaper,
      (pt[1] - cyRaw) * scale + cyPaper,
    ])
  );
}

/**
 * Given raw generated shapes, assign pens, compute fills, and package into the
 * standard Rad Lines iteration item format used by Polygons, FormulaPlotter, and exports.
 */
export function finalizeAlgorithmItems(rawShapes, params, errors = {}, meta = {}) {
  const {
    width,
    height,
    pens,
    penMode,
    penStep,
    penFormula,
    fillEnabled,
    fillStartColor,
    fillEndColor,
  } = params;

  const safePens = Array.isArray(pens) && pens.length > 0
    ? pens
    : [{ id: 'pen-1', name: 'Black', color: '#111111', widthMm: 0.4, visible: true, range: '' }];

  const total = rawShapes.length;
  const penCounts = safePens.map(() => 0);
  const items = [];
  const outErrors = {
    scale: null,
    rotation: null,
    x: null,
    y: null,
    pen: null,
    customPath: null,
    ...errors,
  };

  for (let i = 0; i < total; i++) {
    const raw = rawShapes[i];
    const t = total <= 1 ? 0 : i / (total - 1);
    const scope = {
      i,
      n: total,
      t,
      w: width,
      h: height,
      cx: width / 2,
      cy: height / 2,
      p: safePens.length,
      v: raw.scale !== undefined ? raw.scale : 0,
      r: raw.radius !== undefined ? raw.radius : 0,
      a: raw.rotation !== undefined ? raw.rotation : 0,
      x: raw.x !== undefined ? raw.x : width / 2,
      y: raw.y !== undefined ? raw.y : height / 2,
      g: raw.group !== undefined ? raw.group : 0,
    };

    let penIndex;
    if (raw.preferredPenIndex !== undefined && penMode === 'cycle' && penStep === 1 && safePens.length > 1) {
      penIndex = ((raw.preferredPenIndex % safePens.length) + safePens.length) % safePens.length;
    } else {
      const penRes = resolvePenIndex({
        i,
        quantity: total,
        pens: safePens,
        penMode,
        penStep,
        penFormula,
        scope,
      });
      if (!outErrors.pen && penRes.error) outErrors.pen = penRes.error;
      penIndex = penRes.penIndex;
    }

    const pen = safePens[penIndex] || safePens[0];
    penCounts[penIndex] = (penCounts[penIndex] || 0) + 1;

    const fill = fillEnabled && raw.closed
      ? lerpColor(fillStartColor, fillEndColor, t)
      : 'none';

    const safeScale = Number.isFinite(raw.scale) ? raw.scale : 0;
    const safeRadius = Number.isFinite(raw.radius) ? raw.radius : 0;
    const safeRotation = Number.isFinite(raw.rotation) ? raw.rotation : 0;
    const safeX = Number.isFinite(raw.x) ? raw.x : width / 2;
    const safeY = Number.isFinite(raw.y) ? raw.y : height / 2;

    const itemPolys = raw.polylines || (raw.points && raw.points.length ? [raw.points] : []);
    const curvedPathD = itemPolys.length > 0 && params.curve
      ? polylinesToCurvedPathD(itemPolys, {
          curve: params.curve,
          roundness: params.roundness,
          closed: Boolean(raw.closed),
        })
      : (raw.pathD || '');

    items.push({
      i,
      scale: safeScale,
      radius: safeRadius,
      rotation: safeRotation,
      x: safeX,
      y: safeY,
      metrics: {
        scale: safeScale,
        radius: safeRadius,
        rotation: safeRotation,
        x: safeX,
        y: safeY,
        ...(raw.metrics || {}),
        penLayer: penIndex + 1,
      },
      penIndex,
      penId: pen.id,
      penColor: pen.color,
      penWidthMm: pen.widthMm,
      penWidthCm: getPenStrokeWidthCm(pen),
      penVisible: pen.visible !== false,
      fill,
      closed: Boolean(raw.closed),
      points: raw.points || [],
      polylines: itemPolys,
      pathD: curvedPathD || raw.pathD || '',
    });
  }

  const penRule = describePenRule({ pens: safePens, penMode, penStep, penFormula, quantity: total });
  const formulaSummary = meta.formulaSummary
    ? { ...meta.formulaSummary, penRule }
    : null;

  return {
    items,
    errors: outErrors,
    penCounts,
    useRadial: false,
    seriesDefs: meta.seriesDefs || null,
    formulaSummary,
  };
}
