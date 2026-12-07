<script setup lang="ts">
import { logoutStudentSession, navigateTo, useRoute } from '../../router'
import { authUser } from '../../stores/auth'

const { path } = useRoute()

const activityLinks = [
  { path: '/personal-information', label: '1. Personal Info' },
  { path: '/academic-background', label: '2. Academic' },
  { path: '/faculty-major', label: '3. Faculty & Major' },
  { path: '/documents', label: '4. Documents' },
  { path: '/review-submit', label: '5. Review & Submit' },
  { path: '/application-status', label: 'Status' },
  { path: '/examination', label: 'Exam' },
  { path: '/examination-results', label: 'Results' },
  { path: '/my-profile', label: 'Profile' },
]

function isActive(targetPath: string): boolean {
  if (targetPath === '/review-submit' && path.value === '/my-application') {
    return true
  }
  return path.value === targetPath
}
</script>

<template>
  <div class="bg-white border-b border-[#E2E4E9] sticky top-0 z-30 shadow-[0_1px_3px_rgba(37,37,37,0.04)]">
    <div class="container-layout py-2.5 flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Student Application Activities" class="flex items-center gap-1 overflow-x-auto">
        <button
          v-for="item in activityLinks"
          :key="item.path"
          type="button"
          class="px-3 py-1.5 rounded-[3px] text-[12px] whitespace-nowrap transition-colors cursor-pointer"
          :class="
            isActive(item.path)
              ? 'bg-[#781D2B] text-white font-semibold'
              : 'text-[#252525] font-medium hover:bg-[#F5F6F8] hover:text-[#781D2B]'
          "
          @click="navigateTo(item.path)"
        >
          {{ item.label }}
        </button>
      </nav>

      <div class="flex items-center gap-3 shrink-0 text-[12px]">
        <span v-if="authUser" class="hidden sm:inline text-[#555555]">
          <strong class="text-[#252525]">{{ authUser.name }}</strong>
        </span>
        <button
          type="button"
          class="px-2.5 py-1 rounded-[3px] border border-[#E2E4E9] text-[#781D2B] hover:bg-[#FDF2F4] font-semibold transition-colors cursor-pointer"
          @click="logoutStudentSession()"
        >
          Sign Out
        </button>
      </div>
    </div>
  </div>
</template>
