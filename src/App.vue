<template>
  <div class="main-wrapper">
    <div class="page">
      <!-- Sidebar -->
      <div class="sidebar">
        <div class="controls-wrapper">
          <div class="controls">
            <!-- Algorithm Selector & Occlusion -->
            <control-group title="Algorithm & Occlusion" :default-open="true">
              <algorithm-controls
                :algorithm="appState.algorithm"
                :algo-configs="appState.algoConfigs"
                :errors="generated.errors"
                :occlusion-enabled="appState.occlusion.enabled"
                :occlusion-order="appState.occlusion.order"
                @update:algorithm="onAlgorithmChange"
                @update:occlusionEnabled="appState.occlusion.enabled = $event"
                @update:occlusionOrder="appState.occlusion.order = $event"
              />
            </control-group>

            <!-- Shape & Formulas (contextual per algorithm) -->
            <control-group v-if="showShapeSection" :title="shapeSectionTitle" :default-open="true">
              <template v-if="appState.algorithm === 'rad-lines'">
                <toggle label="Randomize Vertices" v-model="appState.randomize.value"></toggle>
                <text-input
                  :tooltip="helpStrings.customShape"
                  label="Custom SVG Path"
                  placeholder="M-1,-1 L1,-1 L1,1 L-1,1 Z"
                  :error="generated.errors.customPath || ''"
                  v-model="appState.customPath">
                </text-input>
              </template>
              <slider v-if="currentAlgoMeta.usesQuantity" :left-icon="appState.quantity.leftIcon" :right-icon="appState.quantity.rightIcon" :min="1" :max="500" :label="quantityLabel" v-model.number="appState.quantity.value"></slider>
              <template v-if="appState.algorithm === 'rad-lines'">
                <slider :left-icon="appState.sides.leftIcon" :right-icon="appState.sides.rightIcon" :min="3" :max="appState.randomize.value ? 200 : 24" label="Number of Sides" v-model.number="appState.sides.value"></slider>
              </template>
              <template v-if="currentAlgoMeta.usesRadFormulas || appState.algorithm === 'differential-growth'">
                <slider :left-icon="appState.radius.leftIcon" :right-icon="appState.radius.rightIcon" :step="0.1" :min="0" :max="maxRadiusSliderCm" :hard-max="250" unit="cm" :label="appState.algorithm === 'differential-growth' ? 'Initial Radius' : 'Min Radius'" v-model.number="appState.radius.min"></slider>
              </template>
              <transition name="slide">
                <slider v-if="appState.algorithm === 'rad-lines' && appState.randomize.value" :left-icon="appState.radius.leftIcon" :right-icon="appState.radius.rightIcon" :step="0.1" :min="0" :max="maxRadiusSliderCm" :hard-max="250" unit="cm" label="Max Radius" v-model.number="appState.radius.max"></slider>
              </transition>
              <template v-if="currentAlgoMeta.usesRadFormulas">
                <slider :left-icon="appState.angle.leftIcon" :right-icon="appState.angle.rightIcon" :step="1" :min="0" :max="360" label="Starting Angle" v-model.number="appState.angle.min"></slider>
                <slider v-if="appState.algorithm === 'rad-lines'" :left-icon="appState.angle.leftIcon" :right-icon="appState.angle.rightIcon" :step="1" :min="0" :max="360" label="Arc Extent" v-model.number="appState.angle.max"></slider>
                <text-input
                  :tooltip="helpStrings.operatorsHelp"
                  label="Scale Formula (cm)"
                  :show-reset="true"
                  :error="generated.errors.scale || ''"
                  @reset="resetScaleFormula"
                  v-model="appState.scaleFormula">
                </text-input>
                <text-input
                  :tooltip="helpStrings.operatorsHelp"
                  label="Rotation Formula (°)"
                  :show-reset="true"
                  :error="generated.errors.rotation || ''"
                  @reset="resetRotationFormula"
                  v-model="appState.rotationFormula">
                </text-input>
                <transition name="slide">
                  <div v-if="appState.algorithm !== 'rad-lines' || !appState.randomize.value">
                    <text-input
                      :tooltip="helpStrings.operatorsHelp"
                      label="X Position Formula (cm)"
                      :show-reset="true"
                      :error="generated.errors.x || ''"
                      @reset="resetXPositionFormula"
                      v-model="appState.xPositionFormula">
                    </text-input>
                    <text-input
                      :tooltip="helpStrings.operatorsHelp"
                      label="Y Position Formula (cm)"
                      :show-reset="true"
                      :error="generated.errors.y || ''"
                      @reset="resetYPositionFormula"
                      v-model="appState.yPositionFormula">
                    </text-input>
                  </div>
                </transition>
              </template>
            </control-group>

            <!-- 1D / 2D Discrete Parameter Search Grid -->
            <control-group title="Parameter Grid (1D / 2D)">
              <parameter-grid-controls
                :algorithm="appState.algorithm"
                :grid="appState.parameterGrid"
              />
            </control-group>

            <!-- Multi-Pen & Plotter Layers -->
            <control-group title="Pens & Layers" :default-open="true">
              <pen-manager
                :pens="appState.pens"
                :pen-mode="appState.penMode"
                :pen-step="appState.penStep"
                :pen-formula="appState.penFormula"
                :pen-formula-error="generated.errors.pen || ''"
                :pen-counts="generated.penCounts"
                :quantity="totalSteps"
                @update:pens="appState.pens = $event"
                @update:penMode="appState.penMode = $event"
                @update:penStep="appState.penStep = $event"
                @update:penFormula="appState.penFormula = $event"
                @reset-pen-formula="resetPenFormula"
                @download-layer="downloadSingleLayer"
              />
            </control-group>

            <!-- Line & Fill -->
            <control-group title="Curve & Fill">
              <slider :disabled="!appState.roundness.enabled" :left-icon="appState.roundness.leftIcon" :right-icon="appState.roundness.rightIcon" :step="0.1" :min="-2" :max="2" label="Roundness" v-model.number="appState.roundness.value"></slider>
              <curve-reference
                :selected-curve="appState.curve.selected"
                :roundness="appState.roundness.value"
                :fill-enabled="appState.fill.enabled"
                @select="appState.curve.selected = $event"
              />
              <toggle label="Fill" v-model="appState.fill.enabled"></toggle>
              <transition name="slide">
                <div v-if="appState.fill.enabled">
                  <color-picker :disable-alpha="false" @colorChange="setFillStartColor" label="Fill Start" v-model="fillStartColor"></color-picker>
                  <color-picker :disable-alpha="false" @colorChange="setFillEndColor" label="Fill End" v-model="fillEndColor"></color-picker>
                </div>
              </transition>
            </control-group>

            <!-- Paper (ISO Templates & Real cm Units) -->
            <control-group title="Paper (cm & ISO)" :default-open="true">
              <div class="sidebar-control paper-preset-control">
                <div class="control-header mb-1">
                  <span class="control-label">ISO / Paper Template</span>
                </div>
                <select
                  class="custom-select custom-select-sm custom-select-input"
                  :value="appState.paper.preset"
                  @change="onPresetChange($event.target.value)"
                >
                  <option v-for="p in paperPresets" :key="p.id" :value="p.id">
                    {{ p.label }}
                  </option>
                </select>
                <div class="orient-toggle mt-2">
                  <button
                    type="button"
                    class="orient-btn"
                    :class="{ active: appState.paper.orientation === 'portrait' }"
                    @click="setOrientation('portrait')"
                  >Portrait</button>
                  <button
                    type="button"
                    class="orient-btn"
                    :class="{ active: appState.paper.orientation === 'landscape' }"
                    @click="setOrientation('landscape')"
                  >Landscape</button>
                </div>
              </div>

              <slider
                :min="1"
                :max="maxCanvasCm"
                :hard-max="hardMaxCanvasCm"
                :step="0.1"
                unit="cm"
                label="Width"
                :value="appState.paper.width"
                @input="onPaperWidthInput"
              ></slider>
              <slider
                :min="1"
                :max="maxCanvasCm"
                :hard-max="hardMaxCanvasCm"
                :step="0.1"
                unit="cm"
                label="Height"
                :value="appState.paper.height"
                @input="onPaperHeightInput"
              ></slider>

              <color-picker :show-toggle="true" :toggle-value="bgColorEnabled" :disable-alpha="false" @toggle="toggleBackgroundColor" @colorChange="setBackgroundColor" label="Paper Color" v-model="bgColor"></color-picker>
              <slider :min="1" :max="10000" label="Randomization Seed" v-model.number="appState.seed.value"></slider>
            </control-group>
          </div>
        </div>

        <div class="bottom-sheet">
          <div class="reveal"></div>
          <div class="download-wrapper">
            <button class="btn btn-primary btn-block btn-sm" @click.prevent="downloadLayered">
              Download Layered SVG
              <span v-if="activeLayerCount > 1" class="badge badge-light ml-1">{{ activeLayerCount }} layers</span>
            </button>
            <button
              v-if="activeLayerCount > 1"
              class="btn btn-outline-light btn-block btn-sm mt-1"
              @click.prevent="downloadSeparateLayers"
            >
              Download Each Pen Separately ({{ activeLayerCount }} SVGs)
            </button>
          </div>
        </div>
      </div>

      <!-- Main Workspace Column -->
      <div class="workspace">
        <!-- Step-by-Step Playback, Zoom & Animation Export Toolbar -->
        <playback-bar
          :quantity="totalSteps"
          :current-step="currentStep"
          :is-playing="isPlaying"
          :fps="appState.playback.fps"
          :loop="appState.playback.loop"
          :step-mode="appState.playback.stepMode"
          :highlight-latest="appState.playback.highlightLatest"
          :paper-label="paperSummaryLabel"
          :zoom-mode="zoomMode"
          :zoom-scale="zoomScale"
          :show-grid="appState.paper.showGrid"
          :show-formula-plots="appState.playback.showFormulaPlots"
          :exporting="isExportingAnimation"
          :export-status="exportStatus"
          @update:currentStep="onScrubStep"
          @update:fps="appState.playback.fps = $event"
          @update:loop="appState.playback.loop = $event"
          @update:stepMode="appState.playback.stepMode = $event"
          @update:highlightLatest="appState.playback.highlightLatest = $event"
          @update:showGrid="appState.paper.showGrid = $event"
          @update:showFormulaPlots="appState.playback.showFormulaPlots = $event"
          @step-first="stepFirst"
          @step-prev="stepPrev"
          @step-next="stepNext"
          @step-last="stepLast"
          @toggle-play="togglePlay"
          @set-zoom-mode="zoomMode = $event"
          @set-zoom-100="setZoom100"
          @zoom-in="zoomIn"
          @zoom-out="zoomOut"
          @export-gif="handleExportGif"
          @export-webm="handleExportWebm"
          @export-anim-svg="handleExportAnimSvg"
        />

        <!-- Memory / Compute Safeguard Banner -->
        <div v-if="generated.safeguard && generated.safeguard.tripped" class="safeguard-banner">
          ⚠ {{ generated.safeguard.reason }}
          <span class="sg-meta">({{ generated.items.length }} paths · {{ generated.safeguard.vertices.toLocaleString() }} verts · {{ generated.safeguard.elapsedMs }} ms)</span>
        </div>

        <!-- Canvas Viewport -->
        <div class="paper" ref="paperViewport">
          <div class="sketch">
            <Polygons
              :width="appState.paper.width"
              :height="appState.paper.height"
              :paper-color-enabled="bgColorEnabled"
              :paper-color="appState.paper.color"
              :show-grid="appState.paper.showGrid"
              :grid-labels="generated.gridLabels || null"
              :pens="appState.pens"
              :items="generated.items"
              :use-radial="generated.useRadial"
              :fill-enabled="appState.fill.enabled"
              :visible-count="currentStep"
              :step-mode="appState.playback.stepMode"
              :highlight-latest="appState.playback.highlightLatest"
              :zoom-mode="zoomMode"
              :zoom-scale="zoomScale"
              :viewport-width="viewportWidth"
              :viewport-height="viewportHeight"
            />
          </div>
        </div>

        <!-- Collapsible Formula Plotter Panel -->
        <formula-plotter
          v-if="appState.playback.showFormulaPlots"
          :items="generated.items"
          :errors="generated.errors"
          :series-defs="generated.seriesDefs"
          :formula-summary="generated.formulaSummary"
          :visible-count="currentStep"
          :paper-width="appState.paper.width"
          :paper-height="appState.paper.height"
          @select-step="onScrubStep"
        />

        <div class="footer-bar">
          <span>
            Fork of <a target="_blank" href="https://github.com/msurguy/rad-lines">Rad Lines</a> by <a target="_blank" href="http://twitter.com/msurguy">@msurguy</a>
            · Physical cm units &amp; mm nib widths · Multi-pen Inkscape/AxiDraw SVG layers
          </span>
          <div class="footer-right">
            <button
              v-if="deferredInstallPrompt"
              type="button"
              class="pwa-install-btn"
              @click="installPwa"
            >Install App</button>
            <span class="shortcuts-hint">Keys: Space Play/Pause · ←/→ Step</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import Polygons from './components/Polygons.vue';
