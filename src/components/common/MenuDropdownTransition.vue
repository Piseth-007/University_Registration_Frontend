<script setup lang="ts">
export interface MenuDropdownTransitionProps {
  /** Transform origin anchored to the trigger edge (e.g., 'top right', 'top left'). */
  origin?: string
  openDuration?: string
  closeDuration?: string
  openEasing?: string
  closeEasing?: string
  distance?: string
  blur?: string
  preScale?: number | string
  closingScale?: number | string
}

const props = withDefaults(defineProps<MenuDropdownTransitionProps>(), {
  origin: 'top right',
})

function applyTokens(el: Element) {
  if (!(el instanceof HTMLElement)) return
  el.style.setProperty('--dropdown-origin', props.origin)
  if (props.openDuration) el.style.setProperty('--dropdown-open-dur', props.openDuration)
  if (props.closeDuration) el.style.setProperty('--dropdown-close-dur', props.closeDuration)
  if (props.openEasing) el.style.setProperty('--dropdown-open-ease', props.openEasing)
  if (props.closeEasing) el.style.setProperty('--dropdown-close-ease', props.closeEasing)
  if (props.distance) el.style.setProperty('--dropdown-distance', props.distance)
  if (props.blur) el.style.setProperty('--dropdown-blur', props.blur)
  if (props.preScale !== undefined) el.style.setProperty('--dropdown-pre-scale', String(props.preScale))
  if (props.closingScale !== undefined) {
    el.style.setProperty('--dropdown-closing-scale', String(props.closingScale))
  }
}
</script>

<template>
  <Transition
    name="t-dropdown"
    @before-enter="applyTokens"
    @before-leave="applyTokens"
  >
    <slot />
  </Transition>
</template>
