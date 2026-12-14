<script setup lang="ts">
import ModalTransition from '../common/ModalTransition.vue'
defineProps<{
  open: boolean
  title: string
  description: string
  itemLabel?: string
  confirmLabel?: string
  isProcessing?: boolean
}>()

const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'confirm'): void
}>()
</script>

<template>
  <ModalTransition>
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4"
      role="alertdialog"
      aria-modal="true"
      :aria-label="title"
      @click.self="emit('cancel')"
    >
      <div class="t-modal-panel bg-white border border-[#E2E4E9] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
      <div class="p-5 flex items-start gap-3.5">
        <span class="w-10 h-10 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-center shrink-0 mt-0.5">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
        </span>
        <div class="min-w-0 flex-1">
          <h3 class="text-[16px] font-bold text-[#252525]">{{ title }}</h3>
          <p class="text-[13px] text-[#555555] mt-1 leading-relaxed">
            {{ description }}
          </p>
          <div
            v-if="itemLabel"
            class="mt-3 px-3 py-2 rounded-xl bg-[#F9FAFB] border border-[#EBECEF] text-[12.5px] font-semibold text-[#252525] truncate"
          >
            {{ itemLabel }}
          </div>
        </div>
      </div>

      <div class="px-5 py-3.5 bg-[#FAFAFB] border-t border-[#EBECEF] flex items-center justify-end gap-2.5">
        <button
          type="button"
          :disabled="isProcessing"
          class="px-4 py-2 text-[13px] font-semibold text-[#252525] bg-white border border-[#D1D5DB] hover:bg-[#F5F6F8] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
          @click="emit('cancel')"
        >
          Cancel
        </button>
        <button
          type="button"
          :disabled="isProcessing"
          class="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-xl shadow-xs transition-colors cursor-pointer"
          @click="emit('confirm')"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 6h18" />
            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
          </svg>
          <span>{{ confirmLabel || 'Confirm Delete' }}</span>
        </button>
      </div>
      </div>
    </div>
  </ModalTransition>
</template>