import Slider from './components/Slider.vue';
import TextInput from './components/TextInput.vue';
import Toggle from './components/Toggle.vue';
import SelectField from './components/SelectField.vue';
import ControlGroup from './components/ControlGroup.vue';
import ColorPicker from './components/ColorPicker/ColorPicker.vue';
import PenManager from './components/PenManager.vue';
import FormulaPlotter from './components/FormulaPlotter.vue';
import PlaybackBar from './components/PlaybackBar.vue';
import AlgorithmControls from './components/AlgorithmControls.vue';
import ParameterGridControls from './components/ParameterGridControls.vue';
import CurveReference from './components/CurveReference.vue';
import helpStrings from './helpStrings.js';

import {
  appState,
  qs,
  defaultRotationFormula,
  defaultScaleFormula,
  defaultXPositionFormula,
  defaultYPositionFormula,
  defaultPenFormula,
} from './appState';
import {
  PAPER_PRESETS,
  MAX_CANVAS_CM,
  HARD_MAX_CANVAS_CM,
  getPresetDimensions,
  detectPreset,
  formatCm,
} from './lib/paperSizes';
import { ALGORITHMS, generateArtwork } from './lib/algorithms';
import {
  downloadLayeredSvg,
  downloadSinglePenSvg,
  downloadAnimatedSvg,
  exportAnimatedGif,
  exportWebmVideo,
} from './lib/exportUtils';
import * as query from 'query-state/lib/query';

