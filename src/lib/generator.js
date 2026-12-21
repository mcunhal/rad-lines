import {
  line, radialLine,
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
import Randoma from 'randoma';
import math from './math';
import { resolvePenIndex, getPenStrokeWidthCm, describePenRule } from './pens';

const curveMap = {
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

function degreesToRadians(degrees) {
  return degrees * (Math.PI / 180);
}

function lerpColor(hex1, hex2, t) {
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

function generateRandomizedBasePoints(seed, maxAngle, minRadius, maxRadius, breaks) {
  const safeSeed = Number.isFinite(Number(seed)) ? Math.max(1, Math.floor(Number(seed))) : 10;
  const random = new Randoma({ seed: safeSeed });
  const lo = Math.min(minRadius, maxRadius);
  const hi = Math.max(minRadius, maxRadius);

  const points = [];
  const slice = degreesToRadians(maxAngle) / Math.max(1, breaks);

  for (let k = 0; k <= breaks; k++) {
    const r = hi - lo < 1e-9 ? lo : random.floatInRange(lo, hi);
    points.push([k * slice, r]);
  }
  if (points.length > 1) {
    points[0][1] = points[points.length - 1][1];
  }
  return points;
}

function transformRadialPoints(points, scaleIncrement, rotationIncrement) {
  const rotRad = degreesToRadians(rotationIncrement);
  return points.map((point) => [rotRad + point[0], scaleIncrement + point[1]]);
}

function createPolygonPoints(x, y, numOfSides, radius, minAngle, maxAngle) {
  const arr = [];
  const sides = Math.max(1, Math.floor(numOfSides));
  const maxAngleRad = degreesToRadians(maxAngle);
  const minAngleRad = degreesToRadians(minAngle);
  for (let k = 0; k < sides; k++) {
    const t = (maxAngleRad / sides) * k + minAngleRad;
    arr.push([x + radius * Math.sin(t), y + radius * Math.cos(t)]);
  }
  return arr;
}

let cachedCustomPathKey = '';
let cachedCustomPathPoints = null;

function getCustomPathPoints(pathStr, numPoints = 100) {
  const key = `${pathStr}::${numPoints}`;
  if (key === cachedCustomPathKey && cachedCustomPathPoints) {
    return cachedCustomPathPoints;
  }
  if (typeof document === 'undefined') return [];
  let tempSvg = null;
  try {
    tempSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    tempSvg.style.position = 'absolute';
    tempSvg.style.width = '0';
    tempSvg.style.height = '0';
    tempSvg.style.visibility = 'hidden';
    const tempPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    tempPath.setAttribute('d', pathStr);
    tempSvg.appendChild(tempPath);
    document.body.appendChild(tempSvg);

    const pathLength = tempPath.getTotalLength();
    if (!Number.isFinite(pathLength) || pathLength <= 0) {
      return [];
    }
    const points = [];
    for (let k = 0; k < numPoints; k++) {
      const pt = tempPath.getPointAtLength((pathLength * k) / (numPoints - 1));
      points.push([pt.x, pt.y]);
    }
    cachedCustomPathKey = key;
    cachedCustomPathPoints = points;
    return points;
  } catch (e) {
    return [];
  } finally {
    if (tempSvg && tempSvg.parentNode) {
      tempSvg.parentNode.removeChild(tempSvg);
    }
  }
}

function transformCustomPathPoints(points, scale, rotation, tx, ty) {
  const rad = degreesToRadians(rotation);
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  return points.map((p) => {
    const xScaled = p[0] * scale;
    const yScaled = p[1] * scale;
    const xRotated = xScaled * cosR - yScaled * sinR;
    const yRotated = xScaled * sinR + yScaled * cosR;
    return [xRotated + tx, yRotated + ty];
  });
}

function getD3PathGenerator(curveName, roundness, isRadial) {
  const pathGen = isRadial ? radialLine() : line();
  const selected = curveMap[curveName];
  const needsRoundness =
    curveName.indexOf('curveBundle') !== -1 ||
    curveName.indexOf('curveCardinal') !== -1 ||
    curveName.indexOf('curveCatmullRom') !== -1;

  const curveFn = typeof selected === 'function' && needsRoundness
    ? selected(roundness)
    : selected;

  return pathGen.curve(curveFn || curveLinear);
}

function compileSafe(formula) {
  try {
    return { compiled: math.compile(String(formula || '0')), error: null };
  } catch (e) {
    return { compiled: null, error: e.message || String(e) };
  }
}

function evalCompiled(compiledObj, scope, fallback = 0) {
  if (!compiledObj.compiled) {
    return { value: fallback, error: compiledObj.error };
  }
  try {
    const val = Number(compiledObj.compiled.evaluate(scope));
    if (!Number.isFinite(val)) {
      return { value: fallback, error: 'Formula evaluated to non-finite number' };
    }
    return { value: val, error: null };
  } catch (e) {
    return { value: fallback, error: e.message || String(e) };
  }
}

/**
 * Generates all iterations (i = 0 .. quantity - 1) in real cm coordinates,
 * along with evaluated formula series, pen assignments, and any formula errors.
 */
export function generateIterations(params) {
  const {
    width,
    height,
    quantity,
    sides,
    minRadius,
    maxRadius,
    minAngle,
    maxAngle,
    roundness,
    curve,
    randomize,
    seed,
    customPath,
    scaleFormula,
    rotationFormula,
    xPositionFormula,
    yPositionFormula,
    fillEnabled,
    fillStartColor,
    fillEndColor,
    pens,
    penMode,
    penStep,
    penFormula,
    safeguard,
  } = params;

  const safeQuantity = Math.max(1, Math.floor(Number(quantity) || 1));
  const safePens = Array.isArray(pens) && pens.length > 0
    ? pens
    : [{ id: 'pen-1', name: 'Black', color: '#000000', widthMm: 0.4, visible: true, range: '' }];

  math.config({ randomSeed: String(seed || 10) });

  const errors = {
    scale: null,
    rotation: null,
    x: null,
    y: null,
    pen: null,
    customPath: null,
  };

  const scaleC = compileSafe(scaleFormula);
  const rotC = compileSafe(rotationFormula);
  const xC = compileSafe(xPositionFormula);
  const yC = compileSafe(yPositionFormula);

  if (scaleC.error) errors.scale = scaleC.error;
  if (rotC.error) errors.rotation = rotC.error;
  if (xC.error) errors.x = xC.error;
  if (yC.error) errors.y = yC.error;

  const hasCustomPath = Boolean(customPath && customPath.trim() !== '');
  const baseCustomPoints = hasCustomPath ? getCustomPathPoints(customPath.trim(), 100) : [];
  if (hasCustomPath && baseCustomPoints.length === 0) {
    errors.customPath = 'Could not parse custom SVG path';
  }

  const useRadial = !hasCustomPath && Boolean(randomize);
  const originalRadialPoints = useRadial
    ? generateRandomizedBasePoints(seed, maxAngle, minRadius, maxRadius, sides)
    : [];

  const pathGen = getD3PathGenerator(curve, roundness, useRadial);

  const penCounts = safePens.map(() => 0);
  const items = [];

  for (let i = 0; i < safeQuantity; i++) {
    if (safeguard && safeguard.shouldStop()) break;
    const t = safeQuantity <= 1 ? 0 : i / (safeQuantity - 1);
    const scope = {
      i,
      n: safeQuantity,
      t,
      w: width,
      h: height,
      cx: width / 2,
      cy: height / 2,
      p: safePens.length,
    };

    const sEval = evalCompiled(scaleC, scope, 0);
    const rEval = evalCompiled(rotC, scope, 0);
    const xEval = useRadial
      ? { value: width / 2, error: null }
      : evalCompiled(xC, scope, width / 2);
    const yEval = useRadial
      ? { value: height / 2, error: null }
      : evalCompiled(yC, scope, height / 2);

    if (!errors.scale && sEval.error) errors.scale = sEval.error;
    if (!errors.rotation && rEval.error) errors.rotation = rEval.error;
    if (!errors.x && xEval.error) errors.x = xEval.error;
    if (!errors.y && yEval.error) errors.y = yEval.error;

    const penRes = resolvePenIndex({
      i,
      quantity: safeQuantity,
      pens: safePens,
      penMode,
      penStep,
      penFormula,
      scope,
    });
    if (!errors.pen && penRes.error) errors.pen = penRes.error;

    const pen = safePens[penRes.penIndex] || safePens[0];
    penCounts[penRes.penIndex] = (penCounts[penRes.penIndex] || 0) + 1;

    const fill = fillEnabled ? lerpColor(fillStartColor, fillEndColor, t) : 'none';

    let points;
    let effectiveRadius;
    if (hasCustomPath) {
      points = transformCustomPathPoints(
        baseCustomPoints,
        sEval.value,
        rEval.value,
        xEval.value,
        yEval.value
      );
      effectiveRadius = sEval.value;
    } else if (useRadial) {
      points = transformRadialPoints(
        originalRadialPoints,
        sEval.value,
        minAngle + rEval.value
      );
      effectiveRadius = minRadius + sEval.value;
    } else {
      effectiveRadius = minRadius + sEval.value;
      points = createPolygonPoints(
        xEval.value,
        yEval.value,
        sides,
        effectiveRadius,
        minAngle + rEval.value,
        maxAngle
      );
    }

    const pathD = points.length > 0 ? pathGen(points) || '' : '';
    if (safeguard) {
      if (!safeguard.addItem()) break;
      if (!safeguard.addVertices(points.length)) break;
    }

    items.push({
      i,
      scale: sEval.value,
      radius: effectiveRadius,
      rotation: rEval.value,
      x: xEval.value,
      y: yEval.value,
      metrics: {
        scale: sEval.value,
        radius: effectiveRadius,
        rotation: rEval.value,
        x: xEval.value,
        y: yEval.value,
        penLayer: penRes.penIndex + 1,
      },
      penIndex: penRes.penIndex,
      penId: pen.id,
      penColor: pen.color,
      penWidthMm: pen.widthMm,
      penWidthCm: getPenStrokeWidthCm(pen),
      penVisible: pen.visible !== false,
      fill,
      points,
      pathD,
    });
  }

  const sf = String(scaleFormula || '0').trim();
  const rf = String(rotationFormula || '0').trim();
  const xf = String(xPositionFormula || 'w/2').trim();
  const yf = String(yPositionFormula || 'h/2').trim();
  const stepDeg = (Number(maxAngle) / Math.max(1, Math.floor(sides))).toFixed(2).replace(/\.00$/, '');
  const penRule = describePenRule({ pens: safePens, penMode, penStep, penFormula, quantity: safeQuantity });

  let formulaSummary;
  if (hasCustomPath) {
    formulaSummary = {
      title: 'Rad Lines — Custom SVG Path Affine Transform',
      symbolic: [
        'x\'(p, i) = (p_x · S(i))·cos(R(i)) − (p_y · S(i))·sin(R(i)) + X(i)',
        'y\'(p, i) = (p_x · S(i))·sin(R(i)) + (p_y · S(i))·cos(R(i)) + Y(i)',
      ],
      substituted: [
        `x'(p, i) = (p_x · (${sf}))·cos((${rf})°) − (p_y · (${sf}))·sin((${rf})°) + (${xf})`,
        `y'(p, i) = (p_x · (${sf}))·sin((${rf})°) + (p_y · (${sf}))·cos((${rf})°) + (${yf})`,
        `Domain: i ∈ [0..${safeQuantity - 1}], w = ${width} cm, h = ${height} cm, curve = ${curve}(${roundness})`,
      ],
      penRule,
    };
  } else if (useRadial) {
    formulaSummary = {
      title: 'Rad Lines — Randomized Radial Polar Curve',
      symbolic: [
        'r_k(i) = rand_seed(r_min, r_max) + S(i)',
        'θ_k(i) = (Δα / N_s)·k + α_0 + R(i),   center = (w/2, h/2)',
      ],
      substituted: [
        `r_k(i) = rand_${seed}(${minRadius}, ${maxRadius}) + (${sf})   [cm]`,
        `θ_k(i) = ${stepDeg}°·k + ${minAngle}° + (${rf})°   for k = 0..${sides}`,
        `center = (${(width / 2).toFixed(2)}, ${(height / 2).toFixed(2)}) cm,  i ∈ [0..${safeQuantity - 1}], curve = ${curve}(${roundness})`,
      ],
      penRule,
    };
  } else {
    formulaSummary = {
      title: 'Rad Lines — Parametric Polygon Iteration',
      symbolic: [
        'R(i) = r_min + S(i),   θ_k(i) = (Δα / N_s)·k + α_0 + R_rot(i)',
        'x_k(i) = X(i) + R(i)·sin(θ_k(i)),   y_k(i) = Y(i) + R(i)·cos(θ_k(i))',
      ],
      substituted: [
        `x_k(i) = (${xf}) + [${minRadius} + (${sf})] · sin(${stepDeg}°·k + ${minAngle}° + (${rf})°)`,
        `y_k(i) = (${yf}) + [${minRadius} + (${sf})] · cos(${stepDeg}°·k + ${minAngle}° + (${rf})°)`,
        `Params: k = 0..${sides - 1}, i ∈ [0..${safeQuantity - 1}], w = ${width} cm, h = ${height} cm, curve = ${curve}(${roundness})`,
      ],
      penRule,
    };
  }

  const seriesDefs = [
    { key: 'scale', label: 'Scale', unit: 'cm', color: '#38bdf8', errorKey: 'scale', defaultSelected: true },
    { key: 'rotation', label: 'Rotation', unit: '°', color: '#f472b6', errorKey: 'rotation', defaultSelected: true },
    { key: 'x', label: 'X Pos', unit: 'cm', color: '#4ade80', errorKey: 'x', defaultSelected: true },
    { key: 'y', label: 'Y Pos', unit: 'cm', color: '#fbbf24', errorKey: 'y', defaultSelected: true },
    { key: 'radius', label: 'Radius', unit: 'cm', color: '#a78bfa', errorKey: 'scale', defaultSelected: false },
    { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', errorKey: 'pen', isStep: true, defaultSelected: false },
  ];

  return {
    items,
    errors,
    penCounts,
    useRadial,
    seriesDefs,
    formulaSummary,
  };
}
