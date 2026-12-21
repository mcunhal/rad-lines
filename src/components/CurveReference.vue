<template>
  <div class="curve-ref-wrap">
    <div class="selector-label">Curve Type</div>
    <button
      type="button"
      class="ref-toggle-btn"
      @click="expanded = !expanded"
    >
      <span class="active-curve-summary">
        <svg v-if="activeSpec" viewBox="0 0 72 52" class="mini-header-svg">
          <path
            :d="activeSpec.d"
            :fill="previewFill ? 'rgba(56, 189, 248, 0.28)' : 'none'"
            stroke="#38bdf8"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span class="active-curve-name">{{ activeSpec ? activeSpec.shortName : selectedCurve }}</span>
        <span v-if="activeSpec && activeSpec.usesRoundness" class="badge-curv">R</span>
        <span v-if="activeSpec && activeSpec.isClosed" class="badge-closed">Closed</span>
      </span>
      <span class="ref-chevron">{{ expanded ? '▾' : '▸' }}</span>
    </button>

    <div v-if="expanded" class="curve-ref-body">
      <div class="ref-toolbar">
        <div class="ref-mode-tabs">
          <button
            type="button"
            class="ref-tab"
            :class="{ active: shapeMode === 'polygon' }"
            @click="shapeMode = 'polygon'"
          >Polygon</button>
          <button
            type="button"
            class="ref-tab"
            :class="{ active: shapeMode === 'wave' }"
            @click="shapeMode = 'wave'"
          >Open Path</button>
        </div>
        <label class="ref-fill-check">
          <input type="checkbox" v-model="previewFill" />
          <span>Preview Fill</span>
        </label>
      </div>

      <div class="ref-legend">
        <span class="badge-curv">R</span> Roundness works ({{ roundnessDisplay }})
        <span class="badge-closed ml-2">Closed</span> Clean fill &amp; seam
      </div>

      <div class="curve-grid">
        <button
          v-for="item in renderedCurves"
          :key="item.value"
          type="button"
          class="curve-card"
          :class="{ active: selectedCurve === item.value }"
          :title="item.hint"
          @click="$emit('select', item.value)"
        >
          <svg viewBox="0 0 72 52" class="curve-svg">
            <!-- Control hull -->
            <polyline
              :points="hullPointsStr"
              fill="none"
              stroke="rgba(148, 163, 184, 0.28)"
              stroke-width="0.9"
              stroke-dasharray="2,2"
            />
            <!-- Curve path -->
            <path
              :d="item.d"
              :fill="previewFill ? 'rgba(56, 189, 248, 0.25)' : 'none'"
              :stroke="selectedCurve === item.value ? '#38bdf8' : '#e2e8f0'"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <!-- Control points -->
            <circle
              v-for="(pt, idx) in activePoints"
              :key="idx"
              :cx="pt[0]"
              :cy="pt[1]"
              r="1.7"
              :fill="idx === 0 ? '#4ade80' : '#f59e0b'"
            />
          </svg>
          <div class="curve-name">{{ item.shortName }}</div>
          <div class="curve-badges">
            <span v-if="item.usesRoundness" class="badge-curv" :title="`Roundness sets ${item.paramName}`">
              R·{{ item.paramName }}
            </span>
            <span v-if="item.isClosed" class="badge-closed" title="Closes loop cleanly with Z">Closed</span>
            <span v-else-if="item.isOpenTrim" class="badge-trim" title="Trims first & last segment">Trim</span>
          </div>
        </button>
      </div>

      <div class="ref-compat">
        <div class="ref-compat-title">Where Curvature (Roundness) &amp; Fill Work</div>
        <div class="ref-compat-row">
          <span class="compat-label">Roundness:</span>
          <span>Only <strong>Cardinal</strong> (<code>tension</code>), <strong>Catmull-Rom</strong> (<code>alpha</code>), and <strong>Bundle</strong> (<code>beta</code>). Dragging Roundness updates the previews above live.</span>
        </div>
        <div class="ref-compat-row">
          <span class="compat-label">Fill works:</span>
          <span><strong>Rad Lines</strong>, <strong>Superformula</strong>, <strong>Differential Growth</strong>, <strong>Reaction-Diffusion</strong>, <strong>Penrose</strong>, <strong>Isometric Cubes</strong>, <strong>Voronoi</strong>, <strong>TSP</strong>. (Best on <code>Closed</code> curves; open curves leave one chord unstroked.)</span>
        </div>
        <div class="ref-compat-row">
          <span class="compat-label">No Fill (open):</span>
          <span><strong>Flow Lines</strong>, <strong>Flow Fields</strong>, <strong>Harmonograph</strong>, <strong>L-Systems</strong>, <strong>Attractors</strong>, <strong>Truchet</strong>, <strong>Delaunay</strong>, <strong>Stipple</strong>. (Closed curves automatically switch to their open counterpart on open strokes.)</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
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

