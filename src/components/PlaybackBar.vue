<template>
  <div class="playback-bar">
    <!-- Row 1: Step-by-step transport + Animation export -->
    <div class="bar-group transport-group">
      <button type="button" class="tb-btn" title="Jump to step 1" @click="$emit('step-first')">|&lt;</button>
      <button type="button" class="tb-btn" title="Previous iteration (Left arrow)" @click="$emit('step-prev')">&lt;</button>
      <button
        type="button"
        class="tb-btn tb-btn-play"
        :class="{ playing: isPlaying }"
        title="Play / Pause step-by-step (Space)"
        @click="$emit('toggle-play')"
      >{{ isPlaying ? '❚❚ Pause' : '▶ Play' }}</button>
      <button type="button" class="tb-btn" title="Next iteration (Right arrow)" @click="$emit('step-next')">&gt;</button>
      <button type="button" class="tb-btn" title="Show all iterations" @click="$emit('step-last')">&gt;|</button>

      <input
        type="range"
        class="step-scrubber"
        min="0"
        :max="quantity"
        step="1"
        :value="currentStep"
        @input="$emit('update:currentStep', Number($event.target.value))"
      />
      <span class="step-readout" title="Visible iterations">
        {{ currentStep }} / {{ quantity }}
      </span>

      <select
        class="tb-select"
        title="Step display mode"
        :value="stepMode"
        @change="$emit('update:stepMode', $event.target.value)"
      >
        <option value="cumulative">Cumulative</option>
        <option value="single">Single step</option>
      </select>

      <label class="tb-check" title="Highlight the latest iteration">
        <input
          type="checkbox"
          :checked="highlightLatest"
          @change="$emit('update:highlightLatest', $event.target.checked)"
        />
        Hi-lite
      </label>

      <label class="tb-fps" title="Playback and animation export speed">
        FPS
        <input
          type="number"
          min="1"
          max="60"
          :value="fps"
          @input="onFpsInput"
        />
      </label>

      <label class="tb-check" title="Loop playback">
        <input
          type="checkbox"
          :checked="loop"
          @change="$emit('update:loop', $event.target.checked)"
        />
        Loop
      </label>
    </div>

    <!-- Row 2 / Right: Paper badge, Zoom, Grid, Formula Plots, Animation Export -->
    <div class="bar-group tools-group">
      <span class="paper-badge" title="Real physical canvas dimensions">
        {{ paperLabel }}
      </span>

      <div class="zoom-controls">
        <button
          type="button"
          class="tb-btn"
          :class="{ active: zoomMode === 'fit' }"
          @click="$emit('set-zoom-mode', 'fit')"
          title="Fit paper to viewport"
        >Fit</button>
        <button type="button" class="tb-btn" @click="$emit('zoom-out')" title="Zoom out">−</button>
        <button
          type="button"
          class="tb-btn"
          :class="{ active: zoomMode === 'manual' && Math.abs(zoomScale - 1) < 0.01 }"
          @click="$emit('set-zoom-100')"
          title="100% physical 1:1 scale (96 DPI)"
        >{{ zoomDisplayLabel }}</button>
        <button type="button" class="tb-btn" @click="$emit('zoom-in')" title="Zoom in">+</button>
      </div>

      <button
        type="button"
        class="tb-btn"
        :class="{ active: showGrid }"
        @click="$emit('update:showGrid', !showGrid)"
        title="Toggle 1 cm visual ruler grid (not exported)"
      >cm Grid</button>

      <button
        type="button"
        class="tb-btn"
        :class="{ active: showFormulaPlots }"
        @click="$emit('update:showFormulaPlots', !showFormulaPlots)"
        title="Toggle live formula plotter charts"
      >Formula Plots</button>

      <div class="export-anim-group">
        <span class="export-label">Animate:</span>
        <button
          type="button"
          class="tb-btn tb-btn-export"
          :disabled="exporting"
          @click="$emit('export-gif')"
          title="Export step-by-step animation as Animated GIF"
        >GIF</button>
        <button
          type="button"
          class="tb-btn tb-btn-export"
          :disabled="exporting"
          @click="$emit('export-webm')"
          title="Export step-by-step animation as WebM Video"
        >WebM</button>
        <button
          type="button"
          class="tb-btn tb-btn-export"
          :disabled="exporting"
          @click="$emit('export-anim-svg')"
          title="Export standalone animated SVG"
        >Anim SVG</button>
      </div>
    </div>

    <div v-if="exportStatus" class="export-progress-banner">
      {{ exportStatus }}
    </div>
  </div>
