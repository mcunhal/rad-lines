<template>
  <div class="param-grid-controls">
    <toggle label="Enable Parameter Grid" v-model="grid.enabled" />

    <template v-if="grid.enabled">
      <!-- Column (X-Axis) Parameter -->
      <select-field
        label="Columns Variable (X)"
        :value="grid.colParam"
        :options="colParamOptions"
        @input="onColParamChange"
      />

      <div class="sidebar-control axis-box">
        <div class="axis-mode-row">
          <span class="axis-label">Column Values</span>
          <div class="axis-mode-tabs" v-if="colDef && colDef.kind !== 'string'">
            <button type="button" class="tab-btn" :class="{ active: grid.colMode === 'range' }" @click="grid.colMode = 'range'">Range</button>
            <button type="button" class="tab-btn" :class="{ active: grid.colMode === 'list' }" @click="grid.colMode = 'list'">List</button>
          </div>
        </div>

        <template v-if="colDef && colDef.kind !== 'string' && grid.colMode === 'range'">
          <div class="axis-inputs-3">
            <label><span>Start</span><input type="number" step="any" v-model.number="grid.colStart" /></label>
            <label><span>End</span><input type="number" step="any" v-model.number="grid.colEnd" /></label>
            <label><span>Count</span><input type="number" min="1" max="20" step="1" v-model.number="grid.colCount" /></label>
          </div>
        </template>
        <template v-else>
          <input
            type="text"
            class="axis-list-input"
            v-model="grid.colList"
            placeholder="Comma-separated values, e.g. 3, 5, 7, 10"
          />
        </template>
        <div class="axis-preview">→ [{{ colValuesPreview }}]</div>
      </div>

      <!-- Row (Y-Axis) Parameter -->
      <select-field
        label="Rows Variable (Y)"
        :value="grid.rowParam"
        :options="rowParamOptions"
        @input="onRowParamChange"
      />

      <div v-if="rowDef" class="sidebar-control axis-box">
        <div class="axis-mode-row">
          <span class="axis-label">Row Values</span>
          <div class="axis-mode-tabs" v-if="rowDef.kind !== 'string'">
            <button type="button" class="tab-btn" :class="{ active: grid.rowMode === 'range' }" @click="grid.rowMode = 'range'">Range</button>
            <button type="button" class="tab-btn" :class="{ active: grid.rowMode === 'list' }" @click="grid.rowMode = 'list'">List</button>
          </div>
        </div>

        <template v-if="rowDef.kind !== 'string' && grid.rowMode === 'range'">
          <div class="axis-inputs-3">
            <label><span>Start</span><input type="number" step="any" v-model.number="grid.rowStart" /></label>
            <label><span>End</span><input type="number" step="any" v-model.number="grid.rowEnd" /></label>
            <label><span>Count</span><input type="number" min="1" max="20" step="1" v-model.number="grid.rowCount" /></label>
          </div>
        </template>
        <template v-else>
          <input
            type="text"
            class="axis-list-input"
            v-model="grid.rowList"
            placeholder="Comma-separated values"
          />
        </template>
        <div class="axis-preview">→ [{{ rowValuesPreview }}]</div>
      </div>

      <!-- Layout controls -->
      <slider label="Outer Margin" unit="cm" :min="0.2" :max="6" :step="0.1" v-model.number="grid.marginCm" />
      <slider label="Cell Gap" unit="cm" :min="0" :max="3" :step="0.1" v-model.number="grid.gapCm" />
      <toggle label="Plot Cell Frames" v-model="grid.showFrames" />
      <toggle label="Show Axis Labels (Visual)" v-model="grid.showLabels" />
    </template>
  </div>
</template>

<script>
import Toggle from './Toggle.vue';
import SelectField from './SelectField.vue';
import Slider from './Slider.vue';
import { getSweepableParameters, resolveAxisValues } from '../lib/parameterGrid';

