import { multiPolylinesToPathD } from './helpers';

/**
 * Pure-JS SVG path sampler supporting M, L, H, V, C, Q, Z (absolute & relative).
 * Fast, DOM-free, works identically in browser and Node.
 */
export function sampleSvgPathD(pathD, curveSteps = 10) {
  if (!pathD || typeof pathD !== 'string') return [];

  const tokens = pathD.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return [];

  const polylines = [];
  let current = null;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let idx = 0;
  let cmd = '';

  const nextNum = () => parseFloat(tokens[idx++]);
  const isCmd = (tok) => /^[a-zA-Z]$/.test(tok);

  while (idx < tokens.length) {
    if (isCmd(tokens[idx])) {
      cmd = tokens[idx++];
    } else if (!cmd) {
      break;
    }

    switch (cmd) {
      case 'M':
      case 'm': {
        const rel = cmd === 'm';
        const nx = nextNum() + (rel ? cx : 0);
        const ny = nextNum() + (rel ? cy : 0);
        cx = nx;
        cy = ny;
        sx = cx;
        sy = cy;
        current = [[cx, cy]];
        polylines.push({ points: current, closed: false });
        // Subsequent coordinate pairs after M/m are treated as L/l
        cmd = rel ? 'l' : 'L';
        break;
      }
      case 'L':
      case 'l': {
        const rel = cmd === 'l';
        const nx = nextNum() + (rel ? cx : 0);
        const ny = nextNum() + (rel ? cy : 0);
        cx = nx;
        cy = ny;
        if (!current) {
          current = [[cx, cy]];
          polylines.push({ points: current, closed: false });
        } else {
          current.push([cx, cy]);
        }
        break;
      }
      case 'H':
      case 'h': {
        const rel = cmd === 'h';
        cx = nextNum() + (rel ? cx : 0);
        if (current) current.push([cx, cy]);
        break;
      }
      case 'V':
      case 'v': {
        const rel = cmd === 'v';
        cy = nextNum() + (rel ? cy : 0);
        if (current) current.push([cx, cy]);
        break;
      }
      case 'C':
      case 'c': {
        const rel = cmd === 'c';
        const x1 = nextNum() + (rel ? cx : 0);
        const y1 = nextNum() + (rel ? cy : 0);
        const x2 = nextNum() + (rel ? cx : 0);
        const y2 = nextNum() + (rel ? cy : 0);
        const x3 = nextNum() + (rel ? cx : 0);
        const y3 = nextNum() + (rel ? cy : 0);
        const x0 = cx;
        const y0 = cy;
        if (!current) {
          current = [[x0, y0]];
          polylines.push({ points: current, closed: false });
        }
        for (let s = 1; s <= curveSteps; s++) {
          const t = s / curveSteps;
          const mt = 1 - t;
          const px = mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3;
          const py = mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3;
          current.push([px, py]);
        }
        cx = x3;
        cy = y3;
        break;
      }
      case 'Q':
      case 'q': {
        const rel = cmd === 'q';
        const x1 = nextNum() + (rel ? cx : 0);
        const y1 = nextNum() + (rel ? cy : 0);
        const x2 = nextNum() + (rel ? cx : 0);
        const y2 = nextNum() + (rel ? cy : 0);
        const x0 = cx;
        const y0 = cy;
        if (!current) {
          current = [[x0, y0]];
          polylines.push({ points: current, closed: false });
        }
        for (let s = 1; s <= curveSteps; s++) {
          const t = s / curveSteps;
          const mt = 1 - t;
          const px = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2;
          const py = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
          current.push([px, py]);
        }
        cx = x2;
        cy = y2;
        break;
      }
      case 'Z':
      case 'z': {
        if (current && current.length > 0) {
          const last = current[current.length - 1];
          if (Math.hypot(last[0] - sx, last[1] - sy) > 1e-6) {
            current.push([sx, sy]);
          }
          polylines[polylines.length - 1].closed = true;
        }
        cx = sx;
        cy = sy;
        cmd = '';
        break;
      }
      default:
        // Skip unsupported token safely
        idx++;
        break;
    }
  }

  return polylines;
}

