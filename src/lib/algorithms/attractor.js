import {
  degToRad,
  fitPolylinesToPaper,
  pointsToPathD,
  multiPolylinesToPathD,
  polylineStats,
  polylineLength,
  finalizeAlgorithmItems,
} from './helpers';

export const ATTRACTOR_PRESETS = {
  lorenz: {
    label: 'Lorenz 3D Butterfly',
    attractorType: 'lorenz',
    a: 10, b: 28, c: 2.667, d: 0,
    yaw: 35, pitch: 22,
    totalSteps: 5000,
    style: 'orbit',
  },
  aizawa: {
    label: 'Aizawa 3D Torus',
    attractorType: 'aizawa',
    a: 0.95, b: 0.7, c: 0.6, d: 3.5,
    yaw: 25, pitch: 35,
    totalSteps: 5500,
    style: 'orbit',
  },
  clifford: {
    label: 'Clifford Swirl',
    attractorType: 'clifford',
    a: -1.4, b: 1.6, c: 1.0, d: 0.7,
    yaw: 0, pitch: 0,
    totalSteps: 4500,
    style: 'tangents',
  },
  dejong: {
    label: 'Peter de Jong Ribbon',
    attractorType: 'dejong',
    a: -2.24, b: 0.43, c: -0.65, d: -2.43,
    yaw: 0, pitch: 0,
    totalSteps: 4500,
    style: 'tangents',
  },
  ikeda: {
    label: 'Ikeda Optical Swirl',
    attractorType: 'ikeda',
    a: 0.918, b: 0.4, c: 6.0, d: 1.0,
    yaw: 0, pitch: 0,
    totalSteps: 4000,
    style: 'tangents',
  },
};

function project3D(x, y, z, yawRad, pitchRad) {
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);

  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;
  const y2 = y * cosP - z1 * sinP;
  return [x1, y2];
}

