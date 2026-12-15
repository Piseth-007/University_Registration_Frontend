<script setup lang="ts">
import { computed } from 'vue'

export type PageSlideDirection = 'forward' | 'backward' | 'none'

export interface PageSideBySideTransitionProps {
  /** 'forward' slides right-to-left (list -> detail); 'backward' reverses; 'none' disables animation. */
  direction?: PageSlideDirection
  duration?: string
  easing?: string
  distance?: string
  blur?: string
  scale?: number | string
}

const props = withDefaults(defineProps<PageSideBySideTransitionProps>(), {
  direction: 'forward',
})

const transitionName = computed<string>(() => {
  if (props.direction === 'forward') return 't-page-forward'
  if (props.direction === 'backward') return 't-page-backward'
  return ''
})

const stageStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  if (props.duration) style['--page-slide-dur'] = props.duration
  if (props.easing) style['--page-slide-ease'] = props.easing
  if (props.distance) style['--page-slide-distance'] = props.distance
  if (props.blur) style['--page-slide-blur'] = props.blur
  if (props.scale !== undefined) style['--page-slide-scale'] = String(props.scale)
  return style
})
</script>

<template>
  <div class="t-page-stage" :style="stageStyle">
    <Transition :name="transitionName" :css="direction !== 'none'">
      <slot />
    </Transition>
  </div>
</template>
