<script setup lang="ts">
defineProps<{
  visible: boolean
  message: string
  secondsLeft: number
  totalSeconds: number
}>()

const emit = defineEmits<{
  (e: 'undo'): void
  (e: 'dismiss'): void
}>()
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-y-3 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="translate-y-0 opacity-100"
    leave-to-class="translate-y-2 opacity-0"
  >
    <div
      v-if="visible"
      role="status"
      aria-live="polite"
      class="fixed bottom-5 right-5 z-50 w-[min(420px,calc(100vw-2rem))] bg-[#1F2937] text-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden"
    >
      <div class="px-4 py-3.5 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-7 h-7 rounded-lg bg-[#FEF2F2]/15 text-[#FCA5A5] flex items-center justify-center shrink-0">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
            </svg>
          </span>
          <div class="min-w-0">
            <p class="text-[13px] font-medium text-white truncate">{{ message }}</p>
            <p class="text-[11px] text-white/65">
              Permanent in {{ secondsLeft }}s
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-[#1F2937] bg-white hover:bg-[#F3F4F6] rounded-lg transition-colors cursor-pointer"
            @click="emit('undo')"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 7v6h6" />
              <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
            </svg>
            <span>Undo</span>
          </button>
          <button
            type="button"
            class="p-1.5 text-white/65 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Dismiss toast"
            @click="emit('dismiss')"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Countdown Progress Bar -->
      <div class="h-1 bg-white/10 w-full">
        <div
          class="h-full bg-[#F87171] transition-all duration-1000 ease-linear"
          :style="{ width: `${Math.max(0, Math.min(100, (secondsLeft / Math.max(1, totalSeconds)) * 100))}%` }"
        ></div>
      </div>
    </div>
  </Transition>
</template>
