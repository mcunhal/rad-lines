<template>
  <div class="algo-controls">
    <!-- Algorithm Selector -->
    <div class="sidebar-control algo-section">
      <label class="algo-label">Generator Algorithm</label>
      <select
        class="custom-select custom-select-sm custom-select-input"
        :value="algorithm"
        @change="$emit('update:algorithm', $event.target.value)"
      >
        <option v-for="alg in algorithms" :key="alg.id" :value="alg.id">
          {{ alg.name }}
        </option>
      </select>
      <div class="algo-desc">{{ currentMeta.shortDesc }}</div>
    </div>

    <!-- Universal Hidden-Line Occlusion Post-Processor -->
    <toggle
      label="Hidden-Line Occlusion"
      :value="occlusionEnabled"
      @input="$emit('update:occlusionEnabled', $event)"
    />
    <transition name="slide">
      <div v-if="occlusionEnabled">
        <select-field
          label="Occlusion Stacking Order"
          :value="occlusionOrder"
          :options="occlusionOrderOptions"
          @input="$emit('update:occlusionOrder', $event)"
        />
      </div>
    </transition>

    <!-- 2. Superformula & Rose Curves -->
    <template v-if="algorithm === 'superformula'">
      <div class="sidebar-control algo-section">
        <div class="algo-sub-header">Superformula / Rose Presets</div>
        <div class="chip-row">
          <button
            v-for="(p, key) in superformulaPresets"
            :key="key"
            type="button"
            class="chip-btn"
            :class="{ active: cfg.preset === key }"
            @click="applySuperformulaPreset(key)"
          >{{ p.label }}</button>
        </div>
      </div>

      <select-field
        label="Curve Family"
        v-model="cfg.mode"
        :options="superformulaModeOptions"
      />

      <template v-if="cfg.mode === 'superformula'">
        <text-input label="m Formula (lobes)" v-model="cfg.mFormula" />
        <text-input label="n1 Formula" v-model="cfg.n1Formula" />
        <text-input label="n2 Formula" v-model="cfg.n2Formula" />
        <text-input label="n3 Formula" v-model="cfg.n3Formula" />
        <slider label="Parameter a" :min="0.1" :max="4" :step="0.05" v-model.number="cfg.a" />
        <slider label="Parameter b" :min="0.1" :max="4" :step="0.05" v-model.number="cfg.b" />
      </template>

      <template v-else>
        <slider label="Numerator (p)" :min="1" :max="25" :step="1" v-model.number="cfg.roseP" />
        <slider label="Denominator (q)" :min="1" :max="15" :step="1" v-model.number="cfg.roseQ" />
        <slider label="Petal Offset" :min="-1" :max="2" :step="0.05" v-model.number="cfg.roseOffset" />
      </template>

      <slider label="Samples / Curve" :min="6" :max="600" :step="2" v-model.number="cfg.samples" />
    </template>

    <!-- 3. Harmonograph & Spirograph -->
    <template v-if="algorithm === 'harmonograph'">
      <div class="sidebar-control algo-section">
        <div class="algo-sub-header">Harmonograph / Spirograph Presets</div>
        <div class="chip-row">
          <button
            v-for="(p, key) in harmonographPresets"
            :key="key"
            type="button"
            class="chip-btn"
            :class="{ active: cfg.preset === key }"
            @click="applyHarmonographPreset(key)"
          >{{ p.label }}</button>
        </div>
      </div>

      <select-field
        label="Mode"
        v-model="cfg.mode"
        :options="harmonographModeOptions"
      />

      <template v-if="cfg.mode === 'harmonograph'">
        <slider label="Freq X1 (f1)" :min="0.5" :max="8" :step="0.01" v-model.number="cfg.f1" />
        <slider label="Freq X2 (f2)" :min="0.5" :max="8" :step="0.01" v-model.number="cfg.f2" />
        <slider label="Freq Y1 (f3)" :min="0.5" :max="8" :step="0.01" v-model.number="cfg.f3" />
        <slider label="Freq Y2 (f4)" :min="0.5" :max="8" :step="0.01" v-model.number="cfg.f4" />
        <slider label="Phase 1" unit="°" :min="0" :max="360" :step="1" v-model.number="cfg.p1" />
        <slider label="Phase 2" unit="°" :min="0" :max="360" :step="1" v-model.number="cfg.p2" />
        <slider label="Phase 3" unit="°" :min="0" :max="360" :step="1" v-model.number="cfg.p3" />
        <slider label="Phase 4" unit="°" :min="0" :max="360" :step="1" v-model.number="cfg.p4" />
      </template>

      <template v-else>
        <slider label="Outer Radius R" :min="1" :max="20" :step="0.1" v-model.number="cfg.R" />
        <slider label="Rolling Radius r" :min="0.2" :max="10" :step="0.1" v-model.number="cfg.r" />
        <slider label="Pen Offset d" :min="0.1" :max="12" :step="0.1" v-model.number="cfg.d" />
      </template>

      <slider label="Turns" :min="1" :max="200" :step="1" v-model.number="cfg.turns" />
      <slider label="Damping" :min="0" :max="0.05" :step="0.001" v-model.number="cfg.damping" />
    </template>

    <!-- 4. L-Systems & Space-Filling Fractals -->
    <template v-if="algorithm === 'lsystem'">
      <div class="sidebar-control algo-section">
        <div class="algo-sub-header">L-System Presets</div>
        <div class="chip-row">
          <button
            v-for="(p, key) in lsystemPresets"
            :key="key"
            type="button"
            class="chip-btn"
            :class="{ active: cfg.preset === key }"
            @click="applyLSystemPreset(key)"
          >{{ p.label }}</button>
        </div>
      </div>

      <select-field
        label="Output Mode"
        v-model="cfg.renderMode"
        :options="lsystemModeOptions"
      />
      <slider label="Recursion Depth" :min="1" :max="14" :step="1" v-model.number="cfg.depth" />
      <slider label="Turn Angle" unit="°" :min="5" :max="180" :step="1" v-model.number="cfg.angle" />
      <slider label="Start Angle" unit="°" :min="-180" :max="180" :step="5" v-model.number="cfg.startAngle" />
      <text-input label="Axiom" v-model="cfg.axiom" />
      <div class="sidebar-control algo-section">
        <span class="algo-sub-label mb-1">Rules (one per line, e.g. F=F+F--F+F)</span>
        <textarea class="algo-textarea" rows="3" v-model="cfg.rules"></textarea>
      </div>
      <text-input label="Draw Symbols" v-model="cfg.drawSymbols" />

      <div class="sidebar-control algo-section">
        <button
          type="button"
          class="ref-toggle-btn"
          @click="showLSystemRef = !showLSystemRef"
        >
          <span>L-System Language Reference</span>
          <span class="ref-chevron">{{ showLSystemRef ? '▾' : '▸' }}</span>
        </button>
        <div v-if="showLSystemRef" class="lsys-ref-card">
          <div class="lsys-ref-section-title">Turtle Commands</div>
          <table class="lsys-ref-table">
            <tbody>
              <tr><td><code>F</code>, <code>G</code>…</td><td>Move forward 1 step &amp; draw (any char in <strong>Draw Symbols</strong>)</td></tr>
              <tr><td><code>f</code></td><td>Move forward 1 step without drawing (pen up)</td></tr>
              <tr><td><code>+</code></td><td>Turn clockwise by <strong>Turn Angle</strong> (δ)</td></tr>
              <tr><td><code>-</code></td><td>Turn counter-clockwise by <strong>Turn Angle</strong> (δ)</td></tr>
              <tr><td><code>|</code></td><td>Reverse direction (turn 180°)</td></tr>
              <tr><td><code>[</code></td><td>Push position &amp; heading onto stack (start branch)</td></tr>
              <tr><td><code>]</code></td><td>Pop saved position &amp; heading (end branch, pen up)</td></tr>
              <tr><td><code>X</code>, <code>Y</code>…</td><td>Non-drawing variables (used only for rewriting)</td></tr>
            </tbody>
          </table>
          <div class="lsys-ref-section-title">Grammar &amp; Syntax</div>
          <ul class="lsys-ref-notes">
            <li><strong>Axiom (ω₀)</strong>: Initial string before rewriting (depth 0).</li>
            <li><strong>Rules</strong>: Single-char <code>A=Replacement</code> per line or separated by <code>;</code>. Symbols without a rule stay unchanged.</li>
            <li><strong>Draw Symbols</strong>: Characters that draw forward (e.g. <code>F</code> for Koch/Fern, <code>AB</code> for Gosper/Sierpinski).</li>
            <li><strong>Output Mode</strong>: <em>Target Depth</em> splits the final curve into <em>Path Chunks</em> for multi-pen/animation; <em>Nested Generations</em> overlays depths <code>1..D</code>.</li>
          </ul>
          <div class="lsys-ref-example">
            <span>Example (Branching Bush):</span>
            <code>Axiom: F</code> · <code>F=FF+[+F-F-F]-[-F+F+F]</code> · <code>δ=22°</code>
          </div>
        </div>
      </div>
    </template>

    <!-- 5. Differential Growth Contours -->
    <template v-if="algorithm === 'differential-growth'">
      <slider label="Steps / Ring" :min="1" :max="20" :step="1" v-model.number="cfg.stepsPerContour" />
      <slider label="Start Nodes" :min="12" :max="100" :step="2" v-model.number="cfg.initialNodes" />
      <slider label="Repulsion Radius" unit="cm" :min="0.2" :max="4" :step="0.05" v-model.number="cfg.repulsionRadius" />
      <slider label="Max Edge Length" unit="cm" :min="0.15" :max="2" :step="0.05" v-model.number="cfg.maxEdgeLen" />
      <slider label="Growth Force" :min="0.05" :max="1.2" :step="0.02" v-model.number="cfg.growthForce" />
      <slider label="Noise Bias" :min="0" :max="1" :step="0.05" v-model.number="cfg.noiseStrength" />
    </template>

    <!-- 6. Flow Fields -->
    <template v-if="algorithm === 'flow-field'">
      <select-field
        label="Field Type"
        v-model="cfg.fieldType"
        :options="flowFieldTypeOptions"
      />
      <select-field
        label="Seed Layout"
        v-model="cfg.seedLayout"
        :options="flowSeedLayoutOptions"
      />
      <text-input
        v-if="cfg.fieldType === 'formula'"
        label="Angle Formula (rad; x,y,r,theta)"
        v-model="cfg.angleFormula"
      />
      <template v-else>
        <slider label="Noise Scale" :min="0.01" :max="0.8" :step="0.01" v-model.number="cfg.noiseScale" />
        <slider label="Octaves" :min="1" :max="6" :step="1" v-model.number="cfg.octaves" />
      </template>
      <slider label="Min Spacing" unit="cm" :min="0" :max="2" :step="0.02" v-model.number="cfg.minSpacingCm" />
      <slider label="Step Size" unit="cm" :min="0.02" :max="1" :step="0.02" v-model.number="cfg.stepSizeCm" />
      <slider label="Max Steps" :min="10" :max="600" :step="10" v-model.number="cfg.maxSteps" />
    </template>

    <!-- 6b. Flow Lines (msurguy Vector Field Formulas) -->
    <template v-if="algorithm === 'flow-lines'">
      <div class="sidebar-control algo-section">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="algo-sub-header mb-0">Flow Lines Presets</span>
          <button type="button" class="btn-rand-fn" @click="randomizeFlowLines">Randomize f(x,y)</button>
        </div>
        <div class="chip-row">
          <button
            v-for="(p, key) in flowLinesPresets"
            :key="key"
            type="button"
            class="chip-btn"
            :class="{ active: cfg.preset === key }"
            @click="applyFlowLinesPreset(key)"
          >{{ p.label }}</button>
        </div>
      </div>

      <text-input label="vx(x, y) Formula" :error="errors.x || ''" v-model="cfg.xFormula" />
      <text-input label="vy(x, y) Formula" :error="errors.y || ''" v-model="cfg.yFormula" />
      <slider label="Domain Extent" :min="1" :max="15" :step="0.5" v-model.number="cfg.bound" />
      <slider label="Separation (dSep)" :min="0.06" :max="1.8" :step="0.02" v-model.number="cfg.dSep" />
      <slider label="Test Ratio (dTest/dSep)" :min="0.2" :max="0.95" :step="0.05" v-model.number="cfg.dTestRatio" />
      <slider label="Time Step (dt)" :min="0.01" :max="0.25" :step="0.005" v-model.number="cfg.timeStep" />
      <slider label="Max Steps / Line" :min="20" :max="1200" :step="20" v-model.number="cfg.maxSteps" />
      <slider label="Simplification" unit="cm" :min="0" :max="0.25" :step="0.005" v-model.number="cfg.simplification" />
    </template>

    <!-- 7. Strange Attractors -->
    <template v-if="algorithm === 'attractor'">
      <div class="sidebar-control algo-section">
        <div class="algo-sub-header">Strange Attractor Presets</div>
        <div class="chip-row">
          <button
            v-for="(p, key) in attractorPresets"
            :key="key"
            type="button"
            class="chip-btn"
            :class="{ active: cfg.attractorType === key }"
            @click="applyAttractorPreset(key)"
          >{{ p.label }}</button>
        </div>
      </div>

      <select-field
        label="Stroke Style"
        v-model="cfg.style"
        :options="attractorStyleOptions"
      />

      <slider
        :label="attractorRanges.a.label"
        :min="attractorRanges.a.min"
        :max="attractorRanges.a.max"
        :step="attractorRanges.a.step"
        v-model.number="cfg.a"
      />
      <slider
        :label="attractorRanges.b.label"
        :min="attractorRanges.b.min"
        :max="attractorRanges.b.max"
        :step="attractorRanges.b.step"
        v-model.number="cfg.b"
      />
      <slider
        :label="attractorRanges.c.label"
        :min="attractorRanges.c.min"
        :max="attractorRanges.c.max"
        :step="attractorRanges.c.step"
        v-model.number="cfg.c"
      />
      <slider
        v-if="cfg.attractorType !== 'lorenz'"
        :label="attractorRanges.d.label"
        :min="attractorRanges.d.min"
        :max="attractorRanges.d.max"
        :step="attractorRanges.d.step"
        v-model.number="cfg.d"
      />

      <template v-if="cfg.attractorType === 'lorenz' || cfg.attractorType === 'aizawa'">
        <slider label="3D Yaw" unit="°" :min="-180" :max="180" :step="1" v-model.number="cfg.yaw" />
        <slider label="3D Pitch" unit="°" :min="-90" :max="90" :step="1" v-model.number="cfg.pitch" />
      </template>

      <slider label="Total Points" :min="300" :max="30000" :step="250" v-model.number="cfg.totalSteps" />
    </template>

    <!-- 8. Reaction-Diffusion -->
    <template v-if="algorithm === 'reaction-diffusion'">
      <div class="sidebar-control algo-section">
        <div class="algo-sub-header">Gray-Scott Presets</div>
        <div class="chip-row">
          <button
            v-for="(p, key) in rdPresets"
            :key="key"
            type="button"
            class="chip-btn"
            :class="{ active: cfg.preset === key }"
            @click="applyRdPreset(key)"
          >{{ p.label }}</button>
        </div>
      </div>

      <slider label="Feed Rate (f)" :min="0.01" :max="0.09" :step="0.0005" v-model.number="cfg.feed" />
      <slider label="Kill Rate (k)" :min="0.04" :max="0.075" :step="0.0005" v-model.number="cfg.kill" />
      <slider label="PDE Steps" :min="200" :max="10000" :step="200" v-model.number="cfg.steps" />
      <slider label="Isoline Levels" :min="1" :max="12" :step="1" v-model.number="cfg.levels" />
      <slider label="Grid Resolution" :min="40" :max="180" :step="4" v-model.number="cfg.resolution" />
      <slider label="Smooth Passes" :min="0" :max="3" :step="1" v-model.number="cfg.smoothPasses" />
    </template>

    <!-- 9. Truchet, Penrose & Isometric Tilings -->
    <template v-if="algorithm === 'tilings'">
      <select-field
        label="Tiling Pattern"
        v-model="cfg.tilingType"
        :options="tilingTypeOptions"
      />

      <template v-if="cfg.tilingType === 'penrose'">
        <slider label="Deflation Depth" :min="1" :max="7" :step="1" v-model.number="cfg.subdivisions" />
        <toggle label="Matching-Rule Arcs (Pen 3)" v-model="cfg.showArcs" />
      </template>

      <template v-else>
        <slider label="Grid Columns" :min="2" :max="40" :step="1" v-model.number="cfg.gridSize" />
        <template v-if="cfg.tilingType === 'multiscale-truchet'">
          <slider label="Quadtree Depth" :min="1" :max="5" :step="1" v-model.number="cfg.subdivisions" />
          <slider label="Split Probability" :min="0.05" :max="0.9" :step="0.05" v-model.number="cfg.splitProb" />
        </template>
        <slider
          :label="cfg.tilingType === 'isometric' ? 'Hatch Lines' : 'Concentric Lines'"
          :min="0"
          :max="10"
          :step="1"
          v-model.number="cfg.concentricArcs"
        />
      </template>
    </template>

    <!-- 10. Voronoi, Delaunay & TSP Art -->
    <template v-if="algorithm === 'voronoi-tsp'">
      <select-field
        label="Output Style"
        v-model="cfg.outputMode"
        :options="voronoiOutputOptions"
      />
      <select-field
        label="Point Distribution"
        v-model="cfg.distribution"
        :options="voronoiDistOptions"
      />
      <slider label="Points" :min="10" :max="1200" :step="10" v-model.number="cfg.pointCount" />
      <slider label="Lloyd Iterations" :min="0" :max="30" :step="1" v-model.number="cfg.lloydIterations" />
      <slider
        v-if="cfg.outputMode === 'voronoi' || cfg.outputMode === 'delaunay'"
        label="Cell Inset"
        :min="0"
        :max="0.45"
        :step="0.01"
        v-model.number="cfg.cellInset"
      />

      <div class="sidebar-control algo-section">
        <span class="algo-sub-label">Optional Image Density Map (Stipple / TSP)</span>
        <div class="d-flex align-items-center mt-1" style="gap: 6px;">
          <input type="file" accept="image/*" class="algo-file-input" @change="onImageUpload" />
          <button
            v-if="cfg.imageDensity"
            type="button"
            class="chip-btn"
            @click="clearImage"
          >Clear</button>
        </div>
        <div v-if="cfg.imageName" class="algo-hint">Loaded: <code>{{ cfg.imageName }}</code></div>
      </div>
    </template>
  </div>
