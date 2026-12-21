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
    <div class="sidebar-control algo-section occlusion-box">
      <div class="d-flex align-items-center justify-content-between">
        <label class="algo-check-label mb-0">
          <input
            type="checkbox"
            :checked="occlusionEnabled"
            @change="$emit('update:occlusionEnabled', $event.target.checked)"
          />
          <span>Hidden-Line Occlusion</span>
        </label>
        <span class="algo-tag">Plotter Mask</span>
      </div>
      <div v-if="occlusionEnabled" class="mt-2">
        <div class="d-flex align-items-center justify-content-between">
          <span class="algo-sub-label">Stacking Order</span>
          <select
            class="algo-mini-select"
            :value="occlusionOrder"
            @change="$emit('update:occlusionOrder', $event.target.value)"
          >
            <option value="firstOnTop">First on Top (inner masks outer)</option>
            <option value="lastOnTop">Last on Top (outer masks inner)</option>
          </select>
        </div>
        <div class="algo-hint">Clips hidden vector segments behind overlapping closed shapes — zero fill needed.</div>
      </div>
    </div>

    <!-- 2. Superformula & Rose Curves -->
    <div v-if="algorithm === 'superformula'" class="sidebar-control algo-section">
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

      <div class="field-row mt-2">
        <span class="algo-sub-label">Curve Family</span>
        <select class="algo-mini-select" v-model="cfg.mode">
          <option value="superformula">Gielis Superformula</option>
          <option value="rose">Rose Curve (Rhodonea)</option>
        </select>
      </div>

      <template v-if="cfg.mode === 'superformula'">
        <div class="field-col mt-2">
          <span class="algo-sub-label">m Formula (lobes / symmetry)</span>
          <input class="algo-text-input" type="text" v-model="cfg.mFormula" />
        </div>
        <div class="field-col mt-1">
          <span class="algo-sub-label">n1 Formula</span>
          <input class="algo-text-input" type="text" v-model="cfg.n1Formula" />
        </div>
        <div class="field-grid-2 mt-1">
          <div>
            <span class="algo-sub-label">n2 Formula</span>
            <input class="algo-text-input" type="text" v-model="cfg.n2Formula" />
          </div>
          <div>
            <span class="algo-sub-label">n3 Formula</span>
            <input class="algo-text-input" type="text" v-model="cfg.n3Formula" />
          </div>
        </div>
        <div class="field-grid-2 mt-1">
          <div>
            <span class="algo-sub-label">a</span>
            <input class="algo-num-input" type="number" step="0.1" v-model.number="cfg.a" />
          </div>
          <div>
            <span class="algo-sub-label">b</span>
            <input class="algo-num-input" type="number" step="0.1" v-model.number="cfg.b" />
          </div>
        </div>
      </template>

      <template v-else>
        <div class="field-grid-2 mt-2">
          <div>
            <span class="algo-sub-label">Numerator (p)</span>
            <input class="algo-num-input" type="number" min="1" max="25" v-model.number="cfg.roseP" />
          </div>
          <div>
            <span class="algo-sub-label">Denominator (q)</span>
            <input class="algo-num-input" type="number" min="1" max="15" v-model.number="cfg.roseQ" />
          </div>
        </div>
        <div class="field-row mt-2">
          <span class="algo-sub-label">Petal Offset</span>
          <input class="algo-num-input" type="number" step="0.05" min="-1" max="2" v-model.number="cfg.roseOffset" />
        </div>
      </template>

      <div class="field-row mt-2">
        <span class="algo-sub-label">Samples / curve</span>
        <input class="algo-num-input" type="number" min="48" max="600" step="10" v-model.number="cfg.samples" />
      </div>
      <div class="algo-hint">Also uses Scale, Rotation, X/Y Position &amp; Quantity controls below.</div>
    </div>

    <!-- 3. Harmonograph & Spirograph -->
    <div v-if="algorithm === 'harmonograph'" class="sidebar-control algo-section">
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

      <div class="field-row mt-2">
        <span class="algo-sub-label">Mode</span>
        <select class="algo-mini-select" v-model="cfg.mode">
          <option value="harmonograph">4-Pendulum Harmonograph</option>
          <option value="hypotrochoid">Hypotrochoid (Spirograph)</option>
          <option value="epitrochoid">Epitrochoid</option>
        </select>
      </div>

      <template v-if="cfg.mode === 'harmonograph'">
        <div class="field-grid-2 mt-2">
          <div><span class="algo-sub-label">Freq X1 (f1)</span><input class="algo-num-input" type="number" step="0.01" v-model.number="cfg.f1" /></div>
          <div><span class="algo-sub-label">Freq X2 (f2)</span><input class="algo-num-input" type="number" step="0.01" v-model.number="cfg.f2" /></div>
          <div><span class="algo-sub-label">Freq Y1 (f3)</span><input class="algo-num-input" type="number" step="0.01" v-model.number="cfg.f3" /></div>
          <div><span class="algo-sub-label">Freq Y2 (f4)</span><input class="algo-num-input" type="number" step="0.01" v-model.number="cfg.f4" /></div>
        </div>
        <div class="field-grid-2 mt-1">
          <div><span class="algo-sub-label">Phase 1 (°)</span><input class="algo-num-input" type="number" step="5" v-model.number="cfg.p1" /></div>
          <div><span class="algo-sub-label">Phase 2 (°)</span><input class="algo-num-input" type="number" step="5" v-model.number="cfg.p2" /></div>
          <div><span class="algo-sub-label">Phase 3 (°)</span><input class="algo-num-input" type="number" step="5" v-model.number="cfg.p3" /></div>
          <div><span class="algo-sub-label">Phase 4 (°)</span><input class="algo-num-input" type="number" step="5" v-model.number="cfg.p4" /></div>
        </div>
      </template>

      <template v-else>
        <div class="field-grid-3 mt-2">
          <div><span class="algo-sub-label">Outer R</span><input class="algo-num-input" type="number" step="0.1" min="0.5" v-model.number="cfg.R" /></div>
          <div><span class="algo-sub-label">Roll r</span><input class="algo-num-input" type="number" step="0.1" min="0.1" v-model.number="cfg.r" /></div>
          <div><span class="algo-sub-label">Pen d</span><input class="algo-num-input" type="number" step="0.1" min="0.1" v-model.number="cfg.d" /></div>
        </div>
      </template>

      <div class="field-grid-2 mt-2">
        <div><span class="algo-sub-label">Turns</span><input class="algo-num-input" type="number" min="2" max="150" v-model.number="cfg.turns" /></div>
        <div><span class="algo-sub-label">Damping</span><input class="algo-num-input" type="number" step="0.001" min="0" max="0.08" v-model.number="cfg.damping" /></div>
      </div>
      <div class="algo-hint">Quantity splits the curve into segments for multi-pen layers &amp; step animation.</div>
    </div>

    <!-- 4. L-Systems & Space-Filling Fractals -->
    <div v-if="algorithm === 'lsystem'" class="sidebar-control algo-section">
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

      <div class="field-row mt-2">
        <span class="algo-sub-label">Output Mode</span>
        <select class="algo-mini-select" v-model="cfg.renderMode">
          <option value="chunks">Target Depth (chunked)</option>
          <option value="generations">Nested Generations (1..D)</option>
        </select>
      </div>

      <div class="field-grid-3 mt-2">
        <div><span class="algo-sub-label">Depth</span><input class="algo-num-input" type="number" min="1" max="12" v-model.number="cfg.depth" /></div>
        <div><span class="algo-sub-label">Angle (°)</span><input class="algo-num-input" type="number" step="1" v-model.number="cfg.angle" /></div>
        <div><span class="algo-sub-label">Start (°)</span><input class="algo-num-input" type="number" step="5" v-model.number="cfg.startAngle" /></div>
      </div>

      <div class="field-col mt-2">
        <span class="algo-sub-label">Axiom</span>
        <input class="algo-text-input" type="text" v-model="cfg.axiom" />
      </div>
      <div class="field-col mt-1">
        <span class="algo-sub-label">Rules (one per line, e.g. F=F+F--F+F)</span>
        <textarea class="algo-textarea" rows="3" v-model="cfg.rules"></textarea>
      </div>
      <div class="field-row mt-1">
        <span class="algo-sub-label">Draw Symbols</span>
        <input class="algo-text-input" style="width: 90px" type="text" v-model="cfg.drawSymbols" />
      </div>
    </div>

    <!-- 5. Differential Growth Contours -->
    <div v-if="algorithm === 'differential-growth'" class="sidebar-control algo-section">
      <div class="algo-sub-header">Differential Growth Parameters</div>
      <div class="field-grid-2 mt-1">
        <div><span class="algo-sub-label">Steps / Ring</span><input class="algo-num-input" type="number" min="1" max="20" v-model.number="cfg.stepsPerContour" /></div>
        <div><span class="algo-sub-label">Start Nodes</span><input class="algo-num-input" type="number" min="12" max="100" v-model.number="cfg.initialNodes" /></div>
        <div><span class="algo-sub-label">Repulsion (cm)</span><input class="algo-num-input" type="number" step="0.1" min="0.2" max="5" v-model.number="cfg.repulsionRadius" /></div>
        <div><span class="algo-sub-label">Max Edge (cm)</span><input class="algo-num-input" type="number" step="0.05" min="0.15" max="2.5" v-model.number="cfg.maxEdgeLen" /></div>
        <div><span class="algo-sub-label">Growth Force</span><input class="algo-num-input" type="number" step="0.05" min="0.05" max="1.2" v-model.number="cfg.growthForce" /></div>
        <div><span class="algo-sub-label">Noise Bias</span><input class="algo-num-input" type="number" step="0.05" min="0" max="1" v-model.number="cfg.noiseStrength" /></div>
      </div>
      <div class="algo-hint">Quantity controls the number of nested growth contours; Seed in Paper varies organic folding.</div>
    </div>

    <!-- 6. Flow Fields -->
    <div v-if="algorithm === 'flow-field'" class="sidebar-control algo-section">
      <div class="algo-sub-header">Vector Flow Field</div>
      <div class="field-row mt-1">
        <span class="algo-sub-label">Field Type</span>
        <select class="algo-mini-select" v-model="cfg.fieldType">
          <option value="curl">Curl Noise (Divergence-Free)</option>
          <option value="noise">Simplex FBM Angle</option>
          <option value="formula">Custom Angle Formula</option>
        </select>
      </div>
      <div class="field-row mt-1">
        <span class="algo-sub-label">Seed Layout</span>
        <select class="algo-mini-select" v-model="cfg.seedLayout">
          <option value="grid">Jittered Grid</option>
          <option value="ring">Concentric Rings</option>
          <option value="random">Random Scatter</option>
        </select>
      </div>

      <div v-if="cfg.fieldType === 'formula'" class="field-col mt-2">
        <span class="algo-sub-label">Angle Formula (rad; vars x, y, r, theta, cx, cy)</span>
        <input class="algo-text-input" type="text" v-model="cfg.angleFormula" />
      </div>

      <div class="field-grid-2 mt-2">
        <div v-if="cfg.fieldType !== 'formula'"><span class="algo-sub-label">Noise Scale</span><input class="algo-num-input" type="number" step="0.02" min="0.02" max="1.5" v-model.number="cfg.noiseScale" /></div>
        <div v-if="cfg.fieldType !== 'formula'"><span class="algo-sub-label">Octaves</span><input class="algo-num-input" type="number" min="1" max="5" v-model.number="cfg.octaves" /></div>
        <div><span class="algo-sub-label">Min Space (cm)</span><input class="algo-num-input" type="number" step="0.05" min="0" max="3" v-model.number="cfg.minSpacingCm" /></div>
        <div><span class="algo-sub-label">Step Size (cm)</span><input class="algo-num-input" type="number" step="0.05" min="0.05" max="1.5" v-model.number="cfg.stepSizeCm" /></div>
        <div><span class="algo-sub-label">Max Steps</span><input class="algo-num-input" type="number" min="10" max="250" step="5" v-model.number="cfg.maxSteps" /></div>
      </div>
    </div>

    <!-- 7. Strange Attractors -->
    <div v-if="algorithm === 'attractor'" class="sidebar-control algo-section">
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

      <div class="field-row mt-2">
        <span class="algo-sub-label">Stroke Style</span>
        <select class="algo-mini-select" v-model="cfg.style">
          <option value="orbit">Connected Orbit</option>
          <option value="tangents">Micro-Tangent Strokes</option>
        </select>
      </div>

      <div class="field-grid-2 mt-2">
        <div><span class="algo-sub-label">Param a</span><input class="algo-num-input" type="number" step="0.05" v-model.number="cfg.a" /></div>
        <div><span class="algo-sub-label">Param b</span><input class="algo-num-input" type="number" step="0.05" v-model.number="cfg.b" /></div>
        <div><span class="algo-sub-label">Param c</span><input class="algo-num-input" type="number" step="0.05" v-model.number="cfg.c" /></div>
        <div><span class="algo-sub-label">Param d</span><input class="algo-num-input" type="number" step="0.05" v-model.number="cfg.d" /></div>
      </div>

      <div v-if="cfg.attractorType === 'lorenz' || cfg.attractorType === 'aizawa'" class="field-grid-2 mt-1">
        <div><span class="algo-sub-label">3D Yaw (°)</span><input class="algo-num-input" type="number" step="5" v-model.number="cfg.yaw" /></div>
        <div><span class="algo-sub-label">3D Pitch (°)</span><input class="algo-num-input" type="number" step="5" v-model.number="cfg.pitch" /></div>
      </div>

      <div class="field-row mt-2">
        <span class="algo-sub-label">Total Points</span>
        <input class="algo-num-input" type="number" min="300" max="12000" step="250" v-model.number="cfg.totalSteps" />
      </div>
    </div>

    <!-- 8. Reaction-Diffusion -->
    <div v-if="algorithm === 'reaction-diffusion'" class="sidebar-control algo-section">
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

      <div class="field-grid-2 mt-2">
        <div><span class="algo-sub-label">Feed (f)</span><input class="algo-num-input" type="number" step="0.001" min="0.01" max="0.1" v-model.number="cfg.feed" /></div>
        <div><span class="algo-sub-label">Kill (k)</span><input class="algo-num-input" type="number" step="0.001" min="0.03" max="0.08" v-model.number="cfg.kill" /></div>
        <div><span class="algo-sub-label">PDE Steps</span><input class="algo-num-input" type="number" step="200" min="400" max="4500" v-model.number="cfg.steps" /></div>
        <div><span class="algo-sub-label">Isoline Levels</span><input class="algo-num-input" type="number" min="1" max="8" v-model.number="cfg.levels" /></div>
        <div><span class="algo-sub-label">Grid Res</span><input class="algo-num-input" type="number" step="8" min="48" max="128" v-model.number="cfg.resolution" /></div>
        <div><span class="algo-sub-label">Smooth Passes</span><input class="algo-num-input" type="number" min="0" max="2" v-model.number="cfg.smoothPasses" /></div>
      </div>
      <div class="algo-hint">Each contour threshold auto-maps to a pen layer when multiple pens are active.</div>
    </div>

    <!-- 9. Truchet, Penrose & Isometric Tilings -->
    <div v-if="algorithm === 'tilings'" class="sidebar-control algo-section">
      <div class="algo-sub-header">Tiling Family</div>
      <div class="field-row mt-1">
        <span class="algo-sub-label">Pattern</span>
        <select class="algo-mini-select" v-model="cfg.tilingType">
          <option value="multiscale-truchet">Multi-Scale Truchet Arcs</option>
          <option value="diagonal-truchet">Diagonal Truchet Maze</option>
          <option value="penrose">Penrose P3 Rhombi (Aperiodic)</option>
          <option value="isometric">Isometric Cubes + Hatch</option>
        </select>
      </div>

      <template v-if="cfg.tilingType === 'penrose'">
        <div class="field-row mt-2">
          <span class="algo-sub-label">Deflation Depth (1..5)</span>
          <input class="algo-num-input" type="number" min="1" max="5" v-model.number="cfg.subdivisions" />
        </div>
        <label class="algo-check-label mt-2">
          <input type="checkbox" v-model="cfg.showArcs" />
          <span>Draw Matching-Rule Arcs (Pen 3)</span>
        </label>
        <div class="algo-hint">Pen 1 = Thin rhombi, Pen 2 = Thick rhombi, Pen 3 = Matching arcs.</div>
      </template>

      <template v-else>
        <div class="field-grid-2 mt-2">
          <div><span class="algo-sub-label">Grid Columns</span><input class="algo-num-input" type="number" min="3" max="24" v-model.number="cfg.gridSize" /></div>
          <div v-if="cfg.tilingType === 'multiscale-truchet'">
            <span class="algo-sub-label">Quadtree Depth</span>
            <input class="algo-num-input" type="number" min="1" max="3" v-model.number="cfg.subdivisions" />
          </div>
          <div v-if="cfg.tilingType === 'multiscale-truchet'">
            <span class="algo-sub-label">Split Prob</span>
            <input class="algo-num-input" type="number" step="0.05" min="0.1" max="0.85" v-model.number="cfg.splitProb" />
          </div>
          <div>
            <span class="algo-sub-label">{{ cfg.tilingType === 'isometric' ? 'Hatch Lines' : 'Concentric Lines' }}</span>
            <input class="algo-num-input" type="number" min="0" max="6" v-model.number="cfg.concentricArcs" />
          </div>
        </div>
      </template>
    </div>

    <!-- 10. Voronoi, Delaunay & TSP Art -->
    <div v-if="algorithm === 'voronoi-tsp'" class="sidebar-control algo-section">
      <div class="algo-sub-header">Voronoi / Delaunay / TSP Art</div>
      <div class="field-row mt-1">
        <span class="algo-sub-label">Output Style</span>
        <select class="algo-mini-select" v-model="cfg.outputMode">
          <option value="voronoi">Voronoi Cells</option>
          <option value="delaunay">Delaunay Mesh</option>
          <option value="tsp">Single-Line TSP Art</option>
          <option value="stipple">Stipple Spirals</option>
        </select>
      </div>
      <div class="field-row mt-1">
        <span class="algo-sub-label">Point Distribution</span>
        <select class="algo-mini-select" v-model="cfg.distribution">
          <option value="noise">Noise-Weighted</option>
          <option value="phyllotaxis">Golden Spiral</option>
          <option value="radial">Radial Density</option>
        </select>
      </div>
      <div class="field-grid-2 mt-2">
        <div><span class="algo-sub-label">Points</span><input class="algo-num-input" type="number" min="12" max="500" step="10" v-model.number="cfg.pointCount" /></div>
        <div><span class="algo-sub-label">Lloyd Iters</span><input class="algo-num-input" type="number" min="0" max="12" v-model.number="cfg.lloydIterations" /></div>
        <div v-if="cfg.outputMode === 'voronoi' || cfg.outputMode === 'delaunay'">
          <span class="algo-sub-label">Cell Inset</span>
          <input class="algo-num-input" type="number" step="0.02" min="0" max="0.45" v-model.number="cfg.cellInset" />
        </div>
      </div>

      <!-- Optional Image Brightness Stippling / TSP -->
      <div class="mt-2 image-upload-box">
        <span class="algo-sub-label">Optional Image Density Map (Stipple / TSP)</span>
        <div class="d-flex align-items-center gap-1 mt-1">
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
    </div>
  </div>
