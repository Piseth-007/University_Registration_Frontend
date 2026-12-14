<script setup lang="ts">
export interface ModalTransitionProps {
  openDuration?: string
  closeDuration?: string
  openEasing?: string
  closeEasing?: string
  scale?: number | string
  distance?: string
  blur?: string
}

const props = defineProps<ModalTransitionProps>()

function applyTokens(el: Element) {
  if (!(el instanceof HTMLElement)) return
  if (props.openDuration) el.style.setProperty('--modal-open-dur', props.openDuration)
  if (props.closeDuration) el.style.setProperty('--modal-close-dur', props.closeDuration)
  if (props.openEasing) el.style.setProperty('--modal-open-ease', props.openEasing)
  if (props.closeEasing) el.style.setProperty('--modal-close-ease', props.closeEasing)
  if (props.scale !== undefined) el.style.setProperty('--modal-scale', String(props.scale))
  if (props.distance) el.style.setProperty('--modal-distance', props.distance)
  if (props.blur) el.style.setProperty('--modal-blur', props.blur)
}
</script>

<template>
  <Transition
    name="t-modal"
    @before-enter="applyTokens"
    @before-leave="applyTokens"
  >
    <slot />
  </Transition>
</template>