</template>

<script>
export default {
  name: 'PlaybackBar',
  props: {
    quantity: { type: Number, default: 25 },
    currentStep: { type: Number, default: 25 },
    isPlaying: { type: Boolean, default: false },
    fps: { type: Number, default: 10 },
    loop: { type: Boolean, default: true },
    stepMode: { type: String, default: 'cumulative' },
    highlightLatest: { type: Boolean, default: true },
    paperLabel: { type: String, default: '' },
    zoomMode: { type: String, default: 'fit' },
    zoomScale: { type: Number, default: 1 },
    showGrid: { type: Boolean, default: false },
    showFormulaPlots: { type: Boolean, default: true },
    exporting: { type: Boolean, default: false },
    exportStatus: { type: String, default: '' },
  },
  computed: {
    zoomDisplayLabel() {
      if (this.zoomMode === 'fit') return '1:1';
      return `${Math.round(this.zoomScale * 100)}%`;
    },
  },
  methods: {
    onFpsInput(e) {
      const val = parseInt(e.target.value, 10);
      if (Number.isFinite(val) && val >= 1 && val <= 60) {
        this.$emit('update:fps', val);
      }
    },
  },
};
</script>

<style scoped lang="scss">
.playback-bar {
  background: #252525;
  color: #e5e5e5;
  border-bottom: 1px solid #3c3c3c;
  padding: 6px 10px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
  font-size: 12px;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.bar-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  max-width: 100%;
}

.tb-btn {
  background: #363636;
  color: #e5e5e5;
  border: 1px solid #4d4d4d;
  border-radius: 3px;
  padding: 2px 7px;
  font-size: 11px;
  line-height: 1.5;
  cursor: pointer;
  white-space: nowrap;
  &:hover:not(:disabled) {
    background: #474747;
    color: #fff;
  }
  &.active {
    background: #1c76e1;
    border-color: #2c88f5;
    color: #fff;
  }
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.tb-btn-play {
  min-width: 66px;
  background: #1c76e1;
  border-color: #2c88f5;
  color: #fff;
  font-weight: 600;
  &.playing {
    background: #d97706;
    border-color: #f59e0b;
  }
}

.tb-btn-export {
  background: #2d4a3e;
  border-color: #3d6b58;
  color: #d1fae5;
  &:hover:not(:disabled) {
    background: #059669;
    border-color: #10b981;
    color: #fff;
  }
}

.step-scrubber {
  width: 110px;
  accent-color: #1c76e1;
  cursor: pointer;
}

.step-readout {
  font-family: monospace;
  font-size: 11px;
  min-width: 52px;
  text-align: center;
  background: #1b1b1b;
  border: 1px solid #3f3f3f;
  border-radius: 3px;
  padding: 1px 5px;
}

.tb-select {
  background: #1d1d1d;
  color: #e5e5e5;
  border: 1px solid #4a4a4a;
  border-radius: 3px;
  font-size: 11px;
  padding: 2px 4px;
}

.tb-check {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  color: #cbd5e1;
  margin: 0;
  cursor: pointer;
  user-select: none;
}

.tb-fps {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  color: #cbd5e1;
  margin: 0;
  input {
    width: 42px;
    background: #1d1d1d;
    color: #fff;
    border: 1px solid #4a4a4a;
    border-radius: 3px;
    font-size: 11px;
    padding: 1px 4px;
    text-align: right;
  }
}

.paper-badge {
  background: #1b1b1b;
  border: 1px solid #444;
  border-radius: 3px;
  padding: 2px 7px;
  font-size: 11px;
  font-family: monospace;
  color: #fbbf24;
}

.zoom-controls,
.export-anim-group {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.export-label {
  font-size: 11px;
  color: #9ca3af;
  margin-left: 4px;
}

.export-progress-banner {
  width: 100%;
  background: #1e3a5f;
  color: #bfdbfe;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 3px;
}
</style>