const projectURL = 'https://github.com/mcunhal/rad-lines';
const ROUNDNESS_CURVES = [
  'curveCardinalClosed',
  'curveBundle',
  'curveCardinal',
  'curveCardinalOpen',
  'curveCatmullRom',
  'curveCatmullRomClosed',
  'curveCatmullRomOpen',
];

export default {
  name: 'App',
  components: {
    Polygons,
    Slider,
    TextInput,
    SelectField,
    Toggle,
    ControlGroup,
    ColorPicker,
    PenManager,
    FormulaPlotter,
    PlaybackBar,
    AlgorithmControls,
    ParameterGridControls,
    CurveReference,
  },
  data() {
    return {
      helpStrings,
      appState,
      paperPresets: PAPER_PRESETS,
      maxCanvasCm: MAX_CANVAS_CM,
      hardMaxCanvasCm: HARD_MAX_CANVAS_CM,
      sharingURL: encodeURIComponent(projectURL),
      bgColor: {
        hex: appState.paper.color || '#ffffff',
      },
      fillStartColor: {
        hex: appState.fill.startColor,
      },
      fillEndColor: {
        hex: appState.fill.endColor,
      },
      bgColorEnabled: appState.paper.color !== null,

      // Step-by-step playback state
      currentStep: appState.quantity.value,
      isPlaying: false,
      playTimer: null,

      // Viewport & Zoom state
      zoomMode: 'fit', // 'fit' | 'manual'
      zoomScale: 1,
      viewportWidth: typeof window !== 'undefined' ? Math.min(800, window.innerWidth) : 800,
      viewportHeight: typeof window !== 'undefined' ? Math.min(600, Math.round(window.innerHeight * 0.5)) : 600,
      resizeObserver: null,

      // Animation export state
      isExportingAnimation: false,
      exportStatus: '',

      // PWA install prompt
      deferredInstallPrompt: null,
    };
  },
  computed: {
    currentAlgoMeta() {
      return ALGORITHMS.find((a) => a.id === this.appState.algorithm) || ALGORITHMS[0];
    },
    showShapeSection() {
      return (
        this.currentAlgoMeta.usesRadFormulas ||
        this.currentAlgoMeta.usesQuantity ||
        this.appState.algorithm === 'differential-growth'
      );
    },
    shapeSectionTitle() {
      return this.currentAlgoMeta.usesRadFormulas ? 'Shape & Formulas' : 'Steps & Scale';
    },
    quantityLabel() {
      const alg = this.appState.algorithm;
      if (alg === 'differential-growth') return 'Growth Rings';
      if (alg === 'flow-field') return 'Streamlines';
      if (alg === 'lsystem' || alg === 'harmonograph' || alg === 'attractor' || alg === 'voronoi-tsp') {
        return 'Path Chunks';
      }
      return 'Quantity';
    },
    generated() {
      return generateArtwork({
        algorithm: this.appState.algorithm,
        algoConfigs: this.appState.algoConfigs,
        parameterGrid: this.appState.parameterGrid,
        occlusionEnabled: this.appState.occlusion.enabled,
        occlusionOrder: this.appState.occlusion.order,
        width: this.appState.paper.width,
        height: this.appState.paper.height,
        quantity: this.appState.quantity.value,
        sides: this.appState.sides.value,
        minRadius: this.appState.radius.min,
        maxRadius: this.appState.radius.max,
        minAngle: this.appState.angle.min,
        maxAngle: this.appState.angle.max,
        roundness: this.appState.roundness.value,
        curve: this.appState.curve.selected,
        randomize: this.appState.randomize.value,
        seed: this.appState.seed.value,
        customPath: this.appState.customPath,
        scaleFormula: this.appState.scaleFormula,
        rotationFormula: this.appState.rotationFormula,
        xPositionFormula: this.appState.xPositionFormula,
        yPositionFormula: this.appState.yPositionFormula,
        fillEnabled: this.appState.fill.enabled,
        fillStartColor: this.appState.fill.startColor,
        fillEndColor: this.appState.fill.endColor,
        pens: this.appState.pens,
        penMode: this.appState.penMode,
        penStep: this.appState.penStep,
        penFormula: this.appState.penFormula,
      });
    },
    totalSteps() {
      return Math.max(1, this.generated.items.length);
    },
    maxRadiusSliderCm() {
      return Math.max(20, Math.ceil(Math.max(this.appState.paper.width, this.appState.paper.height) / 2));
    },
    activeLayerCount() {
      return this.appState.pens.filter(
        (pen, idx) => pen.visible !== false && (this.generated.penCounts[idx] || 0) > 0
      ).length;
    },
    paperSummaryLabel() {
      const preset = this.appState.paper.preset === 'CUSTOM' ? 'Custom' : this.appState.paper.preset;
      const orient = this.appState.paper.width === this.appState.paper.height
        ? ''
        : ` ${this.appState.paper.orientation === 'landscape' ? 'Landscape' : 'Portrait'}`;
      return `${preset}${orient} · ${formatCm(this.appState.paper.width)} × ${formatCm(this.appState.paper.height)} cm`;
    },
  },
  methods: {
    toggleBackgroundColor(value) {
      this.bgColorEnabled = value;
    },
    setBackgroundColor(value) {
      this.appState.paper.color = value;
    },
    setFillStartColor(value) {
      this.appState.fill.startColor = value;
    },
    setFillEndColor(value) {
      this.appState.fill.endColor = value;
    },
    resetScaleFormula() {
      this.appState.scaleFormula = defaultScaleFormula;
    },
    resetRotationFormula() {
      this.appState.rotationFormula = defaultRotationFormula;
    },
    resetXPositionFormula() {
      this.appState.xPositionFormula = defaultXPositionFormula;
    },
    resetYPositionFormula() {
      this.appState.yPositionFormula = defaultYPositionFormula;
    },
    resetPenFormula() {
      this.appState.penFormula = defaultPenFormula;
    },

    // Paper template & dimensions
    onPresetChange(presetId) {
      this.appState.paper.preset = presetId;
      const dims = getPresetDimensions(presetId, this.appState.paper.orientation);
      if (dims) {
        this.appState.paper.width = dims.width;
        this.appState.paper.height = dims.height;
      }
    },
    setOrientation(orientation) {
      if (this.appState.paper.orientation === orientation) return;
      this.appState.paper.orientation = orientation;
      const dims = getPresetDimensions(this.appState.paper.preset, orientation);
      if (dims) {
        this.appState.paper.width = dims.width;
        this.appState.paper.height = dims.height;
      } else {
        // Custom size: swap width and height
        const oldW = this.appState.paper.width;
        this.appState.paper.width = this.appState.paper.height;
        this.appState.paper.height = oldW;
      }
    },
    onPaperWidthInput(val) {
      this.appState.paper.width = Number(val);
      const detected = detectPreset(this.appState.paper.width, this.appState.paper.height);
      this.appState.paper.preset = detected.presetId;
      this.appState.paper.orientation = detected.orientation;
    },
    onPaperHeightInput(val) {
      this.appState.paper.height = Number(val);
      const detected = detectPreset(this.appState.paper.width, this.appState.paper.height);
      this.appState.paper.preset = detected.presetId;
      this.appState.paper.orientation = detected.orientation;
    },

    // Zoom controls
    setZoom100() {
      this.zoomMode = 'manual';
      this.zoomScale = 1;
    },
    zoomIn() {
      if (this.zoomMode === 'fit') {
        this.zoomMode = 'manual';
        this.zoomScale = 1.25;
      } else {
        this.zoomScale = Math.min(8, Math.round(this.zoomScale * 1.25 * 100) / 100);
      }
    },
    zoomOut() {
      if (this.zoomMode === 'fit') {
        this.zoomMode = 'manual';
        this.zoomScale = 0.75;
      } else {
        this.zoomScale = Math.max(0.1, Math.round((this.zoomScale / 1.25) * 100) / 100);
      }
    },

    onAlgorithmChange(algoId) {
      this.pausePlayback();
      this.appState.algorithm = algoId;
      this.$nextTick(() => {
        this.currentStep = this.totalSteps;
      });
    },
    // Step-by-step playback controls
    onScrubStep(step) {
      this.pausePlayback();
      this.currentStep = Math.max(0, Math.min(this.totalSteps, Math.floor(step)));
    },
    stepFirst() {
      this.pausePlayback();
      this.currentStep = 1;
    },
    stepPrev() {
      this.pausePlayback();
      this.currentStep = Math.max(0, this.currentStep - 1);
    },
    stepNext() {
      this.pausePlayback();
      this.currentStep = Math.min(this.totalSteps, this.currentStep + 1);
    },
    stepLast() {
      this.pausePlayback();
      this.currentStep = this.totalSteps;
    },
    togglePlay() {
      if (this.isPlaying) {
        this.pausePlayback();
      } else {
        this.startPlayback();
      }
    },
    startPlayback() {
      this.pausePlayback();
      if (this.currentStep >= this.totalSteps) {
        this.currentStep = 1;
      }
      this.isPlaying = true;
      const intervalMs = Math.max(16, Math.round(1000 / Math.max(1, this.appState.playback.fps)));
      this.playTimer = setInterval(() => {
        if (this.currentStep < this.totalSteps) {
          this.currentStep += 1;
        } else if (this.appState.playback.loop) {
          this.currentStep = 1;
        } else {
          this.pausePlayback();
        }
      }, intervalMs);
    },
    pausePlayback() {
      this.isPlaying = false;
      if (this.playTimer) {
        clearInterval(this.playTimer);
        this.playTimer = null;
      }
    },

    // SVG & Animation Exports
    buildSvgExportPayload() {
      const metadata = [
        `alg:${this.appState.algorithm}`,
        `occ:${this.appState.occlusion.enabled ? this.appState.occlusion.order : 'off'}`,
        `preset:${this.appState.paper.preset}`,
        `size:${this.appState.paper.width}x${this.appState.paper.height}cm`,
        `seed:${this.appState.seed.value}`,
        `sf:${this.appState.scaleFormula}`,
        `rf:${this.appState.rotationFormula}`,
        `xf:${this.appState.xPositionFormula}`,
        `yf:${this.appState.yPositionFormula}`,
        `qt:${this.totalSteps}`,
        `sd:${this.appState.sides.value}`,
        `cv:${this.appState.curve.selected}`,
        `pens:${this.appState.pens.map((p) => `${p.name}:${p.color}:${p.widthMm}mm`).join('|')}`,
      ].join(';');

      return {
        width: this.appState.paper.width,
        height: this.appState.paper.height,
        paperColorEnabled: this.bgColorEnabled,
        paperColor: this.appState.paper.color,
        pens: this.appState.pens,
        items: this.generated.items,
        useRadial: this.generated.useRadial,
        metadata,
        visibleCount: this.currentStep,
        stepMode: this.appState.playback.stepMode,
      };
    },
    downloadLayered() {
      const slug = `${this.appState.algorithm}-${this.appState.paper.preset}-${formatCm(this.appState.paper.width)}x${formatCm(this.appState.paper.height)}cm`;
      downloadLayeredSvg(this.buildSvgExportPayload(), `rad-lines-${slug}-${Date.now()}.svg`);
    },
    downloadSingleLayer(penIndex) {
      downloadSinglePenSvg(this.buildSvgExportPayload(), penIndex);
    },
    downloadSeparateLayers() {
      const payload = this.buildSvgExportPayload();
      this.appState.pens.forEach((pen, idx) => {
        if (pen.visible === false || !this.generated.penCounts[idx]) return;
        setTimeout(() => {
          downloadSinglePenSvg(payload, idx);
        }, idx * 180);
      });
    },
    async handleExportGif() {
      if (this.isExportingAnimation) return;
      this.pausePlayback();
      this.isExportingAnimation = true;
      this.exportStatus = 'Rendering Animated GIF...';
      try {
        await exportAnimatedGif(
          {
            widthCm: this.appState.paper.width,
            heightCm: this.appState.paper.height,
            paperColorEnabled: this.bgColorEnabled,
            paperColor: this.appState.paper.color,
            items: this.generated.items,
            useRadial: this.generated.useRadial,
            fillEnabled: this.appState.fill.enabled,
            fps: this.appState.playback.fps,
            stepMode: this.appState.playback.stepMode,
            highlightLatest: this.appState.playback.highlightLatest,
            maxEdgePx: 720,
          },
          (step, total) => {
            this.exportStatus = `Encoding GIF frame ${step} / ${total}...`;
          }
        );
        this.exportStatus = 'Animated GIF downloaded!';
        setTimeout(() => {
          this.exportStatus = '';
        }, 2500);
      } catch (err) {
        this.exportStatus = `GIF export error: ${err.message || err}`;
      } finally {
        this.isExportingAnimation = false;
      }
    },
    async handleExportWebm() {
      if (this.isExportingAnimation) return;
      this.pausePlayback();
      this.isExportingAnimation = true;
      this.exportStatus = 'Recording WebM video...';
      try {
        await exportWebmVideo(
          {
            widthCm: this.appState.paper.width,
            heightCm: this.appState.paper.height,
            paperColorEnabled: this.bgColorEnabled,
            paperColor: this.appState.paper.color,
            items: this.generated.items,
            useRadial: this.generated.useRadial,
            fillEnabled: this.appState.fill.enabled,
            fps: this.appState.playback.fps,
            stepMode: this.appState.playback.stepMode,
            highlightLatest: this.appState.playback.highlightLatest,
            maxEdgePx: 1080,
          },
          (step, total) => {
            this.exportStatus = `Recording WebM frame ${step} / ${total}...`;
          }
        );
        this.exportStatus = 'WebM video downloaded!';
        setTimeout(() => {
          this.exportStatus = '';
        }, 2500);
      } catch (err) {
        this.exportStatus = `WebM export error: ${err.message || err}`;
      } finally {
        this.isExportingAnimation = false;
      }
    },
    handleExportAnimSvg() {
      downloadAnimatedSvg({
        width: this.appState.paper.width,
        height: this.appState.paper.height,
        paperColorEnabled: this.bgColorEnabled,
        paperColor: this.appState.paper.color,
        pens: this.appState.pens,
        items: this.generated.items,
        useRadial: this.generated.useRadial,
        fps: this.appState.playback.fps,
        stepMode: this.appState.playback.stepMode,
      });
      this.exportStatus = 'Animated SVG downloaded!';
      setTimeout(() => {
        this.exportStatus = '';
      }, 2000);
    },

    updateViewportSize() {
      const el = this.$refs.paperViewport;
      if (!el) return;
      const winW = typeof window !== 'undefined' ? window.innerWidth : 800;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 600;
      const isMobile = winW <= 820;
      const rawW = el.clientWidth || winW;
      const rawH = el.clientHeight || Math.round(winH * 0.5);
      this.viewportWidth = isMobile ? Math.min(rawW, winW) : rawW;
      this.viewportHeight = isMobile ? Math.min(rawH, Math.round(winH * 0.55)) : rawH;
    },
    onKeyDown(e) {
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        this.togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        this.stepNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        this.stepPrev();
      }
    },
    updateSharingURL(appendQuery) {
      const queryPresent = window.location.href.indexOf('?') >= 0;
      const queryPrefix = appendQuery || queryPresent ? '?' : '';
      const encodedURL = query.stringify(qs.get());
      this.sharingURL = encodeURIComponent(projectURL + queryPrefix + encodedURL);
    },
    onBeforeInstallPrompt(e) {
      e.preventDefault();
      this.deferredInstallPrompt = e;
    },
    onAppInstalled() {
      this.deferredInstallPrompt = null;
    },
    async installPwa() {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      try {
        await this.deferredInstallPrompt.userChoice;
      } finally {
        this.deferredInstallPrompt = null;
      }
    },
  },
  mounted() {
    this.currentStep = this.totalSteps;
    this.appState.roundness.enabled = ROUNDNESS_CURVES.indexOf(this.appState.curve.selected) >= 0;
    this.bgColorEnabled = this.appState.paper.color !== null;
    this.updateSharingURL(false);

    this.$nextTick(() => {
      this.updateViewportSize();
      if (typeof ResizeObserver !== 'undefined' && this.$refs.paperViewport) {
        this.resizeObserver = new ResizeObserver(() => this.updateViewportSize());
        this.resizeObserver.observe(this.$refs.paperViewport);
      }
    });
    window.addEventListener('resize', this.updateViewportSize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('beforeinstallprompt', this.onBeforeInstallPrompt);
    window.addEventListener('appinstalled', this.onAppInstalled);
  },
  beforeDestroy() {
    this.pausePlayback();
    window.removeEventListener('resize', this.updateViewportSize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('beforeinstallprompt', this.onBeforeInstallPrompt);
    window.removeEventListener('appinstalled', this.onAppInstalled);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
  },
  watch: {
    appState: {
      handler() {
        this.$nextTick(() => {
          this.updateSharingURL(true);
        });
      },
      deep: true,
    },
    'appState.playback.showFormulaPlots'() {
      this.$nextTick(() => this.updateViewportSize());
    },
    'appState.playback.fps'() {
      if (this.isPlaying) {
        this.startPlayback();
      }
    },
    bgColorEnabled(value) {
      if (value) {
        this.appState.paper.color = this.bgColor.hex || '#ffffff';
      } else {
        this.appState.paper.color = null;
        qs.unset('pcolor');
      }
    },
    totalSteps(newVal, oldVal) {
      if (this.currentStep >= oldVal) {
        this.currentStep = newVal;
      } else {
        this.currentStep = Math.min(this.currentStep, newVal);
      }
    },
    'appState.algorithm'(value) {
      qs.set({ alg: value });
    },
    'appState.parameterGrid.enabled'(value) {
      if (value) qs.set({ grid: 1 });
      else qs.unset('grid');
    },
    'appState.occlusion.enabled'(value) {
      if (value) qs.set({ occ: value });
      else qs.unset('occ');
    },
    'appState.occlusion.order'(value) {
      qs.set({ occOrder: value });
    },
    'appState.quantity.value'(newVal) {
      qs.set({ qt: newVal });
    },
    'appState.sides.value'(value) {
      qs.set({ sd: value });
    },
    'appState.scaleFormula'(value) {
      qs.set({ sf: value });
    },
    'appState.rotationFormula'(value) {
      qs.set({ rf: value });
    },
    'appState.xPositionFormula'(value) {
      qs.set({ xpos: value });
    },
    'appState.yPositionFormula'(value) {
      qs.set({ ypos: value });
    },
    'appState.angle.min'(value) {
      qs.set({ mina: value });
    },
    'appState.angle.max'(value) {
      qs.set({ maxa: value });
    },
    'appState.randomize.value'(value) {
      qs.set({ rd: value });
    },
    'appState.roundness.value'(value) {
      qs.set({ rn: value });
    },
    'appState.radius.min'(value) {
      qs.set({ minrd: value });
    },
    'appState.radius.max'(value) {
      qs.set({ maxrd: value });
    },
    'appState.curve.selected'(value) {
      qs.set({ cv: value });
      this.appState.roundness.enabled = ROUNDNESS_CURVES.indexOf(value) >= 0;
    },
    'appState.seed.value'(value) {
      qs.set({ seed: value });
    },
    'appState.paper.preset'(value) {
      qs.set({ preset: value });
    },
    'appState.paper.orientation'(value) {
      qs.set({ orient: value });
    },
    'appState.paper.width'(value) {
      qs.set({ pwidth: value });
    },
    'appState.paper.height'(value) {
      qs.set({ pheight: value });
    },
    'appState.paper.color'(value) {
      if (value) qs.set({ pcolor: value });
      else qs.unset('pcolor');
    },
    'appState.pens': {
      handler(pens) {
        if (pens.length === 1 && pens[0].name === 'Black') {
          qs.set({ scolor: pens[0].color, swidth: `${pens[0].widthMm}mm` });
          qs.unset('pens');
        } else {
          qs.set({ pens: JSON.stringify(pens) });
        }
      },
      deep: true,
    },
    'appState.penMode'(value) {
      qs.set({ pmode: value });
    },
    'appState.penStep'(value) {
      qs.set({ pstep: value });
    },
    'appState.penFormula'(value) {
      qs.set({ pformula: value });
    },
    'appState.fill.enabled'(value) {
      if (value) qs.set({ fe: value });
      else qs.unset('fe');
    },
    'appState.fill.startColor'(value) {
      qs.set({ fsc: value });
    },
    'appState.fill.endColor'(value) {
      qs.set({ fec: value });
    },
  },
};
</script>

<style scoped lang="scss">
.main-wrapper {
  min-height: 100vh;
  position: relative;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.page {
  flex: 1;
  min-height: 0;
  position: relative;
  display: flex;
}

.sidebar {
  z-index: 10;
  width: 315px;
  flex: 0 0 315px;
  position: relative;
  display: flex;
  flex-direction: column;
  background-color: #2d2d2d;
  border-right: 1px solid #1a1a1a;
}

.controls-wrapper {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  position: relative;
  z-index: 2;
}

.controls {
  background-color: #2d2d2d;
  width: 100%;
  padding-bottom: 12px;
  position: relative;
}

.bottom-sheet {
  flex-shrink: 0;
  width: 100%;
  text-align: center;
  z-index: 3;
}

.download-wrapper {
  background-color: #222222;
  padding: 8px 10px;
  border-top: 1px solid #3a3a3a;
}

.reveal {
  pointer-events: none;
  display: block;
  height: 4px;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.35) 100%);
}

