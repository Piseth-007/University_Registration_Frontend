<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import MenuDropdownTransition from '../common/MenuDropdownTransition.vue'
import { useI18n } from '../../i18n'
import type { LanguageCode } from '../../types/admissions'

const props = withDefaults(
  defineProps<{
    modelValue?: LanguageCode
    compact?: boolean
  }>(),
  {
    compact: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', lang: LanguageCode): void
  (e: 'change', lang: LanguageCode): void
}>()

const { activeLang, setLanguage } = useI18n()

const isOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)

const currentLang = computed<LanguageCode>(() => props.modelValue ?? activeLang.value)

const languages: Array<{ code: LanguageCode; label: string; shortLabel: string }> = [
  { code: 'KH', label: 'ភាសាខ្មែរ', shortLabel: 'ខ្មែរ' },
  { code: 'EN', label: 'English', shortLabel: 'EN' },
]

const currentOption = computed(
  () => languages.find((item) => item.code === currentLang.value) ?? languages[1]!,
)

function toggleDropdown() {
  isOpen.value = !isOpen.value
}

function selectLanguage(lang: LanguageCode) {
  setLanguage(lang)
  emit('update:modelValue', lang)
  emit('change', lang)
  isOpen.value = false
}

function handleClickOutside(event: MouseEvent) {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target as Node)) {
    isOpen.value = false
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    isOpen.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div ref="dropdownRef" class="relative inline-block text-left" data-no-i18n="true">
    <button
      type="button"
      class="inline-flex items-center gap-1.5 rounded-xl border transition-colors cursor-pointer select-none"
      :class="
        compact
          ? 'px-2 py-0.5 text-[11.5px] bg-white/80 border-[#DFD8CE] text-[#252525] hover:border-[#781D2B] hover:text-[#781D2B]'
          : 'px-2.5 py-1.5 text-[12px] bg-white border-[#E2E4E9] text-[#252525] hover:border-[#781D2B] hover:text-[#781D2B]'
      "
      aria-haspopup="listbox"
      :aria-expanded="isOpen"
      aria-label="Select language"
      @click="toggleDropdown"
    >
      <!-- Cambodia Flag SVG -->
      <svg
        v-if="currentLang === 'KH'"
        class="w-4 h-3 rounded-full shrink-0 shadow-[0_0_0_1px_rgba(0,0,0,0.08)]"
        viewBox="0 0 24 16"
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#032EA1" />
        <rect y="4" width="24" height="8" fill="#E00025" />
        <path
          d="M8.5 11.2h7v-1.1h-.6V8.6h-.8V7.2l-.7-.8-.7.8v.6h-.7V6.6l-.5-.9-.5.9v1.2h-.7v-.6l-.7-.8-.7.8v1.4h-.8v1.5h-.6z"
          fill="#FFFFFF"
        />
      </svg>

      <!-- UK / English Flag SVG -->
      <svg
        v-else
        class="w-4 h-3 rounded-full shrink-0 shadow-[0_0_0_1px_rgba(0,0,0,0.08)]"
        viewBox="0 0 24 16"
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#012169" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" stroke-width="3.2" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" stroke-width="1.6" />
        <path d="M12 0V16M0 8H24" stroke="#FFFFFF" stroke-width="5" />
        <path d="M12 0V16M0 8H24" stroke="#C8102E" stroke-width="2.8" />
      </svg>

      <span class="font-medium leading-none">
        {{ compact ? currentOption.label : currentOption.shortLabel }}
      </span>

      <!-- Chevron -->
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="transition-transform duration-150 opacity-75"
        :class="isOpen ? 'rotate-180' : ''"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>

    <!-- Dropdown Menu -->
    <MenuDropdownTransition origin="top right">
      <div
        v-if="isOpen"
        role="listbox"
        aria-label="Language options"
        class="absolute right-0 mt-1.5 w-36 bg-white border border-[#E2E4E9] rounded-2xl shadow-[0_8px_24px_rgba(37,37,37,0.12)] py-1 z-50"
      >
      <button
        v-for="item in languages"
        :key="item.code"
        type="button"
        role="option"
        :aria-selected="currentLang === item.code"
        class="w-full px-3 py-2 text-left text-[12.5px] flex items-center justify-between gap-2 transition-colors cursor-pointer"
        :class="
          currentLang === item.code
            ? 'bg-[#FDF7F8] text-[#781D2B] font-semibold'
            : 'text-[#252525] hover:bg-[#F5F6F8] hover:text-[#781D2B]'
        "
        @click="selectLanguage(item.code)"
      >
        <span class="inline-flex items-center gap-2">
          <!-- Cambodia Flag SVG -->
          <svg
            v-if="item.code === 'KH'"
            class="w-4 h-3 rounded-full shrink-0 shadow-[0_0_0_1px_rgba(0,0,0,0.08)]"
            viewBox="0 0 24 16"
            aria-hidden="true"
          >
            <rect width="24" height="16" fill="#032EA1" />
            <rect y="4" width="24" height="8" fill="#E00025" />
            <path
              d="M8.5 11.2h7v-1.1h-.6V8.6h-.8V7.2l-.7-.8-.7.8v.6h-.7V6.6l-.5-.9-.5.9v1.2h-.7v-.6l-.7-.8-.7.8v1.4h-.8v1.5h-.6z"
              fill="#FFFFFF"
            />
          </svg>

          <!-- UK / English Flag SVG -->
          <svg
            v-else
            class="w-4 h-3 rounded-full shrink-0 shadow-[0_0_0_1px_rgba(0,0,0,0.08)]"
            viewBox="0 0 24 16"
            aria-hidden="true"
          >
            <rect width="24" height="16" fill="#012169" />
            <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" stroke-width="3.2" />
            <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" stroke-width="1.6" />
            <path d="M12 0V16M0 8H24" stroke="#FFFFFF" stroke-width="5" />
            <path d="M12 0V16M0 8H24" stroke="#C8102E" stroke-width="2.8" />
          </svg>

          <span>{{ item.label }}</span>
        </span>

        <!-- Active Checkmark -->
        <svg
          v-if="currentLang === item.code"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </button>
      </div>
    </MenuDropdownTransition>
  </div>
</template>
