<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { navigateTo } from '../router'
import { ApiError } from '../services/api'
import {
  completeGoogleOAuthCallback,
  completeGoogleTokenLogin,
  getDefaultRouteForUser,
} from '../stores/auth'

const status = ref<'loading' | 'success' | 'error'>('loading')
const errorMessage = ref('')

onMounted(async () => {
  const params = new URLSearchParams(window.location.search)
  const errorParam = params.get('error')
  const tokenParam = params.get('token')
  const codeParam = params.get('code')

  if (errorParam) {
    status.value = 'error'
    errorMessage.value = errorParam
    return
  }

  try {
    if (tokenParam) {
      const user = await completeGoogleTokenLogin(tokenParam)
      status.value = 'success'
      navigateTo(getDefaultRouteForUser(user))
      return
    }

    if (codeParam) {
      const response = await completeGoogleOAuthCallback(window.location.search)
      status.value = 'success'
      navigateTo(getDefaultRouteForUser(response.user))
      return
    }

    status.value = 'error'
    errorMessage.value =
      'Missing Google authentication parameters. Please try signing in again.'
  } catch (error) {
    status.value = 'error'
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : 'Google sign-in failed. Please try again.'
  }
})
</script>

<template>
  <main class="min-h-[calc(100vh-180px)] bg-[#F5F6F8] py-14 flex items-center justify-center px-4">
    <section
      class="w-full max-w-[460px] bg-white border border-[#E0E2E7] border-t-4 border-t-[#781D2B] rounded-[2px] shadow-[0_6px_24px_rgba(37,37,37,0.06)] p-8 text-center"
    >
      <div v-if="status === 'loading'" class="space-y-3">
        <div
          class="w-10 h-10 mx-auto rounded-full border-3 border-[#781D2B]/25 border-t-[#781D2B] animate-spin"
          aria-hidden="true"
        ></div>
        <h1 class="text-[20px] font-bold text-[#252525]">Completing Google Sign-In</h1>
        <p class="text-[13.5px] text-[#555555]">
          Please wait while we verify your Google account and start your session.
        </p>
      </div>

      <div v-else-if="status === 'success'" class="space-y-3">
        <h1 class="text-[20px] font-bold text-[#166534]">Sign-In Successful</h1>
        <p class="text-[13.5px] text-[#555555]">Redirecting to your portal...</p>
      </div>

      <div v-else class="space-y-4">
        <h1 class="text-[20px] font-bold text-[#B91C1C]">Google Sign-In Failed</h1>
        <p class="text-[13.5px] text-[#555555]">{{ errorMessage }}</p>
        <button
          type="button"
          class="inline-flex items-center justify-center px-5 py-2.5 bg-[#781D2B] hover:bg-[#5E1520] text-white text-[13.5px] font-semibold rounded-[2px] transition-colors cursor-pointer"
          @click="navigateTo('/login')"
        >
          Back to Login
        </button>
      </div>
    </section>
  </main>
</template>
