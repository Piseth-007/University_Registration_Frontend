<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from '../../i18n'
import { logoutStudentSession, navigateTo, useRoute } from '../../router'
import { fetchNotificationsApi } from '../../services/notificationService'
import { authUser, isAuthenticated, userInitials } from '../../stores/auth'

const { path } = useRoute()
const { activeLang, setLanguage } = useI18n()

const unreadCount = ref(0)

const activeTab = computed<'apply' | 'notifications' | 'profile'>(() => {
  if (path.value === '/notifications') return 'notifications'
  if (path.value === '/my-profile' || path.value === '/help-support') return 'profile'
  return 'apply'
})

async function refreshUnreadCount() {
  if (!isAuthenticated.value) return
  try {
    const res = await fetchNotificationsApi({ per_page: 20 })
    unreadCount.value = res.summary?.unread_count ?? res.data.filter((n) => n.unread).length
  } catch {
    // Ignore background badge error
  }
}

onMounted(() => {
  void refreshUnreadCount()
})

watch(path, () => {
  void refreshUnreadCount()
})
</script>

<template>
  <header class="sticky top-0 z-30 bg-white border-b border-[#E5E7EB] print:hidden">
    <div class="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
      <!-- Brand -->
      <a
        href="/apply"
        class="flex items-center gap-2.5 min-w-0"
        @click.prevent="navigateTo('/apply')"
      >
        <img
          src="/images/rupp-logo.png"
          alt="University Logo"
          class="w-8.5 h-8.5 object-contain shrink-0"
        />
        <div class="min-w-0">
          <span class="khmer-title block text-[10px] text-[#781D2B] leading-tight truncate">
            ប្រព័ន្ធដាក់ពាក្យចូលរៀន
          </span>
          <span class="block text-[13px] font-bold text-[#111827] leading-tight truncate">
            Student Application
          </span>
        </div>
      </a>

      <!-- Tablet / Desktop Inline Tabs -->
      <nav aria-label="Student Portal Navigation" class="hidden sm:flex items-center gap-1 bg-[#F3F4F6] p-1 rounded-xl">
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer"
          :class="
            activeTab === 'apply'
              ? 'bg-white text-[#781D2B] shadow-2xs'
              : 'text-[#4B5563] hover:text-[#111827]'
          "
          @click="navigateTo('/apply')"
        >
          Application
        </button>
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
          :class="
            activeTab === 'notifications'
              ? 'bg-white text-[#781D2B] shadow-2xs'
              : 'text-[#4B5563] hover:text-[#111827]'
          "
          @click="navigateTo('/notifications')"
        >
          <span>Updates</span>
          <span
            v-if="unreadCount > 0"
            class="px-1.5 py-0.2 rounded-full text-[10.5px] font-bold bg-[#781D2B] text-white"
          >
            {{ unreadCount }}
          </span>
        </button>
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer"
          :class="
            activeTab === 'profile'
              ? 'bg-white text-[#781D2B] shadow-2xs'
              : 'text-[#4B5563] hover:text-[#111827]'
          "
          @click="navigateTo('/my-profile')"
        >
          Account
        </button>
      </nav>

      <!-- Right Controls: Language & Logout -->
      <div class="flex items-center gap-2 shrink-0">
        <div
          data-no-i18n="true"
          class="inline-flex items-center p-0.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"
          role="group"
          aria-label="Language Switcher"
        >
          <button
            type="button"
            class="h-7 px-2 rounded-md text-[11.5px] font-bold transition-colors cursor-pointer"
            :class="
              activeLang === 'KH'
                ? 'bg-[#781D2B] text-white shadow-2xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            "
            @click="setLanguage('KH')"
          >
            ខ្មែរ
          </button>
          <button
            type="button"
            class="h-7 px-2 rounded-md text-[11.5px] font-bold transition-colors cursor-pointer"
            :class="
              activeLang === 'EN'
                ? 'bg-[#781D2B] text-white shadow-2xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            "
            @click="setLanguage('EN')"
          >
            EN
          </button>
        </div>

        <button
          type="button"
          class="h-8 px-2.5 rounded-lg border border-[#E5E7EB] hover:bg-[#FEF2F2] hover:border-[#FECACA] text-[12px] font-semibold text-[#781D2B] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          :title="authUser?.email || 'Sign Out'"
          @click="logoutStudentSession"
        >
          <span
            class="w-5 h-5 rounded-full bg-[#781D2B] text-white text-[10px] font-bold inline-flex items-center justify-center overflow-hidden"
          >
            <img
              v-if="authUser?.avatar"
              :src="authUser.avatar"
              :alt="authUser?.name || 'Profile'"
              class="w-full h-full object-cover"
            />
            <template v-else>{{ userInitials }}</template>
          </span>
          <span class="hidden xs:inline">Logout</span>
        </button>
      </div>
    </div>

    <!-- Phone 3-Tab Strip -->
    <nav
      aria-label="Mobile Student Tabs"
      class="sm:hidden grid grid-cols-3 border-t border-[#F3F4F6] bg-white text-[12.5px] font-semibold"
    >
      <button
        type="button"
        class="py-2.5 border-b-2 transition-colors cursor-pointer"
        :class="
          activeTab === 'apply'
            ? 'border-[#781D2B] text-[#781D2B] font-bold'
            : 'border-transparent text-[#6B7280]'
        "
        @click="navigateTo('/apply')"
      >
        Application
      </button>
      <button
        type="button"
        class="py-2.5 border-b-2 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
        :class="
          activeTab === 'notifications'
            ? 'border-[#781D2B] text-[#781D2B] font-bold'
            : 'border-transparent text-[#6B7280]'
        "
        @click="navigateTo('/notifications')"
      >
        <span>Updates</span>
        <span
          v-if="unreadCount > 0"
          class="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#781D2B] text-white"
        >
          {{ unreadCount }}
        </span>
      </button>
      <button
        type="button"
        class="py-2.5 border-b-2 transition-colors cursor-pointer"
        :class="
          activeTab === 'profile'
            ? 'border-[#781D2B] text-[#781D2B] font-bold'
            : 'border-transparent text-[#6B7280]'
        "
        @click="navigateTo('/my-profile')"
      >
        Account
      </button>
    </nav>
  </header>
</template>
