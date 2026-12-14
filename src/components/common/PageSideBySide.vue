<script setup lang="ts">
import { computed } from 'vue'

export interface PageSideBySideProps {
  direction?: 'forward' | 'backward'
  mode?: 'out-in' | 'in-out' | 'default'
  duration?: string
  easing?: string
  distance?: string
  blur?: string
  scale?: number | string
}

const props = withDefaults(defineProps<PageSideBySideProps>(), {
  direction: 'forward',
  mode: 'out-in',
})

const transitionName = computed(() =>
  props.direction === 'backward' ? 't-page-side-backward' : 't-page-side-forward',
)

const stageStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  if (props.duration) style['--page-dur'] = props.duration
  if (props.easing) style['--page-ease'] = props.easing
  if (props.distance) style['--page-distance'] = props.distance
  if (props.blur) style['--page-blur'] = props.blur
  if (props.scale !== undefined) style['--page-scale'] = String(props.scale)
  return style
})
</script>

<template>
  <div class="t-page-stage" :style="stageStyle">
    <Transition :name="transitionName" :mode="mode">
      <slot />
    </Transition>
  </div>
</template>