const POLYGON_PTS = [
  [36, 7],
  [61, 21],
  [52, 44],
  [18, 43],
  [11, 19],
];

const WAVE_PTS = [
  [7, 38],
  [21, 12],
  [36, 36],
  [51, 11],
  [65, 34],
];

const CURVE_SPECS = [
  {
    value: 'curveCardinalClosed',
    shortName: 'Cardinal Closed',
    fn: (r) => curveCardinalClosed.tension(r),
    usesRoundness: true,
    paramName: 'tension',
    isClosed: true,
    hint: 'Closed interpolating spline passing through every vertex. Roundness = tension (0 smooth, 1 linear, <0 or >1 loops).',
  },
  {
    value: 'curveCardinal',
    shortName: 'Cardinal',
    fn: (r) => curveCardinal.tension(r),
    usesRoundness: true,
    paramName: 'tension',
    isClosed: false,
    hint: 'Open interpolating spline through every vertex. Roundness = tension.',
  },
  {
    value: 'curveCardinalOpen',
    shortName: 'Cardinal Open',
    fn: (r) => curveCardinalOpen.tension(r),
    usesRoundness: true,
    paramName: 'tension',
    isClosed: false,
    isOpenTrim: true,
    hint: 'Open Cardinal spline omitting first & last span. Roundness = tension.',
  },
  {
    value: 'curveCatmullRomClosed',
    shortName: 'Catmull-Rom Cl.',
    fn: (r) => curveCatmullRomClosed.alpha(r),
    usesRoundness: true,
    paramName: 'alpha',
    isClosed: true,
    hint: 'Closed Catmull-Rom spline through every vertex. Roundness = alpha (0 uniform, 0.5 centripetal, 1 chordal).',
  },
  {
    value: 'curveCatmullRom',
    shortName: 'Catmull-Rom',
    fn: (r) => curveCatmullRom.alpha(r),
    usesRoundness: true,
    paramName: 'alpha',
    isClosed: false,
    hint: 'Open Catmull-Rom spline through every vertex. Roundness = alpha.',
  },
  {
    value: 'curveCatmullRomOpen',
    shortName: 'Catmull-Rom Op.',
    fn: (r) => curveCatmullRomOpen.alpha(r),
    usesRoundness: true,
    paramName: 'alpha',
    isClosed: false,
    isOpenTrim: true,
    hint: 'Open Catmull-Rom omitting first & last span. Roundness = alpha.',
  },
  {
    value: 'curveBundle',
    shortName: 'Bundle',
    fn: (r) => curveBundle.beta(r),
    usesRoundness: true,
    paramName: 'beta',
    isClosed: false,
    hint: 'Straightened B-spline. Roundness = beta (0 = straight line from start to end, 1 = full cubic B-spline).',
  },
  {
    value: 'curveBasisClosed',
    shortName: 'Basis Closed',
    fn: () => curveBasisClosed,
    usesRoundness: false,
    isClosed: true,
    hint: 'Closed cubic B-spline approximating control polygon smoothly inside vertices. Fixed curvature.',
  },
  {
    value: 'curveBasis',
    shortName: 'Basis',
    fn: () => curveBasis,
    usesRoundness: false,
    isClosed: false,
    hint: 'Open cubic B-spline anchored at start & end, pulling smoothly inside middle vertices. Fixed curvature.',
  },
  {
    value: 'curveBasisOpen',
    shortName: 'Basis Open',
    fn: () => curveBasisOpen,
    usesRoundness: false,
    isClosed: false,
    isOpenTrim: true,
    hint: 'Open cubic B-spline omitting endpoints. Fixed curvature.',
  },
  {
    value: 'curveLinearClosed',
    shortName: 'Linear Closed',
    fn: () => curveLinearClosed,
    usesRoundness: false,
    isClosed: true,
    hint: 'Sharp straight polygon edges closed cleanly with Z. Fixed curvature.',
  },
  {
    value: 'curveLinear',
    shortName: 'Linear',
    fn: () => curveLinear,
    usesRoundness: false,
    isClosed: false,
    hint: 'Open sharp polyline (no closing segment). Fixed curvature.',
  },
  {
    value: 'curveNatural',
    shortName: 'Natural',
    fn: () => curveNatural,
    usesRoundness: false,
    isClosed: false,
    hint: 'Natural cubic spline through every vertex with zero 2nd derivative at endpoints. Fixed curvature.',
  },
  {
    value: 'curveMonotoneX',
    shortName: 'Monotone X',
    fn: () => curveMonotoneX,
    usesRoundness: false,
    isClosed: false,
    hint: 'Smooth cubic spline preserving monotonicity in X (no Y overshoots on X-ordered paths). Fixed curvature.',
  },
  {
    value: 'curveMonotoneY',
    shortName: 'Monotone Y',
    fn: () => curveMonotoneY,
    usesRoundness: false,
    isClosed: false,
    hint: 'Smooth cubic spline preserving monotonicity in Y. Fixed curvature.',
  },
  {
    value: 'curveBumpX',
    shortName: 'Bump X',
    fn: () => curveBumpX,
    usesRoundness: false,
    isClosed: false,
    hint: 'Horizontal-tangent Bézier S-curves between consecutive points. Fixed curvature.',
  },
  {
    value: 'curveBumpY',
    shortName: 'Bump Y',
    fn: () => curveBumpY,
    usesRoundness: false,
    isClosed: false,
    hint: 'Vertical-tangent Bézier S-curves between consecutive points. Fixed curvature.',
  },
  {
    value: 'curveStep',
    shortName: 'Step (Mid)',
    fn: () => curveStep,
    usesRoundness: false,
    isClosed: false,
    hint: 'Orthogonal staircase switching vertically at the midpoint between X coordinates. Fixed curvature.',
  },
  {
    value: 'curveStepBefore',
    shortName: 'Step Before',
    fn: () => curveStepBefore,
    usesRoundness: false,
    isClosed: false,
    hint: 'Orthogonal staircase moving vertically first, then horizontally. Fixed curvature.',
  },
  {
    value: 'curveStepAfter',
    shortName: 'Step After',
    fn: () => curveStepAfter,
    usesRoundness: false,
    isClosed: false,
    hint: 'Orthogonal staircase moving horizontally first, then vertically. Fixed curvature.',
  },
];

