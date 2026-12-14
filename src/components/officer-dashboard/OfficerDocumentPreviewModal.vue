<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import ModalTransition from '../common/ModalTransition.vue'
import { ApiError } from '../../services/api'
import { fetchAdminDocumentBlobApi } from '../../services/officerDocumentService'

const props = defineProps<{
  open: boolean
  documentId: number | null
  title: string
  fileName: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const isLoading = ref(false)
const errorMessage = ref('')
const objectUrl = ref<string | null>(null)
const contentType = ref('')

function revokeUrl() {
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value)
    objectUrl.value = null
  }
}

async function loadDocument(docId: number) {
  revokeUrl()
  isLoading.value = true
  errorMessage.value = ''
  contentType.value = ''

  try {
    const result = await fetchAdminDocumentBlobApi(docId)
    contentType.value = result.contentType
    objectUrl.value = URL.createObjectURL(result.blob)
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : 'Unable to load document preview.'
  } finally {
    isLoading.value = false
  }
}

watch(
  () => [props.open, props.documentId] as const,
  ([isOpen, docId]) => {
    if (isOpen && docId) {
      void loadDocument(docId)
    } else if (!isOpen) {
      revokeUrl()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  revokeUrl()
})

function triggerDownload() {
  if (!objectUrl.value) return
  const link = document.createElement('a')
  link.href = objectUrl.value
  link.download = props.fileName || 'document'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
</script>

<template>
  <ModalTransition>
    <div
      v-if="open"
      class="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      @click.self="emit('close')"
    >
      <div
        class="t-modal-panel bg-white rounded-2xl border border-[#E2E4E9] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
      >
      <div class="px-5 py-4 border-b border-[#EBECEF] flex items-center justify-between gap-3">
        <div class="min-w-0">
          <h3 class="text-[15px] font-bold text-[#252525] truncate">{{ title }}</h3>
          <p class="text-[12px] text-[#6B7280] truncate">{{ fileName }}</p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button
            v-if="objectUrl"
            type="button"
            class="px-3.5 py-1.5 rounded-xl bg-[#781D2B] text-white text-[12px] font-semibold hover:bg-[#5E1621] transition-colors cursor-pointer"
            @click="triggerDownload"
          >
            Download
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] text-[12px] font-semibold text-[#555555] hover:bg-[#F5F6F8] cursor-pointer"
            @click="emit('close')"
          >
            Close
          </button>
        </div>
      </div>

      <div class="flex-1 bg-[#F5F6F8] overflow-auto p-4 flex items-center justify-center min-h-[420px]">
        <div v-if="isLoading" class="text-center py-12">
          <div class="w-8 h-8 border-2 border-[#781D2B] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p class="text-[13px] text-[#6B7280] mt-3">Loading secure document preview…</p>
        </div>

        <div
          v-else-if="errorMessage"
          class="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-xl px-5 py-4 text-[13px] max-w-md text-center"
        >
          {{ errorMessage }}
        </div>

        <img
          v-else-if="objectUrl && contentType.startsWith('image/')"
          :src="objectUrl"
          :alt="fileName"
          class="max-w-full max-h-[72vh] rounded-xl shadow-md object-contain bg-white"
        />

        <iframe
          v-else-if="objectUrl && contentType.includes('pdf')"
          :src="objectUrl"
          :title="fileName"
          class="w-full h-[72vh] rounded-xl border border-[#E2E4E9] bg-white"
        ></iframe>

        <div v-else-if="objectUrl" class="text-center py-10">
          <p class="text-[13.5px] font-semibold text-[#252525]">
            Preview is not supported for this file format ({{ contentType }}).
          </p>
          <button
            type="button"
            class="mt-3 px-4 py-2 rounded-xl bg-[#781D2B] text-white text-[12.5px] font-semibold hover:bg-[#5E1621] cursor-pointer"
            @click="triggerDownload"
          >
            Download File
          </button>
        </div>
      </div>
      </div>
    </div>
  </ModalTransition>
</template>
