<template>
  <div class="pen-manager">
    <!-- Quick presets -->
    <div class="sidebar-control pen-section">
      <div class="pen-row-header">
        <span class="pen-section-title">Quick Palettes</span>
      </div>
      <div class="preset-chips">
        <button type="button" class="chip-btn" @click="applyPreset('single')">1 Pen</button>
        <button type="button" class="chip-btn" @click="applyPreset('twoTone')">2-Pen B/R</button>
        <button type="button" class="chip-btn" @click="applyPreset('cmy')">3-Pen CMY</button>
        <button type="button" class="chip-btn" @click="applyPreset('technical')">3-Pen Tech</button>
      </div>
    </div>

    <!-- Assignment mode (shown whenever > 1 pen, or always so user sees capability) -->
    <div class="sidebar-control pen-section">
      <label class="pen-label">Pen Switching Mode</label>
      <select
        class="custom-select custom-select-sm custom-select-input"
        :value="penMode"
        @change="$emit('update:penMode', $event.target.value)"
      >
        <option v-for="opt in modeOptions" :key="opt.value" :value="opt.value">
          {{ opt.text }}
        </option>
      </select>

      <div v-if="penMode === 'cycle'" class="mt-2 d-flex align-items-center justify-content-between">
        <span class="pen-sub-label">Switch every K iterations</span>
        <input
          type="number"
          class="pen-num-input"
          min="1"
          max="100"
          :value="penStep"
          @input="onStepInput"
        />
      </div>

      <div v-if="penMode === 'formula'" class="mt-2">
        <div class="d-flex align-items-center justify-content-between mb-1">
          <span class="pen-sub-label">Pen Formula (1 .. {{ pens.length }})</span>
          <a href="#" class="pen-reset-link" @click.prevent="$emit('reset-pen-formula')">reset</a>
        </div>
        <input
          type="text"
          class="control-text-input pen-formula-input"
          :class="{ 'has-error': !!penFormulaError }"
          :value="penFormula"
          placeholder="mod(i, p) + 1"
          @input="$emit('update:penFormula', $event.target.value)"
        />
        <div v-if="penFormulaError" class="pen-error">{{ penFormulaError }}</div>
        <div class="pen-hint">Variables: <code>i</code>, <code>n</code>, <code>t</code>, <code>p</code> (pen count). E.g. <code>mod(floor(i/3), p) + 1</code></div>
      </div>

      <div v-if="penMode === 'ranges'" class="pen-hint mt-1">
        Assign iterations per pen below (e.g. <code>0-9, 15-20</code> or <code>*</code>).
      </div>
    </div>

    <!-- Pen List -->
    <div class="sidebar-control pen-list-section">
      <div class="pen-row-header mb-2">
        <span class="pen-section-title">Pens &amp; Plotter Layers ({{ pens.length }})</span>
        <button type="button" class="btn-add-pen" @click="addPen">+ Add Pen</button>
      </div>

      <div
        v-for="(pen, idx) in pens"
        :key="pen.id"
        class="pen-card"
        :class="{ 'pen-hidden': pen.visible === false }"
      >
        <div class="pen-card-top">
          <span class="layer-badge" :style="{ backgroundColor: pen.color }">L{{ idx + 1 }}</span>

          <input
            type="color"
            class="pen-color-swatch"
            :value="normalizeHex(pen.color)"
            @input="updatePen(idx, 'color', $event.target.value)"
            title="Pen ink color"
          />

          <input
            type="text"
            class="pen-name-input"
            :value="pen.name"
            @input="updatePen(idx, 'name', $event.target.value)"
            placeholder="Pen name"
          />

          <button
            type="button"
            class="pen-icon-btn"
            :title="pen.visible === false ? 'Show layer' : 'Hide layer'"
            @click="updatePen(idx, 'visible', pen.visible === false)"
          >
            {{ pen.visible === false ? '○' : '●' }}
          </button>

          <button
            type="button"
            class="pen-icon-btn"
            title="Download only this pen layer as SVG"
            :disabled="!penCounts[idx]"
            @click="$emit('download-layer', idx)"
          >
            ↓
          </button>

          <button
            type="button"
            class="pen-icon-btn pen-remove-btn"
            title="Remove pen"
            :disabled="pens.length <= 1"
            @click="removePen(idx)"
          >
            ×
          </button>
        </div>

        <div class="pen-card-bottom">
          <div class="pen-width-group">
            <span class="pen-mini-label">Nib (mm)</span>
            <input
              type="number"
              class="pen-num-input"
              step="0.05"
              min="0.05"
              max="20"
              :value="pen.widthMm"
              @input="onWidthInput(idx, $event)"
            />
            <div class="nib-pills">
              <button
                v-for="mm in quickWidths"
                :key="mm"
                type="button"
                class="nib-pill"
                :class="{ active: Math.abs(pen.widthMm - mm) < 0.01 }"
                @click="updatePen(idx, 'widthMm', mm)"
              >{{ mm }}</button>
            </div>
          </div>
          <span class="pen-count-badge">{{ penCounts[idx] || 0 }} paths</span>
        </div>

        <div v-if="penMode === 'ranges'" class="pen-range-row">
          <span class="pen-mini-label">Iters:</span>
          <input
            type="text"
            class="pen-range-input"
            :value="pen.range"
            placeholder="e.g. 0-9, 15-20"
            @input="updatePen(idx, 'range', $event.target.value)"
          />
        </div>
      </div>

      <div class="pen-hint mt-2">
        Each pen exports to its own <code>inkscape:groupmode="layer"</code> for AxiDraw / Inkscape / vpype plotting.
      </div>
    </div>
  </div>