</template>

<script>
import Slider from './Slider.vue';
import SelectField from './SelectField.vue';
import Toggle from './Toggle.vue';
import TextInput from './TextInput.vue';
import {
  ALGORITHMS,
  SUPERFORMULA_PRESETS,
  HARMONOGRAPH_PRESETS,
  LSYSTEM_PRESETS,
  FLOW_LINES_PRESETS,
  generateRandomFlowFormula,
  ATTRACTOR_PRESETS,
  RD_PRESETS,
} from '../lib/algorithms';

export default {
  name: 'AlgorithmControls',
  components: {
    Slider,
    SelectField,
    Toggle,
    TextInput,
  },
  props: {
    algorithm: { type: String, default: 'rad-lines' },
    algoConfigs: { type: Object, required: true },
    errors: { type: Object, default: () => ({}) },
    occlusionEnabled: { type: Boolean, default: false },
    occlusionOrder: { type: String, default: 'firstOnTop' },
  },
  data() {
    return {
      showLSystemRef: true,
      algorithms: ALGORITHMS,
      superformulaPresets: SUPERFORMULA_PRESETS,
      harmonographPresets: HARMONOGRAPH_PRESETS,
      lsystemPresets: LSYSTEM_PRESETS,
      flowLinesPresets: FLOW_LINES_PRESETS,
      attractorPresets: ATTRACTOR_PRESETS,
      rdPresets: RD_PRESETS,
      occlusionOrderOptions: [
        { value: 'firstOnTop', text: 'First on Top (inner masks outer)' },
        { value: 'lastOnTop', text: 'Last on Top (outer masks inner)' },
      ],
      superformulaModeOptions: [
        { value: 'superformula', text: 'Gielis Superformula' },
        { value: 'rose', text: 'Rose Curve (Rhodonea)' },
      ],
      harmonographModeOptions: [
        { value: 'harmonograph', text: '4-Pendulum Harmonograph' },
        { value: 'hypotrochoid', text: 'Hypotrochoid (Spirograph)' },
        { value: 'epitrochoid', text: 'Epitrochoid' },
      ],
      lsystemModeOptions: [
        { value: 'chunks', text: 'Target Depth (chunked)' },
        { value: 'generations', text: 'Nested Generations (1..D)' },
      ],
      flowFieldTypeOptions: [
        { value: 'curl', text: 'Curl Noise (Divergence-Free)' },
        { value: 'noise', text: 'Simplex FBM Angle' },
        { value: 'formula', text: 'Custom Angle Formula' },
      ],
      flowSeedLayoutOptions: [
        { value: 'grid', text: 'Jittered Grid' },
        { value: 'ring', text: 'Concentric Rings' },
        { value: 'random', text: 'Random Scatter' },
      ],
      attractorStyleOptions: [
        { value: 'orbit', text: 'Connected Orbit' },
        { value: 'tangents', text: 'Micro-Tangent Strokes' },
      ],
      tilingTypeOptions: [
        { value: 'multiscale-truchet', text: 'Multi-Scale Truchet Arcs' },
        { value: 'diagonal-truchet', text: 'Diagonal Truchet Maze' },
        { value: 'penrose', text: 'Penrose P3 Rhombi (Aperiodic)' },
        { value: 'isometric', text: 'Isometric Cubes + Hatch' },
      ],
      voronoiOutputOptions: [
        { value: 'voronoi', text: 'Voronoi Cells' },
        { value: 'delaunay', text: 'Delaunay Mesh' },
        { value: 'tsp', text: 'Single-Line TSP Art' },
        { value: 'stipple', text: 'Stipple Spirals' },
      ],
      voronoiDistOptions: [
        { value: 'noise', text: 'Noise-Weighted' },
        { value: 'phyllotaxis', text: 'Golden Spiral' },
        { value: 'radial', text: 'Radial Density' },
      ],
    };
  },
  computed: {
    currentMeta() {
      return this.algorithms.find((a) => a.id === this.algorithm) || this.algorithms[0];
    },
    cfg() {
      return this.algoConfigs[this.algorithm] || {};
    },
    attractorRanges() {
      const type = this.cfg.attractorType || 'lorenz';
      if (type === 'lorenz') {
        return {
          a: { label: 'Sigma (a)', min: 1, max: 30, step: 0.5 },
          b: { label: 'Rho (b)', min: 5, max: 50, step: 0.5 },
          c: { label: 'Beta (c)', min: 0.5, max: 8, step: 0.05 },
          d: { label: 'Param d', min: -5, max: 5, step: 0.1 },
        };
      }
      if (type === 'aizawa') {
        return {
          a: { label: 'Param a', min: 0.2, max: 1.5, step: 0.01 },
          b: { label: 'Param b', min: 0.1, max: 1.5, step: 0.01 },
          c: { label: 'Param c', min: 0.1, max: 1.5, step: 0.01 },
          d: { label: 'Param d', min: 1.0, max: 6.0, step: 0.05 },
        };
      }
      if (type === 'ikeda') {
        return {
          a: { label: 'Param u (a)', min: 0.5, max: 0.99, step: 0.005 },
          b: { label: 'Param b', min: 0, max: 2, step: 0.05 },
          c: { label: 'Param c', min: 1, max: 12, step: 0.1 },
          d: { label: 'Param d', min: 0, max: 3, step: 0.05 },
        };
      }
      // Clifford & Peter de Jong
      return {
        a: { label: 'Param a', min: -3.5, max: 3.5, step: 0.02 },
        b: { label: 'Param b', min: -3.5, max: 3.5, step: 0.02 },
        c: { label: 'Param c', min: -3.5, max: 3.5, step: 0.02 },
        d: { label: 'Param d', min: -3.5, max: 3.5, step: 0.02 },
      };
    },
  },
  methods: {
    applySuperformulaPreset(key) {
      const p = SUPERFORMULA_PRESETS[key];
      if (!p) return;
      Object.assign(this.algoConfigs.superformula, { preset: key, ...p });
    },
    applyHarmonographPreset(key) {
      const p = HARMONOGRAPH_PRESETS[key];
      if (!p) return;
      Object.assign(this.algoConfigs.harmonograph, { preset: key, ...p });
    },
    applyLSystemPreset(key) {
      const p = LSYSTEM_PRESETS[key];
      if (!p) return;
      Object.assign(this.algoConfigs.lsystem, {
        preset: key,
        axiom: p.axiom,
        rules: p.rules,
        angle: p.angle,
        depth: p.depth,
        startAngle: p.startAngle,
        drawSymbols: p.drawSymbols,
      });
    },
    applyAttractorPreset(key) {
      const p = ATTRACTOR_PRESETS[key];
      if (!p) return;
      Object.assign(this.algoConfigs.attractor, { ...p });
    },
    applyRdPreset(key) {
      const p = RD_PRESETS[key];
      if (!p) return;
      Object.assign(this.algoConfigs['reaction-diffusion'], {
        preset: key,
        feed: p.feed,
        kill: p.kill,
        steps: p.steps,
      });
    },
    applyFlowLinesPreset(key) {
      const p = FLOW_LINES_PRESETS[key];
      if (!p) return;
      Object.assign(this.algoConfigs['flow-lines'], { preset: key, ...p });
    },
    randomizeFlowLines() {
      this.algoConfigs['flow-lines'].preset = '';
      this.algoConfigs['flow-lines'].xFormula = generateRandomFlowFormula();
      this.algoConfigs['flow-lines'].yFormula = generateRandomFlowFormula();
    },
    onImageUpload(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 160;
          const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
          const w = Math.max(16, Math.round(img.width * scale));
          const h = Math.max(16, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const rgba = ctx.getImageData(0, 0, w, h).data;
          const darkness = new Float32Array(w * h);
          for (let i = 0; i < w * h; i++) {
            const r = rgba[i * 4];
            const g = rgba[i * 4 + 1];
            const b = rgba[i * 4 + 2];
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            darkness[i] = 1 - lum;
          }
          this.algoConfigs['voronoi-tsp'].imageDensity = { width: w, height: h, data: darkness };
          this.algoConfigs['voronoi-tsp'].imageName = file.name;
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    },
    clearImage() {
      this.algoConfigs['voronoi-tsp'].imageDensity = null;
      this.algoConfigs['voronoi-tsp'].imageName = '';
    },
  },
};
</script>

<style scoped lang="scss">
.algo-controls {
  color: #e5e5e5;
}

.algo-section {
  padding-top: 8px;
  padding-bottom: 10px;
}

.algo-label {
  font-size: 12px;
  font-weight: 600;
  color: #d4d4d4;
  margin-bottom: 4px;
  display: block;
}

.algo-desc {
  font-size: 11px;
  color: #9ca3af;
  margin-top: 5px;
  line-height: 1.35;
}

.algo-sub-header {
  font-size: 11px;
  font-weight: 600;
  color: #cfcfcf;
  margin-bottom: 5px;
}

.algo-sub-label {
  font-size: 11px;
  color: #bdbdbd;
  display: block;
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.chip-btn {
  background: #383838;
  color: #e5e5e5;
  border: 1px solid #525252;
  border-radius: 3px;
  font-size: 10px;
  padding: 2px 6px;
  cursor: pointer;
  &:hover {
    background: #4b4b4b;
  }
  &.active {
    background: #1c76e1;
    border-color: #2c88f5;
    color: #fff;
  }
}

.btn-rand-fn {
  background: #7c3aed;
  color: #fff;
  border: none;
  border-radius: 3px;
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  cursor: pointer;
  &:hover {
    background: #6d28d9;
  }
}

.algo-textarea {
  width: 100%;
  background: #1a1a1a;
  color: #f3f4f6;
  border: 1px solid #484848;
  border-radius: 3px;
  font-size: 11px;
  padding: 4px 6px;
  font-family: monospace;
  resize: vertical;
  line-height: 1.3;
}

.algo-file-input {
  font-size: 10px;
  color: #cbd5e1;
  width: 100%;
}

.algo-hint {
  font-size: 10px;
  color: #9ca3af;
  margin-top: 5px;
  line-height: 1.35;
  code {
    color: #fbbf24;
  }
}

.ref-toggle-btn {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #232830;
  color: #93c5fd;
  border: 1px solid #374151;
  border-radius: 3px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  &:hover {
    background: #2b323d;
  }
}

.ref-chevron {
  font-size: 11px;
  color: #9ca3af;
}

.lsys-ref-card {
  margin-top: 6px;
  background: #1b1f26;
  border: 1px solid #323945;
  border-radius: 4px;
  padding: 7px 8px;
  font-size: 10.5px;
  color: #cbd5e1;
  line-height: 1.35;
}

.lsys-ref-section-title {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #93c5fd;
  margin-bottom: 4px;
  &:not(:first-child) {
    margin-top: 7px;
  }
}

.lsys-ref-table {
  width: 100%;
  border-collapse: collapse;
  td {
    padding: 2px 0;
    vertical-align: top;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  }
  td:first-child {
    width: 44px;
    white-space: nowrap;
    padding-right: 6px;
  }
  tr:last-child td {
    border-bottom: none;
  }
  code {
    color: #fbbf24;
    background: rgba(251, 191, 36, 0.12);
    padding: 0 3px;
    border-radius: 2px;
    font-size: 10.5px;
  }
}

.lsys-ref-notes {
  margin: 0;
  padding-left: 14px;
  li {
    margin-bottom: 3px;
  }
  code {
    color: #fbbf24;
    font-size: 10px;
  }
}

.lsys-ref-example {
  margin-top: 6px;
  padding-top: 5px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 10px;
  color: #94a3b8;
  display: flex;
  flex-direction: column;
  gap: 2px;
  code {
    color: #86efac;
    font-size: 10px;
    word-break: break-all;
  }
}
</style>
