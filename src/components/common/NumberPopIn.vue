<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

export interface NumberPopInProps {
  value: number | string | null | undefined
  /**
   * 'all': staggers every character left-to-right.
   * 'decimal': integer digits enter together; decimal point and fractional digits stagger sequentially.
   */
  staggerMode?: 'all' | 'decimal'
  direction?: 'up' | 'down'
  duration?: string
  stagger?: string
  distance?: string
  blur?: string
  scale?: number | string
  animateOnMount?: boolean
}

const props = withDefaults(defineProps<NumberPopInProps>(), {
  staggerMode: 'all',
  direction: 'up',
  animateOnMount: true,
})

const groupRef = ref<HTMLElement | null>(null)
const isAnimating = ref(props.animateOnMount)

const formattedValue = computed(() =>
  props.value === null || props.value === undefined ? '' : String(props.value),
)

const characters = computed(() => {
  const chars = Array.from(formattedValue.value)
  const decimalIdx = chars.indexOf('.')

  return chars.map((char, idx) => {
    let staggerIndex = idx
    if (props.staggerMode === 'decimal') {
      staggerIndex = decimalIdx !== -1 && idx >= decimalIdx ? idx - decimalIdx + 1 : 0
    }
    return {
      char: char === ' ' ? '\u00A0' : char,
      staggerIndex,
    }
  })
})

const groupStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {
    '--digit-dir-y': props.direction === 'down' ? '-1' : '1',
  }
  if (props.duration) style['--digit-dur'] = props.duration
  if (props.stagger) style['--digit-stagger'] = props.stagger
  if (props.distance) style['--digit-distance'] = props.distance
  if (props.blur) style['--digit-blur'] = props.blur
  if (props.scale !== undefined) style['--digit-scale'] = String(props.scale)
  return style
})

async function replayAnimation() {
  isAnimating.value = false
  await nextTick()
  // Force browser reflow so CSS keyframe animation restarts cleanly
  if (groupRef.value) {
    void groupRef.value.offsetWidth
  }
  isAnimating.value = true
}

watch(formattedValue, (nextVal, prevVal) => {
  if (nextVal !== prevVal) {
    void replayAnimation()
  }
})
</script>

<template>
  <span
    ref="groupRef"
    class="t-digit-group"
    :class="{ 'is-animating': isAnimating }"
    :style="groupStyle"
    :aria-label="formattedValue"
  >
    <span
      v-for="(item, idx) in characters"
      :key="`${idx}-${item.char}`"
      class="t-digit"
      :data-stagger="item.staggerIndex > 0 ? item.staggerIndex : undefined"
      :style="{ '--digit-index': item.staggerIndex }"
      aria-hidden="true"
    >
      {{ item.char }}
    </span>
  </span>
</template>