.paper-preset-control {
  padding-top: 8px;
  padding-bottom: 8px;
}

.orient-toggle {
  display: flex;
  gap: 6px;
}

.orient-btn {
  flex: 1;
  background: #333;
  color: #ccc;
  border: 1px solid #4c4c4c;
  border-radius: 3px;
  font-size: 11px;
  padding: 3px 8px;
  cursor: pointer;
  &.active {
    background: #1c76e1;
    border-color: #2c88f5;
    color: #fff;
    font-weight: 600;
  }
}

.workspace {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background-color: #dedede;
}

.safeguard-banner {
  background: #451a03;
  border-bottom: 1px solid #b45309;
  color: #fde68a;
  font-size: 11px;
  padding: 4px 12px;
  flex-shrink: 0;
  .sg-meta {
    margin-left: 6px;
    color: #fcd34d;
    opacity: 0.85;
    font-family: monospace;
  }
}

.paper {
  flex: 1;
  min-height: 0;
  background-color: #d6d6d6;
  background-image: radial-gradient(#c0c0c0 1px, transparent 1px);
  background-size: 18px 18px;
  overflow: auto;
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sketch {
  display: inline-block;
  margin: auto;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.22), 0 0 0 1px rgba(0, 0, 0, 0.12);
  background: #ffffff;
}

.footer-bar {
  background: #1a1a1a;
  color: #9ca3af;
  font-size: 11px;
  padding: 4px 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid #333;
  flex-shrink: 0;
  a {
    color: #93c5fd;
  }
}

.footer-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pwa-install-btn {
  background: #1c76e1;
  color: #ffffff;
  border: none;
  border-radius: 3px;
  font-size: 10px;
  font-weight: 600;
  padding: 2px 8px;
  cursor: pointer;
  &:hover {
    background: #2563eb;
  }
}

.shortcuts-hint {
  font-family: monospace;
  font-size: 10px;
  color: #6b7280;
}

.sharing-wrapper {
  color: #2D2D2D;
  display: flex;
  align-items: center;
  gap: 6px;
}

@media (max-width: 820px) {
  .main-wrapper {
    width: 100%;
    max-width: 100vw;
    height: auto;
    min-height: 100vh;
    overflow-x: hidden;
    overflow-y: visible;
  }
  .nav-more {
    display: none;
  }
  .page {
    flex-direction: column-reverse;
    width: 100%;
    max-width: 100%;
  }
  .sidebar {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    flex: none;
    border-right: none;
    border-top: 1px solid #1a1a1a;
  }
  .controls-wrapper {
    overflow-y: visible;
    overflow-x: hidden;
    flex: none;
    max-width: 100%;
  }
  .controls {
    max-width: 100%;
    overflow-x: hidden;
  }
  .workspace {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    min-height: auto;
    flex: none;
  }
  .paper {
    width: 100%;
    max-width: 100%;
    min-height: 220px;
    max-height: 55vh;
    padding: 8px;
    flex: none;
  }
  .footer-bar {
    flex-wrap: wrap;
    gap: 6px;
  }
  .shortcuts-hint {
    display: none;
  }
}
</style>
