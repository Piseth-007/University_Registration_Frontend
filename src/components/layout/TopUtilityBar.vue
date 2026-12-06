<script setup lang="ts">
import type { LanguageCode } from '../../types/admissions'
import { isStudentAuthenticated, navigateTo, navigateToStudentPortal } from '../../router'
import { useI18n } from '../../i18n'

defineProps<{
  activeLang?: LanguageCode
}>()

const emit = defineEmits<{
  (e: 'update:activeLang', lang: LanguageCode): void
}>()

const { activeLang: globalLang, setLanguage, t } = useI18n()

function handleSelectLang(lang: LanguageCode) {
  setLanguage(lang)
  emit('update:activeLang', lang)
}
</script>

<template>
  <div class="bg-utility border-b border-border-warm text-[11.5px] text-ink-muted">
    <div class="container-layout flex items-center justify-between h-8">
      <span>{{ t("Cambodia's oldest & largest university") }}</span>
      <div class="flex items-center gap-3">
        <a
          :href="isStudentAuthenticated ? '/dashboard' : '/login'"
          class="text-ink-secondary hover:text-crimson transition-colors inline-flex items-center gap-1.5"
          @click.prevent="navigateToStudentPortal()"
        >
          <span>{{ t('Student Portal') }}</span>
          <span
            v-if="isStudentAuthenticated"
            class="w-1.5 h-1.5 rounded-full bg-[#166534]"
            :title="t('Signed in — Click to open Dashboard')"
          ></span>
        </a>
        <span class="text-[#d5cfc7]">|</span>
        <a
          href="/contact"
          class="text-ink-secondary hover:text-crimson transition-colors"
          @click.prevent="navigateTo('/contact')"
        >
          {{ t('Contact Us') }}
        </a>
        <span class="text-[#d5cfc7]">|</span>
        <div class="inline-flex items-center gap-1.5" data-no-i18n="true">
          <button
            type="button"
            class="px-1 py-0.5 cursor-pointer transition-colors"
            :class="
              (activeLang ?? globalLang) === 'KH'
                ? 'text-crimson font-semibold'
                : 'text-ink-secondary hover:text-crimson'
            "
            @click="handleSelectLang('KH')"
          >
            ភាសាខ្មែរ
          </button>
          <button
            type="button"
            class="px-1 py-0.5 cursor-pointer transition-colors"
            :class="
              (activeLang ?? globalLang) === 'EN'
                ? 'text-crimson font-semibold'
                : 'text-ink-secondary hover:text-crimson'
            "
            @click="handleSelectLang('EN')"
          >
            English
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
