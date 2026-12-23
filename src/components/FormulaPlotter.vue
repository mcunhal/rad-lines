<template>
  <div class="formula-plotter">
    <div class="plotter-header">
      <div class="plotter-title-group">
        <span class="plotter-title">
          Formula &amp; Metric Plots (<code>i = 0..{{ Math.max(0, items.length - 1) }}</code>)
        </span>
        <div class="plotter-modes">
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'separate' }"
            @click="viewMode = 'separate'"
          >Separate</button>
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'overlay' }"
            @click="viewMode = 'overlay'"
          >Overlay (0-1)</button>
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'xy' }"
            @click="viewMode = 'xy'"
          >XY Path</button>
        </div>
        <button
          v-if="formulaSummary"
          type="button"
          class="formula-toggle-btn"
          :class="{ active: showFullFormula }"
          @click="showFullFormula = !showFullFormula"
        >{{ showFullFormula ? 'Hide Full Formula' : 'Show Full Formula' }}</button>
      </div>

      <div class="series-toggles" v-if="viewMode !== 'xy'">
        <label
          v-for="s in activeSeriesDefs"
          :key="s.key"
          class="series-pill"
          :class="{ checked: selectedKeys.includes(s.key) }"
          :style="selectedKeys.includes(s.key) ? { borderColor: s.color, color: '#fff' } : {}"
        >
          <input
            type="checkbox"
            :value="s.key"
            v-model="selectedKeys"
          />
          <span class="series-dot" :style="{ backgroundColor: s.color }"></span>
          {{ s.label }}
        </label>
      </div>
    </div>

    <!-- Pretty Human-Readable Formula Card -->
    <div v-if="formulaSummary && showFullFormula" class="full-formula-card">
      <div class="formula-card-head">
        <span class="formula-card-title">{{ formulaSummary.title }}</span>
        <div class="formula-view-tabs">
          <button
            type="button"
            class="ftab-btn"
            :class="{ active: formulaDisplay === 'active' }"
            @click="formulaDisplay = 'active'"
          >Live Equation</button>
          <button
            type="button"
            class="ftab-btn"
            :class="{ active: formulaDisplay === 'general' }"
            @click="formulaDisplay = 'general'"
          >General Form</button>
          <button
            type="button"
            class="ftab-btn"
            :class="{ active: formulaDisplay === 'both' }"
            @click="formulaDisplay = 'both'"
          >Both</button>
        </div>
      </div>

      <div v-if="(formulaDisplay === 'both' || formulaDisplay === 'general') && formulaSummary.general && formulaSummary.general.length" class="pretty-eq-section">
        <div v-if="formulaDisplay === 'both'" class="eq-sub-caption">General Form</div>
        <div
          v-for="(lineHtml, li) in formulaSummary.general"
          :key="'gen-' + li"
          class="pretty-eq-line gen-line"
          v-html="lineHtml"
        ></div>
      </div>

      <div v-if="(formulaDisplay === 'both' || formulaDisplay === 'active') && formulaSummary.active && formulaSummary.active.length" class="pretty-eq-section">
        <div v-if="formulaDisplay === 'both'" class="eq-sub-caption">With Active Parameters &amp; Imposed Formulas</div>
        <div
          v-for="(lineHtml, li) in formulaSummary.active"
          :key="'act-' + li"
          class="pretty-eq-line act-line"
          v-html="lineHtml"
        ></div>
      </div>

      <div v-if="formulaSummary.badges && formulaSummary.badges.length" class="formula-badges">
        <span v-for="(badge, bi) in formulaSummary.badges" :key="'b-' + bi" class="f-badge">{{ badge }}</span>
      </div>
    </div>

    <!-- Live Readout for Inspected / Active Iteration -->
    <div class="plotter-readout" v-if="inspectedItem">
      <span class="readout-badge">i = {{ inspectedItem.i }}</span>
      <span v-for="s in readoutSeries" :key="'ro-' + s.key" class="readout-item">
        {{ s.label }}: <strong>{{ fmt(getValue(inspectedItem, s.key)) }}</strong><span v-if="s.unit"> {{ s.unit }}</span>
      </span>
      <span class="readout-pen">
        <span class="pen-swatch-mini" :style="{ backgroundColor: inspectedItem.penColor }"></span>
        L{{ inspectedItem.penIndex + 1 }} ({{ inspectedItem.penWidthMm }}mm)
      </span>
      <span class="readout-hint">Click chart to scrub step</span>
    </div>

    <!-- Separate Small Multiples View -->
    <div v-if="viewMode === 'separate'" class="charts-grid">
      <div
        v-for="chart in separateCharts"
        :key="chart.key"
        class="chart-card"
      >
        <div class="chart-card-head">
          <span class="chart-name">
            <span class="series-dot" :style="{ backgroundColor: chart.color }"></span>
            {{ chart.label }} <span class="chart-unit" v-if="chart.unit">({{ chart.unit }})</span>
          </span>
          <span class="chart-range">{{ fmt(chart.minVal) }} .. {{ fmt(chart.maxVal) }}</span>
        </div>
        <div v-if="chart.error" class="chart-err">{{ chart.error }}</div>
        <svg
          :viewBox="`0 0 ${chartW} ${chartH}`"
          class="chart-svg"
          @mousemove="onChartMouseMove($event, chartW)"
          @mouseleave="hoveredIndex = null"
          @click="onChartClick($event, chartW)"
        >
          <!-- Horizontal gridlines -->
          <line
            v-for="(tick, ti) in chart.yTicks"
            :key="'g-' + ti"
            :x1="pad.left"
            :x2="chartW - pad.right"
            :y1="tick.y"
            :y2="tick.y"
            class="grid-line"
          />
          <text
            v-for="(tick, ti) in chart.yTicks"
            :key="'t-' + ti"
            :x="pad.left - 4"
            :y="tick.y + 3"
            text-anchor="end"
            class="axis-text"
          >{{ tick.label }}</text>

          <!-- Zero line if within domain -->
          <line
            v-if="chart.zeroY !== null"
            :x1="pad.left"
            :x2="chartW - pad.right"
            :y1="chart.zeroY"
            :y2="chart.zeroY"
            class="zero-line"
          />

          <!-- Curve path -->
          <path :d="chart.linePath" fill="none" :stroke="chart.color" stroke-width="1.6" />

          <!-- Iteration points colored by pen -->
          <circle
            v-for="pt in chart.points"
            :key="pt.i"
            :cx="pt.cx"
            :cy="pt.cy"
            :r="pt.i === activeIndex ? 4 : (items.length > 80 ? 1.6 : 2.6)"
            :fill="pt.penColor"
            :stroke="pt.i === activeIndex ? '#ffffff' : 'rgba(255,255,255,0.45)'"
            :stroke-width="pt.i === activeIndex ? 1.5 : 0.6"
            :opacity="pt.i < visibleCount ? 1 : 0.28"
          />

          <!-- Active / hovered cursor line -->
          <line
            v-if="activeCursorX !== null"
            :x1="activeCursorX"
            :x2="activeCursorX"
            :y1="pad.top"
            :y2="chartH - pad.bottom"
            class="cursor-line"
          />

          <!-- X-axis labels -->
          <text :x="pad.left" :y="chartH - 3" text-anchor="start" class="axis-text">0</text>
          <text :x="(pad.left + chartW - pad.right) / 2" :y="chartH - 3" text-anchor="middle" class="axis-text">
            i={{ Math.floor((items.length - 1) / 2) }}
          </text>
          <text :x="chartW - pad.right" :y="chartH - 3" text-anchor="end" class="axis-text">
            {{ Math.max(0, items.length - 1) }}
          </text>
        </svg>
      </div>
    </div>

    <!-- Overlay Normalized View -->
    <div v-else-if="viewMode === 'overlay'" class="overlay-wrap">
      <svg
        :viewBox="`0 0 ${overlayW} ${overlayH}`"
        class="chart-svg overlay-svg"
        @mousemove="onChartMouseMove($event, overlayW)"
        @mouseleave="hoveredIndex = null"
        @click="onChartClick($event, overlayW)"
      >
        <line
          v-for="v in [0, 0.25, 0.5, 0.75, 1]"
          :key="v"
          :x1="pad.left"
          :x2="overlayW - pad.right"
          :y1="overlayY(v)"
          :y2="overlayY(v)"
          class="grid-line"
        />
        <text
          v-for="v in [0, 0.5, 1]"
          :key="'lbl-' + v"
          :x="pad.left - 5"
          :y="overlayY(v) + 3"
          text-anchor="end"
          class="axis-text"
        >{{ v.toFixed(1) }}</text>

        <g v-for="series in overlaySeries" :key="series.key">
          <path :d="series.linePath" fill="none" :stroke="series.color" stroke-width="2" opacity="0.9" />
          <circle
            v-if="series.activePt"
            :cx="series.activePt.cx"
            :cy="series.activePt.cy"
            r="4"
            :fill="series.color"
            stroke="#ffffff"
            stroke-width="1.4"
          />
        </g>

        <line
          v-if="overlayCursorX !== null"
          :x1="overlayCursorX"
          :x2="overlayCursorX"
          :y1="pad.top"
          :y2="overlayH - pad.bottom"
          class="cursor-line"
        />

        <text :x="pad.left" :y="overlayH - 4" text-anchor="start" class="axis-text">i = 0</text>
        <text :x="overlayW - pad.right" :y="overlayH - 4" text-anchor="end" class="axis-text">
          i = {{ Math.max(0, items.length - 1) }}
        </text>
      </svg>
    </div>

    <!-- 2D XY Position Trajectory View -->
    <div v-else class="xy-wrap">
      <div class="xy-info">
        Center trajectory <code>(X(i), Y(i))</code> over paper bounds <code>{{ paperWidth }} × {{ paperHeight }} cm</code>
      </div>
      <svg :viewBox="`0 0 ${xyBox.w} ${xyBox.h}`" class="xy-svg">
        <rect
          :x="xyBox.pad"
          :y="xyBox.pad"
          :width="xyBox.innerW"
          :height="xyBox.innerH"
          fill="#1b1b1b"
          stroke="#555"
          stroke-width="1"
        />
        <path :d="xyPathD" fill="none" stroke="#60a5fa" stroke-width="1.5" stroke-dasharray="3 2" />
        <circle
          v-for="pt in xyPoints"
          :key="pt.i"
          :cx="pt.cx"
          :cy="pt.cy"
          :r="pt.i === activeIndex ? 5 : 3"
          :fill="pt.penColor"
          :stroke="pt.i === activeIndex ? '#ffffff' : '#111'"
          stroke-width="1.2"
          style="cursor: pointer"
          @mouseenter="hoveredIndex = pt.i"
          @mouseleave="hoveredIndex = null"
          @click="$emit('select-step', pt.i + 1)"
        />
      </svg>
    </div>
  </div>