function computeBBox(pts) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0];
    const y = pts[i][1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

function bboxIntersectsSegment(box, ax, ay, bx, by) {
  const sMinX = ax < bx ? ax : bx;
  const sMaxX = ax > bx ? ax : bx;
  if (sMaxX < box.minX - 1e-6 || sMinX > box.maxX + 1e-6) return false;
  const sMinY = ay < by ? ay : by;
  const sMaxY = ay > by ? ay : by;
  if (sMaxY < box.minY - 1e-6 || sMinY > box.maxY + 1e-6) return false;
  return true;
}

function pointInPolygon(px, py, poly) {
  if (px < poly.bbox.minX || px > poly.bbox.maxX || py < poly.bbox.minY || py > poly.bbox.maxY) {
    return false;
  }
  const pts = poly.points;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function segmentIntersectionT(ax, ay, bx, by, cx, cy, dx, dy) {
  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-12) return null;
  const qpX = cx - ax;
  const qpY = cy - ay;
  const t = (qpX * sY - qpY * sX) / denom;
  const u = (qpX * rY - qpY * rX) / denom;
  if (t > 1e-6 && t < 1 - 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
    return t;
  }
  return null;
}

/**
 * Clip a single polyline against an array of occluder polygons, returning only
 * the visible sub-polylines outside all occluders.
 */
function clipPolylineAgainstOccluders(points, occluders) {
  if (!points || points.length < 2) return [];
  if (occluders.length === 0) return [points];

  const visiblePolys = [];
  let activePoly = null;

  for (let i = 0; i < points.length - 1; i++) {
    const ax = points[i][0];
    const ay = points[i][1];
    const bx = points[i + 1][0];
    const by = points[i + 1][1];
    if (Math.hypot(bx - ax, by - ay) < 1e-7) continue;

    // Collect candidate occluders overlapping this segment
    const candidates = [];
    for (let o = 0; o < occluders.length; o++) {
      if (bboxIntersectsSegment(occluders[o].bbox, ax, ay, bx, by)) {
        candidates.push(occluders[o]);
      }
    }

    if (candidates.length === 0) {
      if (!activePoly) {
        activePoly = [[ax, ay], [bx, by]];
        visiblePolys.push(activePoly);
      } else {
        activePoly.push([bx, by]);
      }
      continue;
    }

    const ts = [0, 1];
    for (let c = 0; c < candidates.length; c++) {
      const polyPts = candidates[c].points;
      for (let e = 0; e < polyPts.length - 1; e++) {
        const t = segmentIntersectionT(
          ax, ay, bx, by,
          polyPts[e][0], polyPts[e][1],
          polyPts[e + 1][0], polyPts[e + 1][1]
        );
        if (t !== null) ts.push(t);
      }
    }

    ts.sort((u, v) => u - v);

    // Deduplicate very close t values
    const uniqueTs = [ts[0]];
    for (let k = 1; k < ts.length; k++) {
      if (ts[k] - uniqueTs[uniqueTs.length - 1] > 1e-5) {
        uniqueTs.push(ts[k]);
      }
    }

    for (let k = 0; k < uniqueTs.length - 1; k++) {
      const t0 = uniqueTs[k];
      const t1 = uniqueTs[k + 1];
      const tm = (t0 + t1) * 0.5;
      const mx = ax + (bx - ax) * tm;
      const my = ay + (by - ay) * tm;

      let hidden = false;
      for (let c = 0; c < candidates.length; c++) {
        if (pointInPolygon(mx, my, candidates[c])) {
          hidden = true;
          break;
        }
      }

      if (!hidden) {
        const p0x = ax + (bx - ax) * t0;
        const p0y = ay + (by - ay) * t0;
        const p1x = ax + (bx - ax) * t1;
        const p1y = ay + (by - ay) * t1;

        if (
          activePoly &&
          Math.hypot(activePoly[activePoly.length - 1][0] - p0x, activePoly[activePoly.length - 1][1] - p0y) < 1e-4
        ) {
          activePoly.push([p1x, p1y]);
        } else {
          activePoly = [[p0x, p0y], [p1x, p1y]];
          visiblePolys.push(activePoly);
        }
      } else {
        activePoly = null;
      }
    }
  }

  return visiblePolys;
}

/**
 * Apply hidden-line occlusion across a list of generated items.
 * order:
 *   'firstOnTop' -> i = 0 sits on top and occludes i = 1..n-1 (classic nested stacked cards!)
 *   'lastOnTop'  -> i = n-1 sits on top and occludes i = 0..n-2
 */
export function applyHiddenLineOcclusion(items, { order = 'firstOnTop' } = {}) {
  if (!Array.isArray(items) || items.length < 2) return items;

  const indices = items.map((_, idx) => idx);
  if (order === 'lastOnTop') {
    indices.reverse();
  }

  const occluders = [];
  const result = new Array(items.length);

  for (const idx of indices) {
    const item = items[idx];
    if (!item.pathD || item.penVisible === false) {
      result[idx] = item;
      continue;
    }

    const sampled = sampleSvgPathD(item.pathD, 8);
    if (sampled.length === 0) {
      result[idx] = item;
      continue;
    }

    const clippedPolys = [];
    for (const sub of sampled) {
      const visible = clipPolylineAgainstOccluders(sub.points, occluders);
      for (const vp of visible) {
        clippedPolys.push(vp);
      }
    }

    // Add closed sub-paths as occluders for subsequent (lower) shapes
    for (const sub of sampled) {
      if (sub.points.length >= 4) {
        const first = sub.points[0];
        const last = sub.points[sub.points.length - 1];
        const isClosed = sub.closed || Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05;
        if (isClosed) {
          const closedPts = Math.hypot(first[0] - last[0], first[1] - last[1]) > 1e-6
            ? [...sub.points, first]
            : sub.points;
          occluders.push({
            points: closedPts,
            bbox: computeBBox(closedPts),
          });
        }
      }
    }

    result[idx] = {
      ...item,
      pathD: multiPolylinesToPathD(clippedPolys, false),
    };
  }

  return result;
}
