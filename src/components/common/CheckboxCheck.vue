<script setup lang="ts">
import { computed } from 'vue'

export interface CheckboxCheckProps {
  modelValue: boolean
  id?: string
  name?: string
  disabled?: boolean
  ariaLabel?: string
  size?: 'sm' | 'md' | 'lg'
  accent?: string
  boxDuration?: string
  drawDuration?: string
  delay?: string
  uncheckDuration?: string
  easing?: string
}

const props = withDefaults(defineProps<CheckboxCheckProps>(), {
  size: 'md',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const sizeMap: Record<'sm' | 'md' | 'lg', string> = {
  sm: '16px',
  md: '18px',
  lg: '20px',
}

const wrapStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {
    '--check-size': sizeMap[props.size],
  }
  if (props.accent) style['--check-accent'] = props.accent
  if (props.boxDuration) style['--check-box'] = props.boxDuration
  if (props.drawDuration) style['--check-draw'] = props.drawDuration
  if (props.delay) style['--check-delay'] = props.delay
  if (props.uncheckDuration) style['--check-uncheck'] = props.uncheckDuration
  if (props.easing) style['--check-ease'] = props.easing
  return style
})

function handleChange(event: Event) {
  const target = event.target as HTMLInputElement
  emit('update:modelValue', target.checked)
}
</script>

<template>
  <span class="t-check-wrap" :style="wrapStyle">
    <input
      :id="id"
      :name="name"
      type="checkbox"
      class="t-check-input"
      :checked="modelValue"
      :disabled="disabled"
      :aria-label="ariaLabel"
      @change="handleChange"
    />
    <span class="t-check-box" aria-hidden="true">
      <svg
        class="t-check-svg"
        viewBox="0 0 12 12"
        fill="none"
      >
        <path
          class="t-check-path"
          d="M2.25 6.25 4.85 8.85 9.75 3.35"
          pathLength="1"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </span>
  </span>
</template>