export default {
  name: 'ParameterGridControls',
  components: { Toggle, SelectField, Slider },
  props: {
    algorithm: { type: String, default: 'rad-lines' },
    grid: { type: Object, required: true },
  },
  computed: {
    sweepable() {
      return getSweepableParameters(this.algorithm);
    },
    colParamOptions() {
      return this.sweepable.map((p) => ({ value: p.key, text: p.label }));
    },
    rowParamOptions() {
      return [
        { value: 'none', text: 'None (1D auto-wrapped grid)' },
        ...this.sweepable.map((p) => ({ value: p.key, text: p.label })),
      ];
    },
    colDef() {
      return this.sweepable.find((p) => p.key === this.grid.colParam) || this.sweepable[0];
    },
    rowDef() {
      if (!this.grid.rowParam || this.grid.rowParam === 'none') return null;
      return this.sweepable.find((p) => p.key === this.grid.rowParam) || null;
    },
    colValuesPreview() {
      return resolveAxisValues(this.colDef, {
        mode: this.grid.colMode,
        start: this.grid.colStart,
        end: this.grid.colEnd,
        count: this.grid.colCount,
        list: this.grid.colList,
      }).join(', ');
    },
    rowValuesPreview() {
      if (!this.rowDef) return '';
      return resolveAxisValues(this.rowDef, {
        mode: this.grid.rowMode,
        start: this.grid.rowStart,
        end: this.grid.rowEnd,
        count: this.grid.rowCount,
        list: this.grid.rowList,
      }).join(', ');
    },
  },
  watch: {
    algorithm: {
      immediate: true,
      handler() {
        const list = this.sweepable;
        if (!list.length) return;
        if (!list.some((p) => p.key === this.grid.colParam)) {
          this.onColParamChange(list[0].key);
        }
        if (this.grid.rowParam !== 'none' && !list.some((p) => p.key === this.grid.rowParam)) {
          this.grid.rowParam = 'none';
        }
      },
    },
  },
  methods: {
    onColParamChange(key) {
      this.grid.colParam = key;
      const def = this.sweepable.find((p) => p.key === key);
      if (!def) return;
      if (def.kind === 'string') {
        this.grid.colMode = 'list';
        this.grid.colList = def.defaultList || '';
      } else {
        this.grid.colStart = def.defaultStart ?? 1;
        this.grid.colEnd = def.defaultEnd ?? 5;
        this.grid.colCount = def.defaultCount ?? 4;
        const vals = resolveAxisValues(def, {
          mode: 'range',
          start: this.grid.colStart,
          end: this.grid.colEnd,
          count: this.grid.colCount,
        });
        this.grid.colList = vals.join(', ');
      }
    },
    onRowParamChange(key) {
      this.grid.rowParam = key;
      if (key === 'none') return;
      const def = this.sweepable.find((p) => p.key === key);
      if (!def) return;
      if (def.kind === 'string') {
        this.grid.rowMode = 'list';
        this.grid.rowList = def.defaultList || '';
      } else {
        this.grid.rowStart = def.defaultStart ?? 1;
        this.grid.rowEnd = def.defaultEnd ?? 5;
        this.grid.rowCount = Math.min(3, def.defaultCount ?? 3);
        const vals = resolveAxisValues(def, {
          mode: 'range',
          start: this.grid.rowStart,
          end: this.grid.rowEnd,
          count: this.grid.rowCount,
        });
        this.grid.rowList = vals.join(', ');
      }
    },
  },
};
</script>

<style scoped lang="scss">
.axis-box {
  padding-top: 6px;
  padding-bottom: 8px;
}

.axis-mode-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 5px;
}

.axis-label {
  font-size: 11px;
  color: #cfcfcf;
  font-weight: 600;
}

.axis-mode-tabs {
  display: flex;
  background: #202020;
  border: 1px solid #454545;
  border-radius: 3px;
  overflow: hidden;
}

.tab-btn {
  background: transparent;
  color: #aaa;
  border: none;
  font-size: 10px;
  padding: 1px 7px;
  cursor: pointer;
  &.active {
    background: #1c76e1;
    color: #fff;
  }
}

.axis-inputs-3 {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 5px;
  label {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    span {
      font-size: 10px;
      color: #a3a3a3;
    }
    input {
      width: 100%;
      background: #1a1a1a;
      color: #f3f4f6;
      border: 1px solid #484848;
      border-radius: 3px;
      font-size: 11px;
      padding: 2px 5px;
      font-family: monospace;
    }
  }
}

.axis-list-input {
  width: 100%;
  background: #1a1a1a;
  color: #f3f4f6;
  border: 1px solid #484848;
  border-radius: 3px;
  font-size: 11px;
  padding: 3px 6px;
  font-family: monospace;
}

.axis-preview {
  margin-top: 4px;
  font-size: 10px;
  color: #93c5fd;
  font-family: monospace;
  word-break: break-word;
}
</style>
