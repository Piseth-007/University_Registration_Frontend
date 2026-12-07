<script setup lang="ts">
import { computed, ref } from 'vue'
import type { NavItem } from './types/admissions'
import { navItems } from './data/admissionsData'
import { useRoute } from './router'
import { useI18n } from './i18n'

import TopUtilityBar from './components/layout/TopUtilityBar.vue'
import BrandHeader from './components/layout/BrandHeader.vue'
import MainNavbar from './components/layout/MainNavbar.vue'
import StudentActivityNav from './components/layout/StudentActivityNav.vue'
import SiteFooter from './components/layout/SiteFooter.vue'

const { activeLang, setLanguage } = useI18n()
const selectedSectionId = ref<string>('home')

const { path, matchedRoute } = useRoute()

const currentNavId = computed(() => {
  if (path.value === '/about') return 'about'
  if (path.value === '/programs') return 'programs'
  if (path.value === '/news') return 'news'
  if (path.value === '/contact') return 'contact'
  if (path.value === '/results') return 'results'
  return selectedSectionId.value
})

const isPortalLayout = computed(
  () =>
    matchedRoute.value.path.startsWith('/officer-') ||
    matchedRoute.value.path.startsWith('/admin/'),
)

const isStudentActivityRoute = computed(() =>
  [
    '/dashboard',
    '/my-application',
    '/application-status',
    '/personal-information',
    '/academic-background',
    '/faculty-major',
    '/documents',
    '/review-submit',
    '/examination',
    '/examination-results',
    '/notifications',
    '/my-profile',
    '/help-support',
  ].includes(matchedRoute.value.path),
)

function handleNavSelect(item: NavItem) {
  selectedSectionId.value = item.id
}
</script>

<template>
  <div id="top" class="page-wrapper">
    <template v-if="!isPortalLayout">
      <TopUtilityBar :active-lang="activeLang" @update:active-lang="setLanguage" />
      <BrandHeader />
      <MainNavbar
        :items="navItems"
        :active-id="currentNavId"
        @select="handleNavSelect"
      />
      <StudentActivityNav v-if="isStudentActivityRoute" />
    </template>

    <component :is="matchedRoute.component" />

    <SiteFooter v-if="!isPortalLayout" />
  </div>
</template>