</template>

<script>
import {
  createPen,
  PEN_MODE_OPTIONS,
  PEN_PALETTE_PRESETS,
} from '../lib/pens';

const DEFAULT_ADD_COLORS = ['#d9381e', '#1d4ed8', '#059669', '#9333ea', '#d97706', '#0891b2'];

export default {
  name: 'PenManager',
  props: {
    pens: { type: Array, required: true },
    penMode: { type: String, default: 'cycle' },
    penStep: { type: Number, default: 1 },
    penFormula: { type: String, default: 'mod(i, p) + 1' },
    penFormulaError: { type: String, default: '' },
    penCounts: { type: Array, default: () => [] },
    quantity: { type: Number, default: 25 },
  },
  data() {
    return {
      modeOptions: PEN_MODE_OPTIONS,
      quickWidths: [0.2, 0.4, 0.8, 1.2],
    };
  },
  methods: {
    normalizeHex(color) {
      if (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color)) {
        return color;
      }
      if (typeof color === 'string' && /^#[0-9a-fA-F]{8}$/.test(color)) {
        return color.slice(0, 7);
      }
      return '#000000';
    },
    updatePen(idx, field, value) {
      const updated = this.pens.map((p, i) => (i === idx ? { ...p, [field]: value } : p));
      this.$emit('update:pens', updated);
    },
    onWidthInput(idx, event) {
      const val = parseFloat(event.target.value);
      if (Number.isFinite(val) && val > 0) {
        this.updatePen(idx, 'widthMm', val);
      }
    },
    onStepInput(event) {
      const val = parseInt(event.target.value, 10);
      if (Number.isFinite(val) && val >= 1) {
        this.$emit('update:penStep', val);
      }
    },
    addPen() {
      const idx = this.pens.length;
      const color = DEFAULT_ADD_COLORS[(idx - 1) % DEFAULT_ADD_COLORS.length] || '#d9381e';
      const newPen = createPen({
        name: `Pen ${idx + 1}`,
        color,
        widthMm: 0.4,
        range: '',
      });
      this.$emit('update:pens', [...this.pens, newPen]);
    },
    removePen(idx) {
      if (this.pens.length <= 1) return;
      const updated = this.pens.filter((_, i) => i !== idx);
      this.$emit('update:pens', updated);
    },
    applyPreset(key) {
      const template = PEN_PALETTE_PRESETS[key];
      if (!template) return;
      const q = Math.max(1, this.quantity);
      const count = template.length;
      const cloned = template.map((p, idx) => {
        const start = Math.floor((idx * q) / count);
        const end = Math.max(start, Math.floor(((idx + 1) * q) / count) - 1);
        return { ...p, id: `pen-preset-${key}-${idx + 1}`, range: `${start}-${end}` };
      });
      this.$emit('update:pens', cloned);
    },
  },
};
</script>

