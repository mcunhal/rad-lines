<template>
  <div class="sidebar-control">
    <div class="control-header">
      <div>
        <svgicon v-if="leftIcon" :name="leftIcon.icon" :width="leftIcon.width" :height="leftIcon.height" color="#FFFFFF" :fill="false"></svgicon>
      </div>
      <div class="control-label">
        <div class="control-output">
          <input :disabled="disabled" type="number" :step="step" :min="min" :max="hardMax !== null ? hardMax : undefined" :value="value" @change="onTextChange">
        </div>{{ label }}<span v-if="unit" class="ml-1 text-muted">({{ unit }})</span>
      </div>
      <div>
        <svgicon v-if="rightIcon" :name="rightIcon.icon" :width="rightIcon.width" :height="rightIcon.height" color="#FFFFFF" :fill="false"></svgicon>
      </div>
    </div>
    <input :disabled="disabled" class="custom-range" type="range" :min="min" :max="max" :step="step" :value="value" @input="onInput">
  </div>
</template>

<script>
import '@/icons'

export default {
  name: 'Slider',
  props: {
    disabled: {
      type: Boolean,
      default: false
    },
    leftIcon: {
      type: Object
    },
    rightIcon: {
      type: Object
    },
    min: {
      type: Number,
      default: 0
    },
    max: {
      type: Number,
      default: 100
    },
    hardMax: {
      type: Number,
      default: null
    },
    unit: {
      type: String,
      default: ''
    },
    step: {
      type: Number,
      default: 1
    },
    label: {
      type: String,
      default: 'Label'
    },
    value: {
      type: Number,
      default: 50
    }
  },
  methods: {
    onInput ($event) {
      const num = parseFloat($event.target.value)
      if (!Number.isFinite(num)) {
        this.$emit('input', this.min)
        return
      }
      const clamped = Math.max(this.min, num)
      this.$emit('input', clamped)
    },
    onTextChange ($event) {
      const num = parseFloat($event.target.value)
      if (!Number.isFinite(num)) {
        this.$emit('input', this.min)
        return
      }
      let clamped = Math.max(this.min, num)
      if (this.hardMax !== null) {
        clamped = Math.min(this.hardMax, clamped)
      }
      this.$emit('input', clamped)
    }
  }
}
</script>

<style scoped>
.control-output input {
  width: 62px;
}
</style>
