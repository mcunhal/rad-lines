// Lightweight, XSS-safe HTML math pretty-printer (no LaTeX/KaTeX needed).
// Produces crisp human-readable mathematical notation with real <sup>/<sub>,
// simplified trivial terms, proper symbols, and highlighted user-imposed formulas.

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Clean up a user-entered mathjs expression for human reading (escaped HTML).
 * E.g. "10*sin(i/2)" -> "10·sin(i/2)", "pi" -> "π", "sqrt(i)" -> "√(i)"
 */
export function prettyExpr(raw) {
  let s = String(raw ?? '').trim();
  if (!s) return '0';
  s = escapeHtml(s);
  // Replace word tokens for common constants/functions
  s = s.replace(/\bpi\b/gi, 'π');
  s = s.replace(/\bsqrt\s*\(/g, '√(');
  s = s.replace(/\btheta\b/g, 'θ');
  s = s.replace(/\s*\*\s*/g, '·');
  s = s.replace(/\s+\+\s+/g, ' + ');
  s = s.replace(/\s+-\s+/g, ' − ');
  // Convert simple exponents like x^2 or (a)^n into <sup>
  s = s.replace(/\^\(([^()]+)\)/g, '<sup>$1</sup>');
  s = s.replace(/\^([0-9a-zA-Z.]+)/g, '<sup>$1</sup>');
  return s;
}

/**
 * Highlight a user-imposed formula inline so the user can see exactly where
 * their custom expression replaces a term in the governing equation.
 */
export function userTerm(raw, { parensIfCompound = false, title = '' } = {}) {
  const cleaned = prettyExpr(raw);
  const rawTrim = String(raw ?? '').trim();
  const isCompound = /[+\-*/]/.test(rawTrim) && !/^\([^()]+\)$/.test(rawTrim);
  const inner = parensIfCompound && isCompound ? `(${cleaned})` : cleaned;
  const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
  return rawSlot(`<span class="math-user"${titleAttr}>${inner}</span>`);
}

/**
 * Format a numeric value cleanly without noisy trailing zeros.
 */
export function numStr(val, maxDecimals = 3) {
  const n = Number(val);
  if (!Number.isFinite(n)) return '0';
  const rounded = Number(n.toFixed(maxDecimals));
  return String(rounded).replace('-', '−');
}

export function rawSlot(html) {
  return `\uE010${html}\uE011`;
}

/**
 * Convert an ASCII-math template string into clean HTML typography:
 * - `x_{k+1}` or `x_k` -> `x<sub>k+1</sub>`
 * - `e^(expr)` or `z^3` -> `e<sup>expr</sup>`
 * - rawSlot(html) -> trusted HTML snippet (used for already-escaped userTerm spans)
 */
export function mathHtml(template) {
  // Stash trusted raw HTML segments wrapped in private-use sentinels
  const slots = [];
  let s = String(template || '').replace(/\uE010([\s\S]*?)\uE011/g, (_, inner) => {
    const idx = slots.length;
    slots.push(inner);
    return `\uE000${idx}\uE001`;
  });

  s = escapeHtml(s);

  // Subscripts: _{...} then _word
  s = s.replace(/_{([^{}]+)}/g, '<sub>$1</sub>');
  s = s.replace(/_([0-9a-zA-Zα-ωΑ-Ω]+)/g, '<sub>$1</sub>');

  // Superscripts: ^{...} then ^(simple) then ^token
  s = s.replace(/\^{([^{}]+)}/g, '<sup>$1</sup>');
  s = s.replace(/\^\(([^()]+)\)/g, '<sup>$1</sup>');
  s = s.replace(/\^([−\-]?[0-9a-zA-Z.]+)/g, '<sup>$1</sup>');

  // Proper minus sign in binary/unary contexts
  s = s.replace(/ - /g, ' − ');

  // Restore trusted HTML slots
  s = s.replace(/\uE000(\d+)\uE001/g, (_, idx) => slots[Number(idx)] || '');
  return s;
}

/**
 * Build a pretty, human-readable equation summary object for any algorithm.
 * Returns { title, general: string[] (HTML), active: string[] (HTML), badges: string[] }
 */
export function buildPrettyFormula(algorithm, params, extra = {}) {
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
    algoConfig = {},
    penRule = '',
  } = params;

  const wStr = numStr(width, 2);
  const hStr = numStr(height, 2);
  const cxStr = numStr(width / 2, 2);
  const cyStr = numStr(height / 2, 2);
  const n = Math.max(1, Number(extra.itemCount ?? quantity) || 1);

  const baseBadges = [
    `i = 0…${Math.max(0, n - 1)}`,
    `Paper: ${wStr} × ${hStr} cm`,
  ];
  if (curve && algorithm !== 'rad-lines') {
    baseBadges.push(`Curve: ${curve}(${numStr(roundness, 1)})`);
  }
  if (penRule) baseBadges.push(penRule);

  const sfHtml = userTerm(scaleFormula || '0', { parensIfCompound: true, title: 'Scale Formula' });
  const rfHtml = userTerm(rotationFormula || '0', { parensIfCompound: true, title: 'Rotation Formula' });
  const xfHtml = userTerm(xPositionFormula || 'w/2', { parensIfCompound: false, title: 'X Position Formula' });
  const yfHtml = userTerm(yPositionFormula || 'h/2', { parensIfCompound: false, title: 'Y Position Formula' });

  const minR = Number(minRadius) || 0;
  const minA = Number(minAngle) || 0;
  const radiusExpr = minR === 0 ? `${sfHtml}` : `${numStr(minR, 2)} + ${sfHtml}`;
  const angleOffsetExpr = minA === 0 ? `${rfHtml}°` : `${numStr(minA, 1)}° + ${rfHtml}°`;

  if (algorithm === 'rad-lines') {
    const hasCustom = Boolean(customPath && customPath.trim() !== '');
    if (hasCustom) {
      return {
        title: 'Custom SVG Path — Affine Iteration',
        general: [
          mathHtml('x′(p, i) = S(i)·(p_x·cos φ − p_y·sin φ) + X(i)'),
          mathHtml('y′(p, i) = S(i)·(p_x·sin φ + p_y·cos φ) + Y(i),   φ = R(i)'),
        ],
        active: [
          mathHtml(`x′(p, i) = ${sfHtml}·(p_x·cos(${rfHtml}°) − p_y·sin(${rfHtml}°)) + ${xfHtml}`),
          mathHtml(`y′(p, i) = ${sfHtml}·(p_x·sin(${rfHtml}°) + p_y·cos(${rfHtml}°)) + ${yfHtml}`),
        ],
        badges: [...baseBadges, `Curve: ${curve}(${numStr(roundness, 1)})`],
      };
    }

    const stepDeg = numStr(Number(maxAngle) / Math.max(1, Math.floor(sides)), 2);

    if (randomize) {
      return {
        title: 'Rad Lines — Randomized Polar Curve',
        general: [
          mathHtml('r_k(i) = rand(r_min, r_max) + S(i)'),
          mathHtml('θ_k(i) = (Δα / N)·k + α_0 + R(i),   center = (w/2, h/2)'),
        ],
        active: [
          mathHtml(`r_k(i) = rand(${numStr(minRadius, 2)}…${numStr(maxRadius, 2)} cm) + ${sfHtml}`),
          mathHtml(`θ_k(i) = ${stepDeg}°·k + ${angleOffsetExpr}   (k = 0…${sides})`),
        ],
        badges: [...baseBadges, `Center: (${cxStr}, ${cyStr}) cm`, `Seed: ${seed}`, `${curve}`],
      };
    }

    return {
      title: 'Rad Lines — Iterated Polygon Curve',
      general: [
        mathHtml('R(i) = r_min + S(i),   θ_k(i) = (Δα / N)·k + α_0 + R_rot(i)'),
        mathHtml('x_k(i) = X(i) + R(i)·sin θ_k(i),   y_k(i) = Y(i) + R(i)·cos θ_k(i)'),
      ],
      active: [
        mathHtml(`x_k(i) = ${xfHtml} + (${radiusExpr}) · sin(${stepDeg}°·k + ${angleOffsetExpr})`),
        mathHtml(`y_k(i) = ${yfHtml} + (${radiusExpr}) · cos(${stepDeg}°·k + ${angleOffsetExpr})`),
      ],
      badges: [...baseBadges, `Sides: ${sides}`, `Curve: ${curve}(${numStr(roundness, 1)})`],
    };
  }

  if (algorithm === 'superformula') {
    const mode = algoConfig.mode || 'superformula';
    if (mode === 'rose') {
      const p = Math.max(1, Math.floor(Number(algoConfig.roseP) || 5));
      const q = Math.max(1, Math.floor(Number(algoConfig.roseQ) || 3));
      const off = Number(algoConfig.roseOffset) || 0;
      const offTerm = off === 0 ? '' : (off > 0 ? ` + ${numStr(off, 2)}` : ` − ${numStr(Math.abs(off), 2)}`);
      return {
        title: 'Rose Curve (Rhodonea)',
        general: [
          mathHtml('r(θ, i) = (r_min + S(i)) · (cos((p/q)·θ) + c)'),
          mathHtml('(x, y) = (X(i) + r·cos(θ + φ),  Y(i) + r·sin(θ + φ))'),
        ],
        active: [
          mathHtml(`r(θ, i) = (${radiusExpr}) · (cos((${p}/${q})θ)${offTerm})`),
          mathHtml(`φ(i) = ${angleOffsetExpr},   center(i) = (${xfHtml}, ${yfHtml})`),
        ],
        badges: [...baseBadges, `k = ${p}/${q} (${numStr(p / q, 2)})`, `θ ∈ [0, ${q}·2π]`],
      };
    }

    const mRaw = algoConfig.mFormula !== undefined ? String(algoConfig.mFormula) : '6';
    const n1Raw = algoConfig.n1Formula !== undefined ? String(algoConfig.n1Formula) : '0.5 + t * 1.5';
    const n2Raw = algoConfig.n2Formula !== undefined ? String(algoConfig.n2Formula) : '1.7';
    const n3Raw = algoConfig.n3Formula !== undefined ? String(algoConfig.n3Formula) : '1.7';
    const a = Number(algoConfig.a) || 1;
    const b = Number(algoConfig.b) || 1;

    const mHtml = userTerm(mRaw, { parensIfCompound: true, title: 'm Formula (lobes)' });
    const n1Html = userTerm(n1Raw, { parensIfCompound: true, title: 'n1 Formula' });
    const n2Html = userTerm(n2Raw, { parensIfCompound: false, title: 'n2 Formula' });
    const n3Html = userTerm(n3Raw, { parensIfCompound: false, title: 'n3 Formula' });

    const divA = Math.abs(a - 1) < 1e-4 ? '' : ` / ${numStr(a, 2)}`;
    const divB = Math.abs(b - 1) < 1e-4 ? '' : ` / ${numStr(b, 2)}`;

    return {
      title: 'Gielis Superformula',
      general: [
        mathHtml('r(θ, i) = ( |cos(m(i)·θ / 4) / a|^{n_2(i)} + |sin(m(i)·θ / 4) / b|^{n_3(i)} )^{−1 / n_1(i)}'),
        mathHtml('(x, y) = (X(i) + R(i)·r̂(θ)·cos(θ + φ),  Y(i) + R(i)·r̂(θ)·sin(θ + φ))'),
      ],
      active: [
        mathHtml(`r(θ, i) = ( |cos(${mHtml}·θ/4)${divA}|^{${n2Html}} + |sin(${mHtml}·θ/4)${divB}|^{${n3Html}} )^{−1 / ${n1Html}}`),
        mathHtml(`R(i) = ${radiusExpr},   φ(i) = ${angleOffsetExpr},   center = (${xfHtml}, ${yfHtml})`),
      ],
      badges: [...baseBadges, `t = i / ${Math.max(1, n - 1)}`, `a = ${numStr(a, 2)}, b = ${numStr(b, 2)}`],
    };
  }

  if (algorithm === 'harmonograph') {
    const mode = algoConfig.mode || 'harmonograph';
    const turns = Number(algoConfig.turns) || 45;
    const damp = Number(algoConfig.damping) || 0.008;
    const ampCm = numStr(Math.min(width, height) * 0.21, 2);

    if (mode === 'hypotrochoid' || mode === 'epitrochoid') {
      const R = Number(algoConfig.R) || 7;
      const r = Number(algoConfig.r) || 2.1;
      const d = Number(algoConfig.d) || 3.8;
      const isHypo = mode === 'hypotrochoid';
      const comb = numStr(isHypo ? R - r : R + r, 2);
      const ratio = numStr((isHypo ? R - r : R + r) / Math.max(0.01, r), 3);
      const dampTerm = damp > 0 ? `e^{−${numStr(damp * 0.15, 4)}θ} · ` : '';
      return {
        title: isHypo ? 'Hypotrochoid (Spirograph)' : 'Epitrochoid',
        general: [
          mathHtml(`x(θ) = c_x + s·e^{−0.15d·θ}[(R ${isHypo ? '−' : '+'} r)cos θ ${isHypo ? '+' : '−'} d·cos(((R ${isHypo ? '−' : '+'} r)/r)θ)]`),
          mathHtml(`y(θ) = c_y + s·e^{−0.15d·θ}[(R ${isHypo ? '−' : '+'} r)sin θ − d·sin(((R ${isHypo ? '−' : '+'} r)/r)θ)]`),
        ],
        active: [
          mathHtml(`x(θ) = ${cxStr} + s·${dampTerm}[${comb} cos θ ${isHypo ? '+' : '−'} ${numStr(d, 2)} cos(${ratio}θ)]`),
          mathHtml(`y(θ) = ${cyStr} + s·${dampTerm}[${comb} sin θ − ${numStr(d, 2)} sin(${ratio}θ)]`),
        ],
        badges: [...baseBadges, `R = ${numStr(R, 2)}, r = ${numStr(r, 2)}, d = ${numStr(d, 2)}`, `Turns: ${turns}`],
      };
    }

    const f1 = numStr(algoConfig.f1 ?? 2.01, 2);
    const f2 = numStr(algoConfig.f2 ?? 3.0, 2);
    const f3 = numStr(algoConfig.f3 ?? 3.02, 2);
    const f4 = numStr(algoConfig.f4 ?? 2.0, 2);
    const p1 = Number(algoConfig.p1) || 0;
    const p2 = Number(algoConfig.p2) || 90;
    const p3 = Number(algoConfig.p3) || 45;
    const p4 = Number(algoConfig.p4) || 0;
    const phase = (deg) => (deg === 0 ? '' : ` + ${numStr(deg, 0)}°`);
    const d1 = damp > 0 ? `·e^{−${numStr(damp, 4)}t}` : '';
    const d2 = damp > 0 ? `·e^{−${numStr(damp * 1.15, 4)}t}` : '';

    return {
      title: '4-Pendulum Damped Harmonograph',
      general: [
        mathHtml('x(t) = c_x + A · [ sin(f_1t + p_1)·e^{−dt} + sin(f_2t + p_2)·e^{−1.15dt} ]'),
        mathHtml('y(t) = c_y + A · [ sin(f_3t + p_3)·e^{−dt} + sin(f_4t + p_4)·e^{−1.15dt} ]'),
      ],
      active: [
        mathHtml(`x(t) = ${cxStr} + ${ampCm}·[ sin(${f1}t${phase(p1)})${d1} + sin(${f2}t${phase(p2)})${d2} ]`),
        mathHtml(`y(t) = ${cyStr} + ${ampCm}·[ sin(${f3}t${phase(p3)})${d1} + sin(${f4}t${phase(p4)})${d2} ]`),
      ],
      badges: [...baseBadges, `t ∈ [0, ${turns}·2π]`, `Damping: ${numStr(damp, 4)}`],
    };
  }

  if (algorithm === 'lsystem') {
    const axiom = algoConfig.axiom || 'A';
    const rulesCompact = String(algoConfig.rules || '')
      .split(/[\n;]+/)
      .map((r) => r.trim())
      .filter(Boolean)
      .map((r) => r.replace('=', ' → '))
      .join(' ,  ');
    const angle = numStr(algoConfig.angle ?? 90, 1);
    const startAngle = numStr(algoConfig.startAngle ?? 0, 1);
    const depth = algoConfig.depth ?? 5;
    const axHtml = userTerm(axiom, { title: 'Axiom' });
    const rulesHtml = userTerm(rulesCompact || 'F → F', { title: 'Production Rules' });

    return {
      title: `L-System Grammar (${extra.presetLabel || algoConfig.preset || 'Custom'})`,
      general: [
        mathHtml('ω_0 = Axiom,   ω_{d+1} = Rewrite(ω_d, Rules)'),
        mathHtml('Turtle step: p_{k+1} = p_k + L·(cos θ_k, sin θ_k),   θ_{k+1} = θ_k ± δ'),
      ],
      active: [
        mathHtml(`ω_0 = ${axHtml}  ;   Rules: ${rulesHtml}`),
        mathHtml(`Turn angle δ = ${angle}°,   Initial heading θ_0 = ${startAngle}°,   Depth D = ${depth}`),
      ],
      badges: [...baseBadges, `Mode: ${algoConfig.renderMode || 'chunks'}`, `Draw: "${algoConfig.drawSymbols || 'F'}"`],
    };
  }

  if (algorithm === 'differential-growth') {
    const rep = numStr(algoConfig.repulsionRadius ?? 1.1, 2);
    const edge = numStr(algoConfig.maxEdgeLen ?? 0.45, 2);
    const g = numStr(algoConfig.growthForce ?? 0.32, 2);
    const noiseB = numStr(algoConfig.noiseStrength ?? 0.25, 2);
    const spr = algoConfig.stepsPerContour ?? 5;
    const initN = algoConfig.initialNodes ?? 36;

    return {
      title: 'Differential Growth Contours',
      general: [
        mathHtml('F_i = Σ_{d < R_rep} g·(1 − d/R_rep)·û_{ij} + 0.28·(mid_i − p_i) + F_out(N(p_i))'),
        mathHtml('Split edge (p_i, p_{i+1}) whenever |p_{i+1} − p_i| > L_max'),
      ],
      active: [
        mathHtml(`F_i = Σ_{d < ${rep} cm} ${g}·(1 − d/${rep})·û_{ij} + 0.28·(mid_i − p_i) + ${g}·(0.04 + ${numStr(0.14 * Number(noiseB), 3)}·N)·r̂_i`),
        mathHtml(`Subdivide edges > ${edge} cm  ·  ${spr} physics steps per contour ring`),
      ],
      badges: [...baseBadges, `Start nodes: ${initN}`, `Seed: ${seed}`],
    };
  }

  if (algorithm === 'flow-field') {
    const ft = algoConfig.fieldType || 'curl';
    const ns = numStr(algoConfig.noiseScale ?? 0.14, 2);
    const oct = algoConfig.octaves ?? 2;
    const ds = numStr(algoConfig.stepSizeCm ?? 0.2, 2);
    const ms = numStr(algoConfig.minSpacingCm ?? 0.28, 2);
    const steps = algoConfig.maxSteps ?? 85;

    if (ft === 'formula') {
      const afHtml = userTerm(algoConfig.angleFormula || '0', { title: 'Angle Formula' });
      return {
        title: 'Custom Formula Vector Flow Field',
        general: [
          mathHtml('θ(x, y) = f(x, y),   v = (cos θ, sin θ)'),
          mathHtml('RK2 midpoint: p_{k+1} = p_k + Δs · v(p_k + ½·Δs·v(p_k))'),
        ],
        active: [
          mathHtml(`θ(x, y) = ${afHtml}   →   v(x, y) = (cos θ, sin θ)`),
          mathHtml(`RK2 step Δs = ${ds} cm,   min spacing = ${ms} cm,   max steps = ${steps}`),
        ],
        badges: [...baseBadges, `Seeds: ${algoConfig.seedLayout || 'grid'}`],
      };
    }

    if (ft === 'curl') {
      return {
        title: 'Divergence-Free Curl Noise Flow Field',
        general: [
          mathHtml('v(x, y) = normalize( ∂ψ/∂y , −∂ψ/∂x ),   ψ = fbm_oct(s·x, s·y)'),
          mathHtml('RK2 midpoint: p_{k+1} = p_k + Δs · v(p_k + ½·Δs·v(p_k))'),
        ],
        active: [
          mathHtml(`ψ(x, y) = fbm_${oct}(${ns}x, ${ns}y)   →   v = normalize(∂ψ/∂y, −∂ψ/∂x)`),
          mathHtml(`RK2 step Δs = ${ds} cm,   min spacing = ${ms} cm,   max steps = ${steps}`),
        ],
        badges: [...baseBadges, `Seeds: ${algoConfig.seedLayout || 'grid'}`, `Seed: ${seed}`],
      };
    }

    return {
      title: 'Simplex FBM Angle Flow Field',
      general: [
        mathHtml('θ(x, y) = 4π · fbm_oct(s·x, s·y),   v = (cos θ, sin θ)'),
        mathHtml('RK2 midpoint: p_{k+1} = p_k + Δs · v(p_k + ½·Δs·v(p_k))'),
      ],
      active: [
        mathHtml(`θ(x, y) = 4π · fbm_${oct}(${ns}x, ${ns}y)`),
        mathHtml(`RK2 step Δs = ${ds} cm,   min spacing = ${ms} cm,   max steps = ${steps}`),
      ],
      badges: [...baseBadges, `Seeds: ${algoConfig.seedLayout || 'grid'}`, `Seed: ${seed}`],
    };
  }

  if (algorithm === 'flow-lines') {
    const vxHtml = userTerm(algoConfig.xFormula ?? 'cos(cos(y) - x * y)', { title: 'vx(x, y) Formula' });
    const vyHtml = userTerm(algoConfig.yFormula ?? 'x', { title: 'vy(x, y) Formula' });
    const bound = numStr(algoConfig.bound ?? 5, 2);
    const dSep = numStr(algoConfig.dSep ?? 0.35, 2);
    const dTest = numStr((Number(algoConfig.dSep) || 0.35) * (Number(algoConfig.dTestRatio) || 0.55), 2);
    const dt = numStr(algoConfig.timeStep ?? 0.05, 3);
    return {
      title: 'Flow Lines — Evenly-Spaced Vector Field Streamlines (Jobard-Lefer)',
      general: [
        mathHtml('dx/dt = v_x(x, y) / |v|,   dy/dt = v_y(x, y) / |v|'),
        mathHtml('Seed new streamlines perpendicular at d_sep; stop when closer than d_test'),
      ],
      active: [
        mathHtml(`v_x(x, y) = ${vxHtml}   ,   v_y(x, y) = ${vyHtml}`),
        mathHtml(`Domain ∈ [−${bound}, ${bound}],   d_sep = ${dSep},   d_test = ${dTest},   dt = ${dt}`),
      ],
      badges: [...baseBadges, `Max steps: ${algoConfig.maxSteps ?? 350}`, `Simplify: ${numStr(algoConfig.simplification ?? 0.03, 2)} cm`],
    };
  }

  if (algorithm === 'attractor') {
    const type = algoConfig.attractorType || 'lorenz';
    const a = numStr(algoConfig.a ?? 10, 3);
    const b = numStr(algoConfig.b ?? 28, 3);
    const c = numStr(algoConfig.c ?? 2.667, 3);
    const d = numStr(algoConfig.d ?? 0, 3);
    const yaw = numStr(algoConfig.yaw ?? 35, 0);
    const pitch = numStr(algoConfig.pitch ?? 22, 0);
    const pts = algoConfig.totalSteps ?? 5000;

    if (type === 'lorenz') {
      return {
        title: 'Lorenz 3D Strange Attractor (RK4)',
        general: [
          mathHtml('dx/dt = σ(y − x),   dy/dt = x(ρ − z) − y,   dz/dt = xy − βz'),
        ],
        active: [
          mathHtml(`dx/dt = ${a}(y − x),   dy/dt = x(${b} − z) − y,   dz/dt = xy − ${c}z`),
        ],
        badges: [...baseBadges, `Yaw: ${yaw}°, Pitch: ${pitch}°`, `Points: ${pts}`],
      };
    }
    if (type === 'aizawa') {
      return {
        title: 'Aizawa 3D Torus Attractor (RK4)',
        general: [
          mathHtml('dx/dt = (z − b)x − dy,   dy/dt = dx + (z − b)y'),
          mathHtml('dz/dt = c + az − z^3/3 − (x^2 + y^2)(1 + 0.25z) + 0.1zx^3'),
        ],
        active: [
          mathHtml(`dx/dt = (z − ${b})x − ${d}y,   dy/dt = ${d}x + (z − ${b})y`),
          mathHtml(`dz/dt = ${c} + ${a}z − z^3/3 − (x^2 + y^2)(1 + 0.25z) + 0.1zx^3`),
        ],
        badges: [...baseBadges, `Yaw: ${yaw}°, Pitch: ${pitch}°`, `Points: ${pts}`],
      };
    }
    if (type === 'dejong') {
      return {
        title: 'Peter de Jong 2D Chaotic Map',
        general: [
          mathHtml('x_{k+1} = sin(a·y_k) − cos(b·x_k),   y_{k+1} = sin(c·x_k) − cos(d·y_k)'),
        ],
        active: [
          mathHtml(`x_{k+1} = sin(${a}·y_k) − cos(${b}·x_k),   y_{k+1} = sin(${c}·x_k) − cos(${d}·y_k)`),
        ],
        badges: [...baseBadges, `Style: ${algoConfig.style || 'tangents'}`, `Points: ${pts}`],
      };
    }
    if (type === 'ikeda') {
      return {
        title: 'Ikeda Optical Cavity Map',
        general: [
          mathHtml('t_k = b − c / (1 + x_k^2 + y_k^2)'),
          mathHtml('x_{k+1} = d + u(x_k cos t_k − y_k sin t_k),   y_{k+1} = u(x_k sin t_k + y_k cos t_k)'),
        ],
        active: [
          mathHtml(`t_k = ${b} − ${c} / (1 + x_k^2 + y_k^2)`),
          mathHtml(`x_{k+1} = ${d} + ${a}(x_k cos t_k − y_k sin t_k),   y_{k+1} = ${a}(x_k sin t_k + y_k cos t_k)`),
        ],
        badges: [...baseBadges, `Style: ${algoConfig.style || 'tangents'}`, `Points: ${pts}`],
      };
    }
    return {
      title: 'Clifford 2D Strange Attractor',
      general: [
        mathHtml('x_{k+1} = sin(a·y_k) + c·cos(a·x_k),   y_{k+1} = sin(b·x_k) + d·cos(b·y_k)'),
      ],
      active: [
        mathHtml(`x_{k+1} = sin(${a}·y_k) + ${c}·cos(${a}·x_k),   y_{k+1} = sin(${b}·x_k) + ${d}·cos(${b}·y_k)`),
      ],
      badges: [...baseBadges, `Style: ${algoConfig.style || 'tangents'}`, `Points: ${pts}`],
    };
  }

  if (algorithm === 'reaction-diffusion') {
    const f = Number(algoConfig.feed ?? 0.0545);
    const k = Number(algoConfig.kill ?? 0.062);
    const fk = numStr(f + k, 4);
    const thresh = Array.isArray(extra.thresholds)
      ? extra.thresholds.map((v) => numStr(v, 3)).join(', ')
      : '';
    return {
      title: `Gray-Scott Reaction-Diffusion (${extra.presetLabel || algoConfig.preset || 'Coral'})`,
      general: [
        mathHtml('∂u/∂t = D_u∇^{2}u − uv^2 + f(1 − u),   ∂v/∂t = D_v∇^{2}v + uv^2 − (f + k)v'),
        mathHtml('Marching Squares isolines: { (x, y) : v(x, y) = c_l }'),
      ],
      active: [
        mathHtml(`∂u/∂t = ∇^{2}u − uv^2 + ${numStr(f, 4)}(1 − u),   ∂v/∂t = 0.5∇^{2}v + uv^2 − ${fk}v`),
        ...(thresh ? [mathHtml(`Contour levels v ∈ { ${thresh} }`)] : []),
      ],
      badges: [
        ...baseBadges,
        `Grid: ${extra.gridW || 88}×${extra.gridH || 88}`,
        `Steps: ${algoConfig.steps ?? 2200}`,
      ],
    };
  }

  if (algorithm === 'tilings') {
    const tt = algoConfig.tilingType || 'multiscale-truchet';
    if (tt === 'penrose') {
      const depth = algoConfig.subdivisions ?? 4;
      return {
        title: 'Penrose P3 Aperiodic Rhombi (Robinson Deflation)',
        general: [
          mathHtml('φ = (1 + √5)/2 ≈ 1.618;   P = A + (B − A)/φ,   Q = B + (A − B)/φ,   R = B + (C − B)/φ'),
          mathHtml('Thin rhombus (36°/144°) & Thick rhombus (72°/108°) + matching-rule arcs'),
        ],
        active: [
          mathHtml(`Deflate 10-triangle wheel ${depth} generations with golden ratio φ ≈ 1.618`),
          mathHtml(`Pen 1: Thin rhombi · Pen 2: Thick rhombi · Pen 3: Matching arcs (${algoConfig.showArcs !== false ? 'ON' : 'OFF'})`),
        ],
        badges: [...baseBadges, `Depth: ${depth}`],
      };
    }
    if (tt === 'isometric') {
      return {
        title: 'Isometric Cube Lattice + Face Hatching',
        general: [
          mathHtml('Hex center = (c·√3·R + (r mod 2)·√3/2·R,  1.5·r·R),   corners at k·60° − 90°'),
        ],
        active: [
          mathHtml(`${algoConfig.gridSize ?? 7} columns · 3 rhombus cube faces · ${algoConfig.concentricArcs ?? 3} plotter hatch lines`),
        ],
        badges: [...baseBadges, `Seed: ${seed}`],
      };
    }
    const isDiag = tt === 'diagonal-truchet';
    return {
      title: isDiag ? 'Diagonal Truchet Maze' : 'Multi-Scale Quadtree Truchet Arcs',
      general: [
        mathHtml('Subdivide cell into 4 quarters of size s/2 if rand() < P_split and depth < D_max'),
        mathHtml(isDiag ? 'Stroke diagonal (0° or 90°) + parallel offsets' : 'Stroke concentric quarter-circle arcs r_k = s·f_k at opposite corners'),
      ],
      active: [
        mathHtml(`Grid = ${algoConfig.gridSize ?? 8} cols,  D_max = ${isDiag ? 1 : (algoConfig.subdivisions ?? 3)},  P_split = ${numStr(algoConfig.splitProb ?? 0.48, 2)},  concentric = ${algoConfig.concentricArcs ?? 2}`),
      ],
      badges: [...baseBadges, `Seed: ${seed}`],
    };
  }

  // voronoi-tsp
  const outMode = algoConfig.outputMode || 'voronoi';
  const dist = algoConfig.imageDensity ? `Image (${algoConfig.imageName || 'uploaded'})` : (algoConfig.distribution || 'noise');
  return {
    title: `Weighted Voronoi / Delaunay / TSP (${outMode.toUpperCase()})`,
    general: [
      mathHtml('Lloyd step: p_i^{k+1} = p_i^k + β(w)·(Centroid(V(p_i^k)) − p_i^k)'),
      mathHtml(
        outMode === 'tsp'
          ? 'Single-Line TSP: minimize Σ |p_{π(k+1)} − p_{π(k)}|  (Nearest-Neighbor + 2-opt)'
          : 'Cell inset: v′ = c + (1 − ε)·(v − c)'
      ),
    ],
    active: [
      mathHtml(`N = ${algoConfig.pointCount ?? 140} sites · ${algoConfig.lloydIterations ?? 4} Lloyd relaxation iterations · inset ε = ${numStr(algoConfig.cellInset ?? 0.06, 2)}`),
    ],
    badges: [...baseBadges, `Density: ${dist}`, `Seed: ${seed}`],
  };
}