export function generateAttractor(params) {
  const { width, height, quantity, algoConfig } = params;
  const cfg = algoConfig || {};
  const preset = ATTRACTOR_PRESETS[cfg.attractorType] || ATTRACTOR_PRESETS.lorenz;

  const type = cfg.attractorType || preset.attractorType;
  const a = Number.isFinite(Number(cfg.a)) ? Number(cfg.a) : preset.a;
  const b = Number.isFinite(Number(cfg.b)) ? Number(cfg.b) : preset.b;
  const c = Number.isFinite(Number(cfg.c)) ? Number(cfg.c) : preset.c;
  const d = Number.isFinite(Number(cfg.d)) ? Number(cfg.d) : preset.d;
  const yawRad = degToRad(Number.isFinite(Number(cfg.yaw)) ? Number(cfg.yaw) : preset.yaw);
  const pitchRad = degToRad(Number.isFinite(Number(cfg.pitch)) ? Number(cfg.pitch) : preset.pitch);
  const totalSteps = Math.max(300, Math.min(12000, Math.floor(Number(cfg.totalSteps) || preset.totalSteps)));
  const style = cfg.style || preset.style || 'orbit';
  const safeQty = Math.max(1, Math.min(300, Math.floor(Number(quantity) || 40)));

  const rawPts = [];

  if (type === 'lorenz') {
    let x = 0.1;
    let y = 0.0;
    let z = 0.0;
    const dt = 0.008;
    const deriv = (px, py, pz) => [
      a * (py - px),
      px * (b - pz) - py,
      px * py - c * pz,
    ];
    // Warmup
    for (let w = 0; w < 200; w++) {
      const [dx, dy, dz] = deriv(x, y, z);
      x += dx * dt; y += dy * dt; z += dz * dt;
    }
    for (let s = 0; s < totalSteps; s++) {
      // RK4 step
      const [k1x, k1y, k1z] = deriv(x, y, z);
      const [k2x, k2y, k2z] = deriv(x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, z + 0.5 * dt * k1z);
      const [k3x, k3y, k3z] = deriv(x + 0.5 * dt * k2x, y + 0.5 * dt * k2y, z + 0.5 * dt * k2z);
      const [k4x, k4y, k4z] = deriv(x + dt * k3x, y + dt * k3y, z + dt * k3z);
      x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
      y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
      z += (dt / 6) * (k1z + 2 * k2z + 2 * k3z + k4z);
      if (!Number.isFinite(x) || Math.abs(x) > 1e4) break;
      rawPts.push(project3D(x, y, z - 25, yawRad, pitchRad));
    }
  } else if (type === 'aizawa') {
    let x = 0.1;
    let y = 0.0;
    let z = 0.0;
    const dt = 0.012;
    const e = 0.25;
    const f = 0.1;
    const deriv = (px, py, pz) => [
      (pz - b) * px - d * py,
      d * px + (pz - b) * py,
      c + a * pz - (pz * pz * pz) / 3 - (px * px + py * py) * (1 + e * pz) + f * pz * px * px * px,
    ];
    for (let w = 0; w < 200; w++) {
      const [dx, dy, dz] = deriv(x, y, z);
      x += dx * dt; y += dy * dt; z += dz * dt;
    }
    for (let s = 0; s < totalSteps; s++) {
      const [k1x, k1y, k1z] = deriv(x, y, z);
      const [k2x, k2y, k2z] = deriv(x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, z + 0.5 * dt * k1z);
      const [k3x, k3y, k3z] = deriv(x + 0.5 * dt * k2x, y + 0.5 * dt * k2y, z + 0.5 * dt * k2z);
      const [k4x, k4y, k4z] = deriv(x + dt * k3x, y + dt * k3y, z + dt * k3z);
      x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
      y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
      z += (dt / 6) * (k1z + 2 * k2z + 2 * k3z + k4z);
      if (!Number.isFinite(x) || Math.abs(x) > 1e3) break;
      rawPts.push(project3D(x, y, z, yawRad, pitchRad));
    }
  } else {
    // Discrete 2D chaotic maps (Clifford, De Jong, Ikeda)
    let x = 0.1;
    let y = 0.1;
    const stepMap = (px, py) => {
      if (type === 'dejong') {
        return [
          Math.sin(a * py) - Math.cos(b * px),
          Math.sin(c * px) - Math.cos(d * py),
        ];
      }
      if (type === 'ikeda') {
        const tn = b - c / (1 + px * px + py * py);
        return [
          d + a * (px * Math.cos(tn) - py * Math.sin(tn)),
          a * (px * Math.sin(tn) + py * Math.cos(tn)),
        ];
      }
      // Clifford
      return [
        Math.sin(a * py) + c * Math.cos(a * px),
        Math.sin(b * px) + d * Math.cos(b * py),
      ];
    };

    for (let w = 0; w < 50; w++) {
      [x, y] = stepMap(x, y);
    }
    for (let s = 0; s < totalSteps; s++) {
      [x, y] = stepMap(x, y);
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1e4) break;
      rawPts.push([x, y]);
    }
  }

  if (rawPts.length < 2) {
    return finalizeAlgorithmItems([], params);
  }

  const fitted = fitPolylinesToPaper([rawPts], width, height, 0.08)[0];
  const rawShapes = [];
  const total = fitted.length;
  const strokeLenCm = Math.max(0.08, Math.min(width, height) * 0.008);

  for (let i = 0; i < safeQty; i++) {
    const s0 = Math.floor((i * (total - 1)) / safeQty);
    const s1 = Math.min(total - 1, Math.floor(((i + 1) * (total - 1)) / safeQty));
    if (s1 <= s0) continue;

    if (style === 'tangents') {
      // Plot clean short micro-strokes oriented along local orbit jumps (ideal for discrete attractors!)
      const strokes = [];
      const samplePoints = [];
      for (let k = s0; k < s1; k++) {
        const p = fitted[k];
        const next = fitted[k + 1];
        const dx = next[0] - p[0];
        const dy = next[1] - p[1];
        const mag = Math.hypot(dx, dy) || 1;
        const hx = (dx / mag) * strokeLenCm * 0.5;
        const hy = (dy / mag) * strokeLenCm * 0.5;
        strokes.push([[p[0] - hx, p[1] - hy], [p[0] + hx, p[1] + hy]]);
        samplePoints.push(p);
      }
      const stats = polylineStats(samplePoints);
      rawShapes.push({
        scale: strokes.length * strokeLenCm,
        radius: stats.radius,
        rotation: stats.angle,
        x: stats.cx,
        y: stats.cy,
        closed: false,
        polylines: strokes,
        pathD: multiPolylinesToPathD(strokes, false),
      });
    } else {
      // Continuous connected orbit chunk (ideal for Lorenz / Aizawa!)
      const seg = fitted.slice(s0, s1 + 1);
      const stats = polylineStats(seg);
      const len = polylineLength(seg, false);
      rawShapes.push({
        scale: len,
        radius: stats.radius,
        rotation: stats.angle,
        x: stats.cx,
        y: stats.cy,
        closed: false,
        points: seg,
        pathD: pointsToPathD(seg, false),
      });
    }
  }

  return finalizeAlgorithmItems(rawShapes, params);
}
