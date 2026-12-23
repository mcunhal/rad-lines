<template>
  <svg
    ref="renderedPolygons"
    class="svg-paper"
    :style="svgDisplayStyle"
    :width="`${width}cm`"
    :height="`${height}cm`"
    title="rad-lines"
    version="1.1"
    :viewBox="`0 0 ${width} ${height}`"
    xmlns="http://www.w3.org/2000/svg"
    xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
  >
    <defs v-if="showGrid">
      <pattern id="rl-grid-1cm" width="1" height="1" patternUnits="userSpaceOnUse">
        <path d="M 1 0 L 0 0 0 1" fill="none" stroke="rgba(59, 130, 246, 0.18)" :stroke-width="gridThinStroke" />
      </pattern>
      <pattern id="rl-grid-5cm" width="5" height="5" patternUnits="userSpaceOnUse">
        <rect width="5" height="5" fill="url(#rl-grid-1cm)" />
        <path d="M 5 0 L 0 0 0 5" fill="none" stroke="rgba(59, 130, 246, 0.38)" :stroke-width="gridMajorStroke" />
      </pattern>
    </defs>

    <!-- Paper background -->
    <rect
      x="0"
      y="0"
      :width="width"
      :height="height"
      :fill="paperColorEnabled && paperColor ? paperColor : '#ffffff'"
    />

    <!-- Optional visual-only cm ruler grid (excluded from SVG/animation export) -->
    <g v-if="showGrid" data-editor-only="true" pointer-events="none">
      <rect x="0" y="0" :width="width" :height="height" fill="url(#rl-grid-5cm)" />
      <!-- Center crosshair -->
      <line :x1="width / 2" y1="0" :x2="width / 2" :y2="height" stroke="rgba(239, 68, 68, 0.3)" :stroke-width="gridMajorStroke" stroke-dasharray="0.4 0.3" />
      <line x1="0" :y1="height / 2" :x2="width" :y2="height / 2" stroke="rgba(239, 68, 68, 0.3)" :stroke-width="gridMajorStroke" stroke-dasharray="0.4 0.3" />
    </g>

    <!-- Visual-only Parameter Grid axis labels (never exported in plotter SVGs) -->
    <g v-if="gridLabels" data-editor-only="true" pointer-events="none">
      <text
        v-for="(col, ci) in gridLabels.cols"
        :key="'gl-c-' + ci"
        :x="col.x"
        :y="col.y"
        text-anchor="middle"
        fill="#475569"
        :font-size="labelFontSizeCm"
        font-family="monospace"
      >{{ col.text }}</text>
      <text
        v-for="(row, ri) in gridLabels.rows"
        :key="'gl-r-' + ri"
        :x="row.x"
        :y="row.y"
        text-anchor="middle"
        fill="#475569"
        :font-size="labelFontSizeCm"
        font-family="monospace"
        :transform="`rotate(-90 ${row.x} ${row.y})`"
      >{{ row.text }}</text>
    </g>

    <!-- When Fill is enabled, draw outer-to-inner so smaller filled shapes remain visible -->
    <g
      v-if="fillEnabled"
      :transform="useRadial ? `translate(${width / 2}, ${height / 2})` : null"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path
        v-for="item in filledOrderedItems"
        :key="`fill-${item.i}`"
        :d="item.pathD"
        :fill="item.fill"
        :stroke="item.penColor"
        :stroke-width="getRenderedStrokeCm(item)"
      />
    </g>

    <!-- Standard plotter mode: grouped by pen into Inkscape/AxiDraw layers -->
    <template v-else>
      <g
        v-for="layer in penLayers"
        :key="layer.id"
        :id="layer.id"
        inkscape:groupmode="layer"
        :inkscape:label="layer.label"
        :transform="useRadial ? `translate(${width / 2}, ${height / 2})` : null"
        fill="none"
        :stroke="layer.color"
        :stroke-width="layer.widthCm"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path
          v-for="item in layer.items"
          :key="`p-${item.i}`"
          :data-iteration="item.i"
          :d="item.pathD"
          fill="none"
          :stroke="item.penColor"
          :stroke-width="getRenderedStrokeCm(item)"
          :opacity="getItemOpacity(item)"
        />
      </g>
    </template>
  </svg>
