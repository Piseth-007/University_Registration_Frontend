<script setup lang="ts">
import { computed } from 'vue'

export interface SkeletonRevealProps {
  loading: boolean
  /**
   * 'swap': conditional v-if/v-else transition (safe when content reads async data).
   * 'stack': grid-area 1/1 overlay for simultaneous zero-CLS cross-fade + cross-blur.
   */
  mode?: 'swap' | 'stack'
  pulseDuration?: string
  pulseMin?: number | string
  revealDuration?: string
  revealEasing?: string
  distance?: string
  blur?: string
  scale?: number | string
  skeletonClass?: string
  contentClass?: string
  ariaLabel?: string
}

const props = withDefaults(defineProps<SkeletonRevealProps>(), {
  mode: 'swap',
  ariaLabel: 'Loading content',
})

const tokenStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  if (props.pulseDuration) style['--pulse-dur'] = props.pulseDuration
  if (props.pulseMin !== undefined) style['--pulse-min'] = String(props.pulseMin)
  if (props.revealDuration) style['--reveal-dur'] = props.revealDuration
  if (props.revealEasing) style['--reveal-ease'] = props.revealEasing
  if (props.distance) style['--reveal-distance'] = props.distance
  if (props.blur) style['--reveal-blur'] = props.blur
  if (props.scale !== undefined) style['--reveal-scale'] = String(props.scale)
  return style
})
</script>

<template>
  <!-- Zero-CLS stacked cross-fade + cross-blur -->
  <div
    v-if="mode === 'stack'"
    class="t-skel-wrap"
    :data-state="loading ? 'loading' : 'loaded'"
    :aria-busy="loading"
    :style="tokenStyle"
  >
    <div
      class="t-skel"
      :class="[skeletonClass, { 'is-pulsing': loading }]"
      role="status"
      :aria-label="loading ? ariaLabel : undefined"
      :aria-hidden="!loading"
    >
      <slot name="skeleton" />
    </div>

    <div
      class="t-content"
      :class="[contentClass, { 'is-revealed': !loading }]"
      :aria-hidden="loading"
    >
      <slot />
    </div>
  </div>

  <!-- Conditional swap with immediate mount + cross-blur reveal (no out-in leave blocking) -->
  <div v-else :aria-busy="loading" :style="tokenStyle">
    <div
      v-if="loading"
      class="t-skel is-pulsing"
      :class="skeletonClass"
      role="status"
      :aria-label="ariaLabel"
    >
      <slot name="skeleton" />
    </div>

    <div
      v-else
      class="t-content is-revealed is-swap-revealed"
      :class="contentClass"
    >
      <slot />
    </div>
  </div>
</template>