</template>

<script>
import { scaleLinear, line, curveStepAfter } from 'd3';

const FALLBACK_SERIES_DEFS = [
  { key: 'scale', label: 'Scale', unit: 'cm', color: '#38bdf8', errorKey: 'scale', defaultSelected: true },
  { key: 'rotation', label: 'Rotation', unit: '°', color: '#f472b6', errorKey: 'rotation', defaultSelected: true },
  { key: 'x', label: 'X Pos', unit: 'cm', color: '#4ade80', errorKey: 'x', defaultSelected: true },
  { key: 'y', label: 'Y Pos', unit: 'cm', color: '#fbbf24', errorKey: 'y', defaultSelected: true },
  { key: 'radius', label: 'Radius', unit: 'cm', color: '#a78bfa', errorKey: 'scale', defaultSelected: false },
  { key: 'penLayer', label: 'Pen Layer', unit: '#', color: '#fb7185', errorKey: 'pen', isStep: true, defaultSelected: false },
];

export default {
  name: 'FormulaPlotter',
  props: {
    items: { type: Array, default: () => [] },
    errors: { type: Object, default: () => ({}) },
    seriesDefs: { type: Array, default: null },
    formulaSummary: { type: Object, default: null },
    visibleCount: { type: Number, default: 25 },
    paperWidth: { type: Number, default: 21 },
    paperHeight: { type: Number, default: 29.7 },
  },
  data() {
    return {
      selectedKeys: ['scale', 'rotation', 'x', 'y'],
      lastSchemaSignature: '',
      viewMode: 'separate', // 'separate' | 'overlay' | 'xy'
      showFullFormula: true,
      formulaDisplay: 'active', // 'active' | 'general' | 'both'
      hoveredIndex: null,
      chartW: 260,
      chartH: 102,
      overlayW: 720,
      overlayH: 145,
      pad: { top: 10, right: 12, bottom: 18, left: 42 },
    };
  },
  computed: {
    activeSeriesDefs() {
      return Array.isArray(this.seriesDefs) && this.seriesDefs.length > 0
        ? this.seriesDefs
        : FALLBACK_SERIES_DEFS;
    },
    schemaSignature() {
      return this.activeSeriesDefs.map((s) => s.key).join('|');
    },
    readoutSeries() {
      const selected = this.activeSeriesDefs.filter(
        (s) => s.key !== 'penLayer' && this.selectedKeys.includes(s.key)
      );
      return selected.length > 0 ? selected : this.activeSeriesDefs.slice(0, 4);
    },
    activeIndex() {
      if (this.hoveredIndex !== null && this.items[this.hoveredIndex]) {
        return this.hoveredIndex;
      }
      if (this.items.length === 0) return -1;
      return Math.max(0, Math.min(this.items.length - 1, this.visibleCount - 1));
    },
    inspectedItem() {
      if (this.activeIndex < 0) return null;
      return this.items[this.activeIndex] || null;
    },
    xDomainMax() {
      return Math.max(1, this.items.length - 1);
    },
    activeCursorX() {
      if (this.activeIndex < 0 || this.items.length === 0) return null;
      const sx = scaleLinear()
        .domain([0, this.xDomainMax])
        .range([this.pad.left, this.chartW - this.pad.right]);
      return sx(this.activeIndex);
    },
    overlayCursorX() {
      if (this.activeIndex < 0 || this.items.length === 0) return null;
      const sx = scaleLinear()
        .domain([0, this.xDomainMax])
        .range([this.pad.left, this.overlayW - this.pad.right]);
      return sx(this.activeIndex);
    },
    separateCharts() {
      const sx = scaleLinear()
        .domain([0, this.xDomainMax])
        .range([this.pad.left, this.chartW - this.pad.right]);

      return this.activeSeriesDefs
        .filter((s) => this.selectedKeys.includes(s.key))
        .map((s) => {
          const vals = this.items.map((it) => this.getValue(it, s.key));
          const minVal = vals.length ? Math.min(...vals) : 0;
          const maxVal = vals.length ? Math.max(...vals) : 1;
          let domMin = minVal;
          let domMax = maxVal;
          if (Math.abs(domMax - domMin) < 1e-6) {
            const delta = Math.abs(domMin) * 0.1 || 1;
            domMin -= delta;
            domMax += delta;
          } else {
            const margin = (domMax - domMin) * 0.08;
            domMin -= margin;
            domMax += margin;
          }

          const sy = scaleLinear()
            .domain([domMin, domMax])
            .range([this.chartH - this.pad.bottom, this.pad.top]);

          const pts = this.items.map((it, idx) => ({
            i: it.i,
            cx: sx(idx),
            cy: sy(vals[idx]),
            penColor: it.penColor,
          }));

          const gen = line()
            .x((d) => d.cx)
            .y((d) => d.cy);
          if (s.isStep) {
            gen.curve(curveStepAfter);
          }

          const yTickVals = [domMin, (domMin + domMax) / 2, domMax];
          const yTicks = yTickVals.map((v) => ({
            y: sy(v),
            label: this.fmtShort(v),
          }));

          const zeroY = domMin < 0 && domMax > 0 ? sy(0) : null;

          return {
            ...s,
            error: s.errorKey && this.errors && this.errors[s.errorKey] ? this.errors[s.errorKey] : '',
            minVal,
            maxVal,
            points: pts,
            linePath: pts.length ? gen(pts) : '',
            yTicks,
            zeroY,
          };
        });
    },
    overlaySeries() {
      const sx = scaleLinear()
        .domain([0, this.xDomainMax])
        .range([this.pad.left, this.overlayW - this.pad.right]);

      return this.activeSeriesDefs
        .filter((s) => this.selectedKeys.includes(s.key))
        .map((s) => {
          const vals = this.items.map((it) => this.getValue(it, s.key));
          const minVal = vals.length ? Math.min(...vals) : 0;
          const maxVal = vals.length ? Math.max(...vals) : 1;
          const span = maxVal - minVal;

          const pts = this.items.map((it, idx) => {
            const norm = span < 1e-6 ? 0.5 : (vals[idx] - minVal) / span;
            return {
              i: it.i,
              cx: sx(idx),
              cy: this.overlayY(norm),
            };
          });

          const gen = line()
            .x((d) => d.cx)
            .y((d) => d.cy);
          if (s.isStep) gen.curve(curveStepAfter);

          return {
            ...s,
            linePath: pts.length ? gen(pts) : '',
            activePt: this.activeIndex >= 0 ? pts[this.activeIndex] || null : null,
          };
        });
    },
    xyBox() {
      const pad = 12;
      const maxH = 126;
      const aspect = this.paperWidth / Math.max(0.1, this.paperHeight);
      const innerH = maxH - pad * 2;
      const innerW = Math.max(40, Math.min(340, innerH * aspect));
      return {
        pad,
        innerW,
        innerH,
        w: innerW + pad * 2,
        h: innerH + pad * 2,
      };
    },
    xyPoints() {
      const sx = scaleLinear()
        .domain([0, Math.max(0.1, this.paperWidth)])
        .range([this.xyBox.pad, this.xyBox.pad + this.xyBox.innerW]);
      const sy = scaleLinear()
        .domain([0, Math.max(0.1, this.paperHeight)])
        .range([this.xyBox.pad, this.xyBox.pad + this.xyBox.innerH]);

      return this.items.map((it) => ({
        i: it.i,
        cx: sx(it.x),
        cy: sy(it.y),
        penColor: it.penColor,
      }));
    },
    xyPathD() {
      if (!this.xyPoints.length) return '';
      const gen = line()
        .x((d) => d.cx)
        .y((d) => d.cy);
      return gen(this.xyPoints) || '';
    },
  },
  watch: {
    schemaSignature: {
      immediate: true,
      handler(sig) {
        if (sig === this.lastSchemaSignature) return;
        this.lastSchemaSignature = sig;
        const defaults = this.activeSeriesDefs
          .filter((s) => s.defaultSelected)
          .map((s) => s.key);
        this.selectedKeys = defaults.length > 0
          ? defaults
          : this.activeSeriesDefs.slice(0, 4).map((s) => s.key);
      },
    },
  },
  methods: {
    getValue(item, key) {
      if (!item) return 0;
      if (key === 'penLayer') return item.penIndex + 1;
      if (item.metrics && item.metrics[key] !== undefined) {
        return Number(item.metrics[key]) || 0;
      }
      return Number(item[key]) || 0;
    },
    overlayY(normVal) {
      const sy = scaleLinear()
        .domain([0, 1])
        .range([this.overlayH - this.pad.bottom, this.pad.top]);
      return sy(normVal);
    },
    fmt(v) {
      if (!Number.isFinite(v)) return '—';
      if (Math.abs(v) >= 100) return v.toFixed(1);
      if (Math.abs(v) > 0 && Math.abs(v) < 0.05) return v.toFixed(4);
      return v.toFixed(2);
    },
    fmtShort(v) {
      if (!Number.isFinite(v)) return '';
      if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1)}k`;
      if (Math.abs(v) >= 100) return v.toFixed(0);
      if (Math.abs(v) > 0 && Math.abs(v) < 0.1) return v.toFixed(3);
      return v.toFixed(1);
    },
    indexFromEvent(event, viewBoxW) {
      if (!this.items.length) return null;
      const svg = event.currentTarget;
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return null;
      const relX = ((event.clientX - rect.left) / rect.width) * viewBoxW;
      const plotW = viewBoxW - this.pad.left - this.pad.right;
      const t = Math.max(0, Math.min(1, (relX - this.pad.left) / Math.max(1, plotW)));
      return Math.round(t * (this.items.length - 1));
    },
    onChartMouseMove(event, viewBoxW) {
      this.hoveredIndex = this.indexFromEvent(event, viewBoxW);
    },
    onChartClick(event, viewBoxW) {
      const idx = this.indexFromEvent(event, viewBoxW);
      if (idx !== null) {
        this.$emit('select-step', idx + 1);
      }
    },
  },
};
</script>

<style scoped lang="scss">
.formula-plotter {
  background: #1f1f1f;
  color: #e5e5e5;
  border-top: 1px solid #3c3c3c;
  padding: 8px 12px;
  flex-shrink: 0;
  max-height: 44vh;
  overflow-y: auto;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.plotter-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.plotter-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.plotter-title {
  font-size: 12px;
  font-weight: 600;
  color: #f3f4f6;
  code {
    color: #fbbf24;
  }
}

.plotter-modes {
  display: flex;
  background: #2b2b2b;
  border: 1px solid #444;
  border-radius: 4px;
  overflow: hidden;
}

.mode-btn,
.formula-toggle-btn {
  background: transparent;
  color: #bbb;
  border: none;
  font-size: 11px;
  padding: 2px 8px;
  cursor: pointer;
  &.active {
    background: #1c76e1;
    color: #fff;
  }
}

.formula-toggle-btn {
  background: #2b2b2b;
  border: 1px solid #4a4a4a;
  border-radius: 4px;
  &.active {
    background: #334155;
    border-color: #60a5fa;
    color: #e0f2fe;
  }
}

.full-formula-card {
  background: linear-gradient(180deg, #1b1e26 0%, #171920 100%);
  border: 1px solid #353c4d;
  border-radius: 6px;
  padding: 8px 12px;
  margin-bottom: 7px;
}

.formula-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.formula-card-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: #93c5fd;
}

.formula-view-tabs {
  display: flex;
  background: #252830;
  border: 1px solid #3d4352;
  border-radius: 4px;
  overflow: hidden;
}

.ftab-btn {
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

.pretty-eq-section {
  & + .pretty-eq-section {
    margin-top: 6px;
    padding-top: 6px;
    border-top: 1px solid #2b3140;
  }
}

.eq-sub-caption {
  font-size: 9px;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: #7c89a6;
  margin-bottom: 2px;
}

.pretty-eq-line {
  font-family: 'Cambria Math', 'STIX Two Math', Georgia, 'Times New Roman', serif;
  font-size: 14px;
  line-height: 1.65;
  letter-spacing: 0.01em;
  word-break: break-word;

  ::v-deep sup {
    font-size: 0.72em;
    line-height: 0;
    vertical-align: super;
    color: #bae6fd;
  }

  ::v-deep sub {
    font-size: 0.72em;
    line-height: 0;
    vertical-align: sub;
    color: #cbd5e1;
  }

  ::v-deep .math-user {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.86em;
    background: rgba(251, 191, 36, 0.14);
    border: 1px solid rgba(251, 191, 36, 0.35);
    color: #fde68a;
    border-radius: 3px;
    padding: 0 4px;
    margin: 0 1px;
    white-space: nowrap;
  }
}

.gen-line {
  color: #cbd5e1;
}

.act-line {
  color: #f8fafc;
}

.formula-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 6px;
  padding-top: 5px;
  border-top: 1px solid #262c3a;
}

.f-badge {
  font-size: 10px;
  color: #a5b4cf;
  background: #232734;
  border: 1px solid #343b4e;
  border-radius: 10px;
  padding: 1px 7px;
}

.series-toggles {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.series-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #9ca3af;
  background: #2a2a2a;
  border: 1px solid #444;
  border-radius: 12px;
  padding: 1px 8px;
  margin: 0;
  cursor: pointer;
  user-select: none;
  input {
    display: none;
  }
}

.series-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.plotter-readout {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: #cbd5e1;
  background: #282828;
  border-radius: 4px;
  padding: 3px 8px;
  margin-bottom: 6px;
  strong {
    color: #fff;
    font-family: monospace;
  }
}

.readout-badge {
  background: #1c76e1;
  color: #fff;
  font-weight: 700;
  font-family: monospace;
  padding: 1px 6px;
  border-radius: 3px;
}

.readout-pen {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pen-swatch-mini {
  width: 9px;
  height: 9px;
  border-radius: 2px;
  display: inline-block;
  border: 1px solid #fff;
}

.readout-hint {
  margin-left: auto;
  font-size: 10px;
  color: #94a3b8;
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 8px;
}

.chart-card {
  background: #272727;
  border: 1px solid #3b3b3b;
  border-radius: 4px;
  padding: 5px 6px 2px;
}

.chart-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
  margin-bottom: 2px;
}

.chart-name {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 600;
  color: #f3f4f6;
}

.chart-unit {
  color: #9ca3af;
  font-weight: 400;
}

.chart-range {
  font-size: 10px;
  font-family: monospace;
  color: #9ca3af;
}

.chart-err {
  font-size: 10px;
  color: #fca5a5;
  margin-bottom: 2px;
}

.chart-svg {
  width: 100%;
  height: 98px;
  display: block;
  cursor: crosshair;
}

.overlay-svg {
  height: 142px;
  background: #272727;
  border: 1px solid #3b3b3b;
  border-radius: 4px;
}

.grid-line {
  stroke: #3a3a3a;
  stroke-width: 0.7;
}

.zero-line {
  stroke: #64748b;
  stroke-width: 0.9;
  stroke-dasharray: 2 2;
}

.cursor-line {
  stroke: #fbbf24;
  stroke-width: 1.2;
  stroke-dasharray: 3 2;
}

.axis-text {
  fill: #9ca3af;
  font-size: 9px;
  font-family: monospace;
}

.xy-wrap {
  display: flex;
  align-items: center;
  gap: 14px;
  background: #272727;
  border: 1px solid #3b3b3b;
  border-radius: 4px;
  padding: 6px 10px;
}

.xy-info {
  font-size: 11px;
  color: #cbd5e1;
  code {
    color: #fbbf24;
  }
}

.xy-svg {
  height: 126px;
  width: auto;
  max-width: 100%;
  display: block;
}

@media (max-width: 820px) {
  .formula-plotter {
    padding: 8px;
    max-height: none;
    overflow-y: visible;
  }
  .charts-grid {
    grid-template-columns: 1fr;
  }
  .formula-card-head {
    flex-wrap: wrap;
  }
  .pretty-eq-line {
    font-size: 13px;
    ::v-deep .math-user {
      white-space: normal;
      word-break: break-word;
    }
  }
  .xy-wrap {
    flex-direction: column;
    align-items: flex-start;
  }
  .readout-hint {
    margin-left: 0;
  }
}
</style>