</template>

<script>
import { CM_TO_PX } from '../lib/paperSizes';
import { getPlotterLayerLabel, getPenStrokeWidthCm, sanitizeLayerSlug } from '../lib/pens';
import { filterItemsForStep } from '../lib/exportUtils';

export default {
  name: 'Polygons',
  props: {
    width: { type: Number, default: 21 },
    height: { type: Number, default: 29.7 },
    paperColor: { type: String, default: null },
    paperColorEnabled: { type: Boolean, default: false },
    showGrid: { type: Boolean, default: false },
    gridLabels: { type: Object, default: null },
    pens: { type: Array, default: () => [] },
    items: { type: Array, default: () => [] },
    useRadial: { type: Boolean, default: false },
    fillEnabled: { type: Boolean, default: false },
    visibleCount: { type: Number, default: 25 },
    stepMode: { type: String, default: 'cumulative' },
    highlightLatest: { type: Boolean, default: true },
    zoomMode: { type: String, default: 'fit' }, // 'fit' | 'manual'
    zoomScale: { type: Number, default: 1 },
    viewportWidth: { type: Number, default: 800 },
    viewportHeight: { type: Number, default: 600 },
  },
  computed: {
    activeItems() {
      return filterItemsForStep(this.items, this.visibleCount, this.stepMode).filter(
        (it) => it.penVisible !== false && it.pathD
      );
    },
    latestActiveI() {
      if (!this.activeItems.length) return -1;
      return this.activeItems[this.activeItems.length - 1].i;
    },
    isStepping() {
      return this.visibleCount < this.items.length || this.stepMode === 'single';
    },
    filledOrderedItems() {
      return [...this.activeItems].reverse();
    },
    penLayers() {
      return this.pens
        .map((pen, idx) => {
          if (pen.visible === false) return null;
          const layerItems = this.activeItems.filter((it) => it.penIndex === idx);
          if (layerItems.length === 0) return null;
          return {
            id: `layer-pen-${idx + 1}-${sanitizeLayerSlug(pen.name)}`,
            label: getPlotterLayerLabel(pen, idx),
            color: pen.color,
            widthCm: getPenStrokeWidthCm(pen),
            items: layerItems,
          };
        })
        .filter(Boolean);
    },
    displayPixels() {
      const physicalW = this.width * CM_TO_PX;
      const physicalH = this.height * CM_TO_PX;
      if (this.zoomMode === 'fit') {
        const pad = this.viewportWidth <= 480 ? 20 : 36;
        const availW = Math.max(120, this.viewportWidth - pad);
        const availH = Math.max(140, this.viewportHeight - pad);
        const scale = Math.min(availW / Math.max(1, physicalW), availH / Math.max(1, physicalH));
        return {
          w: Math.max(80, Math.round(physicalW * scale)),
          h: Math.max(80, Math.round(physicalH * scale)),
        };
      }
      return {
        w: Math.max(40, Math.round(physicalW * this.zoomScale)),
        h: Math.max(40, Math.round(physicalH * this.zoomScale)),
      };
    },
    svgDisplayStyle() {
      return {
        width: `${this.displayPixels.w}px`,
        height: `${this.displayPixels.h}px`,
      };
    },
    gridThinStroke() {
      return Math.max(0.015, Math.max(this.width, this.height) / 1400);
    },
    gridMajorStroke() {
      return Math.max(0.03, Math.max(this.width, this.height) / 800);
    },
    labelFontSizeCm() {
      return Math.max(0.3, Math.min(0.75, Math.min(this.width, this.height) * 0.021));
    },
  },
  methods: {
    getRenderedStrokeCm(item) {
      if (this.highlightLatest && this.isStepping && item.i === this.latestActiveI) {
        return item.penWidthCm * 1.7;
      }
      return item.penWidthCm;
    },
    getItemOpacity(item) {
      if (this.highlightLatest && this.isStepping && this.stepMode === 'cumulative') {
        return item.i === this.latestActiveI ? 1 : 0.72;
      }
      return 1;
    },
  },
};
</script>

<style lang="scss">
.svg-paper {
  display: block;
  background-color: #ffffff;
}
</style>
