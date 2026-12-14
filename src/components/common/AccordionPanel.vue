<script setup lang="ts">
import { computed } from 'vue'

export interface AccordionPanelProps {
  open: boolean
  panelId?: string
  contentClass?: string
  duration?: string
  easing?: string
  distance?: string
  blur?: string
  scale?: number | string
}

const props = defineProps<AccordionPanelProps>()

const rootStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  if (props.duration) style['--acc-dur'] = props.duration
  if (props.easing) style['--acc-ease'] = props.easing
  if (props.distance) style['--acc-distance'] = props.distance
  if (props.blur) style['--acc-blur'] = props.blur
  if (props.scale !== undefined) style['--acc-scale'] = String(props.scale)
  return style
})
</script>

<template>
  <div
    class="t-acc"
    :data-open="open ? 'true' : 'false'"
    :style="rootStyle"
  >
    <slot name="trigger" :open="open" />

    <div
      :id="panelId"
      class="t-acc-panel"
      :aria-hidden="!open"
    >
      <div class="t-acc-panel-inner">
        <div class="t-acc-content" :class="contentClass">
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>
