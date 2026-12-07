<script setup lang="ts">
import type { LanguageCode } from '../../types/admissions'
import {
  isStudentAuthenticated,
  logoutStudentSession,
  navigateTo,
  navigateToStudentPortal,
} from '../../router'
import { useI18n } from '../../i18n'
import LanguageDropdown from './LanguageDropdown.vue'

defineProps<{
  activeLang?: LanguageCode
}>()

const emit = defineEmits<{
  (e: 'update:activeLang', lang: LanguageCode): void
}>()

const { activeLang: globalLang, t } = useI18n()

function handleSelectLang(lang: LanguageCode) {
  emit('update:activeLang', lang)
}
</script>

<template>
  <div class="bg-utility border-b border-border-warm text-[11.5px] text-ink-muted">
    <div class="container-layout flex items-center justify-between h-8">
      <span>{{ t("Cambodia's oldest & largest university") }}</span>
      <div class="flex items-center gap-3">
        <a
          :href="isStudentAuthenticated ? '/personal-information' : '/login'"
          class="text-ink-secondary hover:text-crimson transition-colors inline-flex items-center gap-1.5"
          @click.prevent="navigateToStudentPortal()"
        >
          <span>{{ isStudentAuthenticated ? t('My Application') : t('Student Login') }}</span>
          <span
            v-if="isStudentAuthenticated"
            class="w-1.5 h-1.5 rounded-full bg-[#166534]"
            :title="t('Signed in — Click to continue your application')"
          ></span>
        </a>
        <template v-if="isStudentAuthenticated">
          <span class="text-[#d5cfc7]">|</span>
          <button
            type="button"
            class="text-ink-secondary hover:text-crimson transition-colors cursor-pointer"
            @click="logoutStudentSession()"
          >
            {{ t('Sign Out') }}
          </button>
        </template>
        <span class="text-[#d5cfc7]">|</span>
        <a
          href="/contact"
          class="text-ink-secondary hover:text-crimson transition-colors"
          @click.prevent="navigateTo('/contact')"
        >
          {{ t('Contact Us') }}
        </a>
        <span class="text-[#d5cfc7]">|</span>
        <LanguageDropdown
          :model-value="activeLang ?? globalLang"
          compact
          @change="handleSelectLang"
        />
      </div>
    </div>
  </div>
</template>
