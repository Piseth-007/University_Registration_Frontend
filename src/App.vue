<script setup lang="ts">
import { computed } from 'vue'
import StudentMobileHeader from './components/layout/StudentMobileHeader.vue'
import { useRoute } from './router'
import { isAuthenticated, isStaffOrAdmin } from './stores/auth'

const { matchedRoute } = useRoute()

const isStaffOrAdminLayout = computed(
  () =>
    matchedRoute.value.path.startsWith('/officer-') ||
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
    <component :is="matchedRoute.component" />
  </div>
</template>