</template>

<script>
import {
  ALGORITHMS,
  SUPERFORMULA_PRESETS,
  HARMONOGRAPH_PRESETS,
  LSYSTEM_PRESETS,
  ATTRACTOR_PRESETS,
  RD_PRESETS,
} from '../lib/algorithms';

export default {
  name: 'AlgorithmControls',
  props: {
    algorithm: { type: String, default: 'rad-lines' },
    algoConfigs: { type: Object, required: true },
    occlusionEnabled: { type: Boolean, default: false },
    occlusionOrder: { type: String, default: 'firstOnTop' },
  },
  data() {
    return {
      algorithms: ALGORITHMS,
      superformulaPresets: SUPERFORMULA_PRESETS,
      harmonographPresets: HARMONOGRAPH_PRESETS,
      lsystemPresets: LSYSTEM_PRESETS,
      attractorPresets: ATTRACTOR_PRESETS,
      rdPresets: RD_PRESETS,
    };
  },
  computed: {
    currentMeta() {
      return this.algorithms.find((a) => a.id === this.algorithm) || this.algorithms[0];
    },
    cfg() {
      return this.algoConfigs[this.algorithm] || {};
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

.algo-tag {
  font-size: 10px;
  background: #334155;
  color: #93c5fd;
  padding: 1px 6px;
  border-radius: 3px;
}

.algo-check-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #e5e5e5;
  cursor: pointer;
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

.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.field-col {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.field-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.field-grid-3 {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 5px;
}

.algo-mini-select {
  background: #1a1a1a;
  color: #f0f0f0;
  border: 1px solid #484848;
  border-radius: 3px;
  font-size: 11px;
  padding: 2px 5px;
  max-width: 175px;
}

.algo-num-input,
.algo-text-input,
.algo-textarea {
  width: 100%;
  background: #1a1a1a;
  color: #f3f4f6;
  border: 1px solid #484848;
  border-radius: 3px;
  font-size: 11px;
  padding: 2px 5px;
  font-family: monospace;
}

.algo-textarea {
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
</style>