<style scoped lang="scss">
.pen-manager {
  color: #e0e0e0;
}

.pen-section,
.pen-list-section {
  padding-top: 8px;
  padding-bottom: 10px;
}

.pen-row-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.pen-section-title,
.pen-label {
  font-size: 12px;
  font-weight: 600;
  color: #cfcfcf;
  margin-bottom: 4px;
  display: block;
}

.pen-sub-label {
  font-size: 11px;
  color: #bdbdbd;
}

.pen-mini-label {
  font-size: 10px;
  color: #a6a6a6;
  margin-right: 4px;
}

.preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.chip-btn {
  background: #3a3a3a;
  color: #e5e5e5;
  border: 1px solid #555;
  border-radius: 3px;
  font-size: 11px;
  padding: 2px 6px;
  cursor: pointer;
  &:hover {
    background: #4b4b4b;
    border-color: #777;
  }
}

.btn-add-pen {
  background: #1c76e1;
  color: #fff;
  border: none;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  cursor: pointer;
  &:hover {
    background: #1560c4;
  }
}

.pen-card {
  background: #242424;
  border: 1px solid #3f3f3f;
  border-radius: 4px;
  padding: 6px;
  margin-bottom: 6px;
  &.pen-hidden {
    opacity: 0.5;
  }
}

.pen-card-top {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 5px;
}

.layer-badge {
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
  padding: 1px 5px;
  border-radius: 3px;
  min-width: 24px;
  text-align: center;
}

.pen-color-swatch {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid #666;
  border-radius: 3px;
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
}

.pen-name-input {
  flex: 1;
  min-width: 0;
  background: #1a1a1a;
  color: #f0f0f0;
  border: 1px solid #444;
  border-radius: 3px;
  font-size: 11px;
  padding: 2px 5px;
}

.pen-icon-btn {
  background: #333;
  color: #ddd;
  border: 1px solid #4a4a4a;
  border-radius: 3px;
  width: 22px;
  height: 22px;
  font-size: 12px;
  line-height: 1;
  padding: 0;
  cursor: pointer;
  flex-shrink: 0;
  &:hover:not(:disabled) {
    background: #484848;
    color: #fff;
  }
  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
}

.pen-remove-btn:hover:not(:disabled) {
  background: #b91c1c;
  border-color: #dc2626;
}

.pen-card-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.pen-width-group {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-wrap: wrap;
}

.pen-num-input {
  width: 50px;
  background: #1a1a1a;
  color: #f0f0f0;
  border: 1px solid #444;
  border-radius: 3px;
  font-size: 11px;
  padding: 1px 4px;
  text-align: right;
}

.nib-pills {
  display: flex;
  gap: 2px;
}

.nib-pill {
  background: #2f2f2f;
  color: #bbb;
  border: 1px solid #444;
  border-radius: 2px;
  font-size: 10px;
  padding: 0 3px;
  cursor: pointer;
  &.active {
    background: #1c76e1;
    color: #fff;
    border-color: #1c76e1;
  }
}

.pen-count-badge {
  font-size: 10px;
  color: #9ca3af;
  white-space: nowrap;
}

.pen-range-row {
  display: flex;
  align-items: center;
  margin-top: 5px;
  gap: 4px;
}

.pen-range-input {
  flex: 1;
  background: #1a1a1a;
  color: #f0f0f0;
  border: 1px solid #444;
  border-radius: 3px;
  font-size: 11px;
  padding: 2px 5px;
  font-family: monospace;
}

.pen-formula-input {
  width: 100%;
  font-family: monospace;
  font-size: 12px;
  &.has-error {
    border-color: #ef4444 !important;
  }
}

.pen-reset-link {
  font-size: 11px;
  color: #60a5fa;
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
}

.pen-error {
  margin-top: 3px;
  font-size: 11px;
  color: #fca5a5;
}

.pen-hint {
  font-size: 10px;
  color: #9ca3af;
  line-height: 1.35;
  margin-top: 4px;
  code {
    color: #f3c65f;
  }
}
</style>
