<script setup lang="ts">
import { computed, watch } from 'vue'
import PageSideBySideTransition, {
  type PageSlideDirection,
} from './components/common/PageSideBySideTransition.vue'
import StudentMobileHeader from './components/layout/StudentMobileHeader.vue'
import OfficerPortalLayout from './components/officer-dashboard/OfficerPortalLayout.vue'
import { activeLang, setLanguage } from './i18n'
import { useRoute } from './router'
import { isAuthenticated, isStaffOrAdmin } from './stores/auth'

const { matchedRoute, previousPath } = useRoute()

const isOfficerPortalRoute = computed(() =>
  matchedRoute.value.path.startsWith('/officer-'),
)

const officerPageTransitionDirection = computed<PageSlideDirection>(() => {
  const current = matchedRoute.value.path
  const prev = previousPath.value
  if (!prev || !prev.startsWith('/officer-')) return 'none'
  if (current === '/officer-application-detail' && prev !== '/officer-application-detail') {
    return 'forward'
  }
  if (prev === '/officer-application-detail' && current !== '/officer-application-detail') {
    return 'backward'
  }
  return 'none'
})

const isStaffOrAdminLayout = computed(
  () =>
    isOfficerPortalRoute.value ||
    matchedRoute.value.path.startsWith('/admin/'),
)

const isAuthScreen = computed(() =>
  [
    '/login',
    '/register',
    '/forgot-password',
    '/auth/google/callback',
    '/auth/telegram/callback',
  ].includes(matchedRoute.value.path),
)

const showStudentHeader = computed(
  () =>
    isAuthenticated.value &&
    !isStaffOrAdmin.value &&
    !isStaffOrAdminLayout.value &&
    !isAuthScreen.value,
)

const shouldForceKhmer = computed(
  () => showStudentHeader.value || isAuthScreen.value,
)

watch(
  shouldForceKhmer,
  (forceKhmer) => {
    if (forceKhmer && activeLang.value !== 'KH') {
      setLanguage('KH')
    }
  },
  { immediate: true },
)
</script>

<template>
  <div id="top" class="min-h-screen bg-[#F5F6FA] text-[#111827]">
    <StudentMobileHeader v-if="showStudentHeader" />
    <OfficerPortalLayout v-if="isOfficerPortalRoute">
      <PageSideBySideTransition :direction="officerPageTransitionDirection">
        <component :is="matchedRoute.component" :key="matchedRoute.path" />
      </PageSideBySideTransition>
    </OfficerPortalLayout>
    <component v-else :is="matchedRoute.component" />
  </div>
</template>
