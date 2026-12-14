<script setup lang="ts">
import { computed } from 'vue'
import PageSideBySide from './components/common/PageSideBySide.vue'
import StudentMobileHeader from './components/layout/StudentMobileHeader.vue'
import OfficerPortalLayout from './components/officer-dashboard/OfficerPortalLayout.vue'
import { useRoute } from './router'
import { isAuthenticated, isStaffOrAdmin } from './stores/auth'

const { matchedRoute, direction } = useRoute()

const pageTransitionKey = computed(() => {
  const p = matchedRoute.value.path
  if (p.startsWith('/admin/')) return '/admin'
  if (p === '/login' || p === '/register' || p === '/forgot-password') return '/auth'
  return p
})

const isOfficerPortalRoute = computed(() =>
  matchedRoute.value.path.startsWith('/officer-'),
)

const isStaffOrAdminLayout = computed(
  () =>
    isOfficerPortalRoute.value ||
    matchedRoute.value.path.startsWith('/admin/'),
)

const isAuthScreen = computed(() =>
  ['/login', '/register', '/forgot-password', '/auth/google/callback'].includes(
    matchedRoute.value.path,
  ),
)

const showStudentHeader = computed(
  () =>
    isAuthenticated.value &&
    !isStaffOrAdmin.value &&
    !isStaffOrAdminLayout.value &&
    !isAuthScreen.value,
)
</script>

<template>
  <div id="top" class="min-h-screen bg-[#F5F6FA] text-[#111827]">
    <StudentMobileHeader v-if="showStudentHeader" />
    <OfficerPortalLayout v-if="isOfficerPortalRoute">
      <PageSideBySide :direction="direction">
        <component :is="matchedRoute.component" :key="matchedRoute.path" />
      </PageSideBySide>
    </OfficerPortalLayout>
    <PageSideBySide v-else :direction="direction">
      <component :is="matchedRoute.component" :key="pageTransitionKey" />
    </PageSideBySide>
  </div>
</template>
