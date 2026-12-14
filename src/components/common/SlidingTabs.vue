<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

export interface SlidingTabsProps {
  /** Active tab value (reactive trigger for re-measuring the indicator). */
  modelValue: string | number
  /** 'pill' fills the active tab box; 'underline' sits flush at the bottom edge. */
  variant?: 'pill' | 'underline'
  /** Underline thickness in pixels when variant="underline". */
  underlineHeight?: number
  /** Extra classes for the sliding indicator element (background, radius, shadow). */
  indicatorClass?: string
  /** Optional HTML tag for the container (e.g., 'div' or 'nav'). */
  as?: string
  /** Optional CSS motion token overrides. */
  duration?: string
  easing?: string
}

const props = withDefaults(defineProps<SlidingTabsProps>(), {
  variant: 'pill',
  underlineHeight: 2,
  indicatorClass: 'bg-white rounded-lg shadow-2xs',
  as: 'div',
})

const containerRef = ref<HTMLElement | null>(null)
const isVisible = ref(false)
const isReady = ref(false)

const indicatorMetrics = ref({
  x: 0,
  y: 0,
  w: 0,
  h: 0,
})

const containerStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  if (props.duration) style['--tabs-dur'] = props.duration
  if (props.easing) style['--tabs-ease'] = props.easing
  return style
})

const indicatorStyle = computed<Record<string, string>>(() => ({
  '--tab-x': `${indicatorMetrics.value.x}px`,
  '--tab-y': `${indicatorMetrics.value.y}px`,
  '--tab-w': `${indicatorMetrics.value.w}px`,
  '--tab-h': `${indicatorMetrics.value.h}px`,
}))

let resizeObserver: ResizeObserver | null = null
let mutationObserver: MutationObserver | null = null
let rafId: number | null = null

function measureActiveTab() {
  const container = containerRef.value
  if (!container) return

  const activeEl = container.querySelector<HTMLElement>(
    '[data-tab-active="true"], [aria-selected="true"], [aria-current="page"]',
  )
  if (!activeEl || activeEl.offsetWidth === 0) {
    isVisible.value = false
    return
  }

  const x = activeEl.offsetLeft
  const w = activeEl.offsetWidth
  const h = props.variant === 'underline' ? props.underlineHeight : activeEl.offsetHeight
  const y =
    props.variant === 'underline'
      ? activeEl.offsetTop + activeEl.offsetHeight - props.underlineHeight
      : activeEl.offsetTop

  indicatorMetrics.value = { x, y, w, h }
  isVisible.value = true

  if (!isReady.value) {
    if (rafId !== null) cancelAnimationFrame(rafId)
    rafId = requestAnimationFrame(() => {
      isReady.value = true
      rafId = null
    })
  }
}

function scheduleMeasure() {
  void nextTick(() => {
    measureActiveTab()
  })
}

watch(
  () => [props.modelValue, props.variant, props.underlineHeight],
  () => {
    scheduleMeasure()
  },
)

onMounted(() => {
  scheduleMeasure()

  const container = containerRef.value
  if (!container) return

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      measureActiveTab()
    })
    resizeObserver.observe(container)
    Array.from(container.children).forEach((child) => {
      if (child instanceof HTMLElement && !child.classList.contains('t-tabs-indicator')) {
        resizeObserver?.observe(child)
      }
    })
  }

  if (typeof MutationObserver !== 'undefined') {
    mutationObserver = new MutationObserver(() => {
      measureActiveTab()
    })
    mutationObserver.observe(container, {
      subtree: true,
      characterData: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-tab-active', 'aria-selected', 'aria-current'],
    })
  }

  if (typeof document !== 'undefined' && 'fonts' in document) {
    void (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts?.ready?.then(() => {
      measureActiveTab()
    })
  }
})

onBeforeUnmount(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
  mutationObserver?.disconnect()
})
</script>

<template>
  <component
    :is="as"
    ref="containerRef"
    class="t-tabs"
    :class="{ 'is-visible': isVisible, 'is-ready': isReady }"
    :style="containerStyle"
  >
    <span
      class="t-tabs-indicator"
      :class="indicatorClass"
      :style="indicatorStyle"
      aria-hidden="true"
    ></span>
    <slot />
  </component>
</template>