export default {
  name: 'CurveReference',
  props: {
    selectedCurve: { type: String, default: 'curveCardinalClosed' },
    roundness: { type: Number, default: 0.8 },
    fillEnabled: { type: Boolean, default: false },
  },
  data() {
    return {
      expanded: true,
      shapeMode: 'polygon', // 'polygon' | 'wave'
      previewFill: false,
    };
  },
  watch: {
    fillEnabled: {
      immediate: true,
      handler(val) {
        this.previewFill = Boolean(val);
      },
    },
  },
  computed: {
    activePoints() {
      return this.shapeMode === 'polygon' ? POLYGON_PTS : WAVE_PTS;
    },
    hullPointsStr() {
      const pts = this.activePoints;
      const list = this.shapeMode === 'polygon' ? [...pts, pts[0]] : pts;
      return list.map((p) => `${p[0]},${p[1]}`).join(' ');
    },
    roundnessDisplay() {
      return Number.isFinite(Number(this.roundness)) ? Number(this.roundness).toFixed(1) : '0.8';
    },
    renderedCurves() {
      const r = Number.isFinite(Number(this.roundness)) ? Number(this.roundness) : 0.8;
      return CURVE_SPECS.map((spec) => {
        const gen = line().curve(spec.fn(r));
        return {
          ...spec,
          d: gen(this.activePoints) || '',
        };
      });
    },
    activeSpec() {
      return this.renderedCurves.find((c) => c.value === this.selectedCurve) || this.renderedCurves[0];
    },
  },
};
</script>

