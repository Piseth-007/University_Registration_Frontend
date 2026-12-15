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
      'ខ្វះព័ត៌មានផ្ទៀងផ្ទាត់ពី Google។ សូមព្យាយាមចូលគណនីម្តងទៀត។'
  } catch (error) {
    status.value = 'error'
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : 'ការចូលគណនីជាមួយ Google បានបរាជ័យ។ សូមព្យាយាមម្តងទៀត។'
  }
})
</script>

<template>
  <main class="min-h-screen bg-[#F5F6FA] py-14 flex items-center justify-center px-4">
    <section
      class="w-full max-w-[440px] bg-white border border-[#E5E7EB] rounded-2xl shadow-[0_8px_30px_rgba(17,24,39,0.05)] p-7 sm:p-8 text-center"
    >
      <div v-if="status === 'loading'" class="space-y-3">
        <div
          class="w-10 h-10 mx-auto rounded-full border-3 border-[#781D2B]/25 border-t-[#781D2B] animate-spin"
          aria-hidden="true"
        ></div>
        <h1 class="text-[20px] font-bold text-[#252525]">កំពុងបញ្ចប់ការចូលគណនីជាមួយ Google</h1>
        <p class="text-[13.5px] text-[#555555]">
          សូមរង់ចាំបន្តិច ខណៈពេលដែលយើងកំពុងផ្ទៀងផ្ទាត់គណនី Google របស់អ្នក។
        </p>
      </div>

      <div v-else-if="status === 'success'" class="space-y-3">
        <h1 class="text-[20px] font-bold text-[#166534]">ចូលគណនីដោយជោគជ័យ</h1>
        <p class="text-[13.5px] text-[#555555]">កំពុងបញ្ជូនទៅកាន់ផតថលរបស់អ្នក...</p>
      </div>

      <div v-else class="space-y-4">
        <h1 class="text-[20px] font-bold text-[#B91C1C]">ការចូលគណនីជាមួយ Google បានបរាជ័យ</h1>
        <p class="text-[13.5px] text-[#555555]">{{ errorMessage }}</p>
        <button
          type="button"
          class="inline-flex items-center justify-center px-5 py-2.5 bg-[#781D2B] hover:bg-[#5E1520] text-white text-[13.5px] font-semibold rounded-xl transition-colors cursor-pointer"
          @click="navigateTo('/login')"
        >
          ត្រឡប់ទៅការចូលគណនី
        </button>
      </div>
    </section>
  </main>
</template>
