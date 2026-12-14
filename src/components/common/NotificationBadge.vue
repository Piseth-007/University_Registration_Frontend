<script setup lang="ts">
export interface NotificationBadgeProps {
  duration?: string
  exitDuration?: string
  easing?: string
  exitEasing?: string
  distanceX?: string
  distanceY?: string
  blur?: string
  scale?: number | string
  appear?: boolean
  mode?: 'out-in' | 'in-out' | 'default'
}

const props = withDefaults(defineProps<NotificationBadgeProps>(), {
  appear: true,
})

function applyTokens(el: Element) {
  if (!(el instanceof HTMLElement)) return
  if (props.duration) el.style.setProperty('--badge-dur', props.duration)
  if (props.exitDuration) el.style.setProperty('--badge-exit-dur', props.exitDuration)
  if (props.easing) el.style.setProperty('--badge-ease', props.easing)
  if (props.exitEasing) el.style.setProperty('--badge-exit-ease', props.exitEasing)
  if (props.distanceX) el.style.setProperty('--badge-distance-x', props.distanceX)
  if (props.distanceY) el.style.setProperty('--badge-distance-y', props.distanceY)
  if (props.blur) el.style.setProperty('--badge-blur', props.blur)
  if (props.scale !== undefined) el.style.setProperty('--badge-scale', String(props.scale))
}
</script>

<template>
  <Transition
    name="t-badge"
    :appear="appear"
    :mode="mode"
    @before-enter="applyTokens"
    @before-leave="applyTokens"
  >
    <slot />
  </Transition>
</template>