<style scoped lang="scss">
.curve-ref-wrap {
  padding: 6px 12px 8px 12px;
}

.selector-label {
  font-size: 11px;
  color: #bdbdbd;
  margin-bottom: 4px;
}

.ref-toggle-btn {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #1a202a;
  color: #e2e8f0;
  border: 1px solid #38bdf8;
  border-radius: 4px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  &:hover {
    background: #222b38;
  }
}

.active-curve-summary {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.mini-header-svg {
  width: 28px;
  height: 20px;
  flex-shrink: 0;
  background: #0d1117;
  border: 1px solid #2e3642;
  border-radius: 2px;
}

.active-curve-name {
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ref-chevron {
  font-size: 11px;
  color: #9ca3af;
}

.curve-ref-body {
  margin-top: 6px;
  background: #1b1f26;
  border: 1px solid #323945;
  border-radius: 4px;
  padding: 7px;
}

.ref-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 5px;
  gap: 6px;
}

.ref-mode-tabs {
  display: flex;
  background: #111418;
  border: 1px solid #374151;
  border-radius: 3px;
  overflow: hidden;
}

.ref-tab {
  background: transparent;
  color: #9ca3af;
  border: none;
  font-size: 10px;
  padding: 2px 7px;
  cursor: pointer;
  &.active {
    background: #1c76e1;
    color: #fff;
  }
}

.ref-fill-check {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  color: #cbd5e1;
  cursor: pointer;
}

.ref-legend {
  font-size: 9.5px;
  color: #94a3b8;
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.curve-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
}

.curve-card {
  background: #12151b;
  border: 1px solid #2e3642;
  border-radius: 4px;
  padding: 4px 4px 5px 4px;
  text-align: center;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  transition: border-color 0.12s, background 0.12s;
  &:hover {
    border-color: #60a5fa;
    background: #18202c;
  }
  &.active {
    border-color: #38bdf8;
    background: #152538;
    box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35);
  }
}

.curve-svg {
  width: 100%;
  height: 46px;
  display: block;
}

.curve-name {
  font-size: 10px;
  font-weight: 600;
  color: #e2e8f0;
  margin-top: 2px;
  line-height: 1.2;
}

.curve-badges {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 3px;
  margin-top: 3px;
  min-height: 14px;
}

.badge-curv {
  display: inline-block;
  font-size: 9px;
  font-weight: 700;
  color: #fbbf24;
  background: rgba(251, 191, 36, 0.14);
  border: 1px solid rgba(251, 191, 36, 0.35);
  border-radius: 2px;
  padding: 0 3px;
  line-height: 1.3;
}

.badge-closed {
  display: inline-block;
  font-size: 9px;
  font-weight: 700;
  color: #4ade80;
  background: rgba(74, 222, 128, 0.14);
  border: 1px solid rgba(74, 222, 128, 0.35);
  border-radius: 2px;
  padding: 0 3px;
  line-height: 1.3;
}

.badge-trim {
  display: inline-block;
  font-size: 9px;
  color: #94a3b8;
  background: rgba(148, 163, 184, 0.12);
  border: 1px solid rgba(148, 163, 184, 0.25);
  border-radius: 2px;
  padding: 0 3px;
  line-height: 1.3;
}

.ref-compat {
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 10px;
  color: #cbd5e1;
  line-height: 1.35;
}

.ref-compat-title {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #93c5fd;
  margin-bottom: 4px;
}

.ref-compat-row {
  margin-bottom: 4px;
  code {
    color: #fbbf24;
    font-size: 9.5px;
  }
}

.compat-label {
  color: #93c5fd;
  font-weight: 700;
  margin-right: 4px;
}
</style>
