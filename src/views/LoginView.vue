<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import CheckboxCheck from '../components/common/CheckboxCheck.vue'
import SlidingTabs from '../components/common/SlidingTabs.vue'
import {
  forgotPasswordApi,
  resetPasswordApi,
  verifyResetOtpApi,
} from '../services/authService'
import { ApiError } from '../services/api'
import { navigateTo, useRoute } from '../router'
import {
  authUser,
  getDefaultRouteForUser,
  isAuthenticated,
  loginWithApi,
  redirectToGoogleOAuth,
  registerWithApi,
  signInWithTelegramOAuth,
} from '../stores/auth'
import type { AuthScreenMode } from '../types/admissions'

const { path } = useRoute()

function getScreenFromPath(currentPath: string): AuthScreenMode {
  if (currentPath === '/register') return 'register'
  if (currentPath === '/forgot-password') return 'forgot-password'
  return 'login'
}

const activeScreen = ref<AuthScreenMode>(getScreenFromPath(path.value))

watch(path, (newPath) => {
  activeScreen.value = getScreenFromPath(newPath)
})

if (isAuthenticated.value) {
  navigateTo(getDefaultRouteForUser(authUser.value))
}

function switchScreen(mode: AuthScreenMode, preserveSuccessBanner = false) {
  activeScreen.value = mode
  apiError.value = ''
  fieldErrors.value = {}
  if (!preserveSuccessBanner) {
    forgotSuccess.value = ''
  }
  if (mode !== 'forgot-password') {
    forgotStep.value = 'email'
    resetOtp.value = ''
    resetPasswordForm.password = ''
    resetPasswordForm.confirmPassword = ''
    showResetPassword.value = false
  }
  const targetRoute =
    mode === 'register'
      ? '/register'
      : mode === 'forgot-password'
        ? '/forgot-password'
        : '/login'
  if (path.value !== targetRoute) {
    navigateTo(targetRoute)
  }
}

const loginForm = reactive({
  email: '',
  password: '',
  rememberMe: true,
})

const registerForm = reactive({
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
})

type ForgotPasswordStep = 'email' | 'otp' | 'new-password'

const forgotStep = ref<ForgotPasswordStep>('email')
const forgotEmail = ref('')
const resetOtp = ref('')
const resetPasswordForm = reactive({
  password: '',
  confirmPassword: '',
})
const forgotSuccess = ref('')
const resendCooldown = ref(0)
let resendTimer: ReturnType<typeof setInterval> | null = null

function startResendCooldown(seconds: number) {
  if (resendTimer) {
    clearInterval(resendTimer)
    resendTimer = null
  }
  resendCooldown.value = Math.max(0, Math.ceil(seconds))
  if (resendCooldown.value <= 0) return
  resendTimer = setInterval(() => {
    if (resendCooldown.value <= 1) {
      resendCooldown.value = 0
      if (resendTimer) {
        clearInterval(resendTimer)
        resendTimer = null
      }
    } else {
      resendCooldown.value -= 1
    }
  }, 1000)
}

onUnmounted(() => {
  if (resendTimer) {
    clearInterval(resendTimer)
    resendTimer = null
  }
})

const showLoginPassword = ref(false)
const showRegisterPassword = ref(false)
const showResetPassword = ref(false)
const isSubmitting = ref(false)
const isGoogleLoading = ref(false)
const isTelegramLoading = ref(false)
const apiError = ref('')
const fieldErrors = ref<Record<string, string>>({})

const passwordStrengthHint = computed(() => {
  const pwd = registerForm.password
  if (!pwd) return 'ប្រើយ៉ាងតិច ៨ តួអក្សរ រួមមានអក្សរធំ អក្សរតូច លេខ និងនិមិត្តសញ្ញា (ឧ. Student@123)។'
  const checks = [
    pwd.length >= 8,
    /[a-z]/.test(pwd) && /[A-Z]/.test(pwd),
    /\d/.test(pwd),
    /[^A-Za-z0-9]/.test(pwd),
  ]
  const passed = checks.filter(Boolean).length
  if (passed === 4) return 'ពាក្យសម្ងាត់មានសុវត្ថិភាពខ្ពស់ — រួចរាល់សម្រាប់ការបង្កើតគណនី។'
  return 'សូមប្រើឲ្យបានយ៉ាងតិច ៨ តួអក្សរ មានអក្សរធំ អក្សរតូច លេខ និងនិមិត្តសញ្ញា។'
})

function clearError(field: string) {
  apiError.value = ''
  if (fieldErrors.value[field]) {
    const copy = { ...fieldErrors.value }
    delete copy[field]
    fieldErrors.value = copy
  }
}

async function handleLoginSubmit() {
  apiError.value = ''
  fieldErrors.value = {}

  if (!loginForm.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginForm.email.trim())) {
    fieldErrors.value.email = 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលដែលត្រឹមត្រូវ។'
  }
  if (!loginForm.password || loginForm.password.length < 6) {
    fieldErrors.value.password = 'សូមបញ្ចូលពាក្យសម្ងាត់របស់អ្នក។'
  }
  if (Object.keys(fieldErrors.value).length > 0) return

  isSubmitting.value = true
  try {
    const res = await loginWithApi(
      {
        email: loginForm.email,
        password: loginForm.password,
      },
      loginForm.rememberMe,
    )
    navigateTo(getDefaultRouteForUser(res.user))
  } catch (error) {
    if (error instanceof ApiError) {
      apiError.value = error.message
      if (error.errors) {
        if (error.errors.email?.[0]) fieldErrors.value.email = error.errors.email[0]
        if (error.errors.password?.[0]) fieldErrors.value.password = error.errors.password[0]
      }
    } else {
      apiError.value = 'មិនអាចចូលគណនីបានទេ។ សូមពិនិត្យការតភ្ជាប់អ៊ីនធឺណិតរបស់អ្នក។'
    }
  } finally {
    isSubmitting.value = false
  }
}

async function handleRegisterSubmit() {
  apiError.value = ''
  fieldErrors.value = {}

  if (!registerForm.name.trim()) {
    fieldErrors.value.name = 'សូមបញ្ចូលឈ្មោះពេញរបស់អ្នក។'
  }
  if (!registerForm.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerForm.email.trim())) {
    fieldErrors.value.email = 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលដែលត្រឹមត្រូវ។'
  }
  if (registerForm.password.length < 8) {
    fieldErrors.value.password = 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៨ តួអក្សរ។'
  }
  if (registerForm.password !== registerForm.confirmPassword) {
    fieldErrors.value.confirmPassword = 'ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ។'
  }
  if (Object.keys(fieldErrors.value).length > 0) return

  isSubmitting.value = true
  try {
    const res = await registerWithApi({
      name: registerForm.name,
      email: registerForm.email,
      password: registerForm.password,
      password_confirmation: registerForm.confirmPassword,
    })
    navigateTo(getDefaultRouteForUser(res.user))
  } catch (error) {
    if (error instanceof ApiError) {
      apiError.value = error.message
      if (error.errors) {
        if (error.errors.name?.[0]) fieldErrors.value.name = error.errors.name[0]
        if (error.errors.email?.[0]) fieldErrors.value.email = error.errors.email[0]
        if (error.errors.password?.[0]) fieldErrors.value.password = error.errors.password[0]
      }
    } else {
      apiError.value = 'មិនអាចបង្កើតគណនីបានទេ។ សូមព្យាយាមម្តងទៀត។'
    }
  } finally {
    isSubmitting.value = false
  }
}

async function handleForgotSubmit() {
  apiError.value = ''
  forgotSuccess.value = ''
  fieldErrors.value = {}

  const email = forgotEmail.value.trim()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.value.forgotEmail = 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលដែលបានចុះឈ្មោះ។'
    return
  }

  isSubmitting.value = true
  try {
    const res = await forgotPasswordApi({ email })
    forgotSuccess.value =
      res.message || 'លេខកូដផ្ទៀងផ្ទាត់ ៦ ខ្ទង់ត្រូវបានផ្ញើទៅកាន់អ៊ីមែលរបស់អ្នក។'
    resetOtp.value = ''
    startResendCooldown(res.retry_after_seconds ?? 60)
    forgotStep.value = 'otp'
  } catch (error) {
    apiError.value =
      error instanceof ApiError
        ? error.message
        : 'មិនអាចផ្ញើលេខកូដផ្ទៀងផ្ទាត់បានទេ។ សូមព្យាយាមម្តងទៀត។'
  } finally {
    isSubmitting.value = false
  }
}

async function handleResendOtp() {
  if (resendCooldown.value > 0 || isSubmitting.value) return
  apiError.value = ''
  forgotSuccess.value = ''
  fieldErrors.value = {}

  isSubmitting.value = true
  try {
    const res = await forgotPasswordApi({ email: forgotEmail.value.trim() })
    forgotSuccess.value =
      res.message || 'លេខកូដផ្ទៀងផ្ទាត់ ៦ ខ្ទង់ថ្មីត្រូវបានផ្ញើទៅកាន់អ៊ីមែលរបស់អ្នក។'
    resetOtp.value = ''
    startResendCooldown(res.retry_after_seconds ?? 60)
  } catch (error) {
    apiError.value =
      error instanceof ApiError
        ? error.message
        : 'មិនអាចផ្ញើលេខកូដផ្ទៀងផ្ទាត់ម្តងទៀតបានទេ។ សូមព្យាយាមម្តងទៀត។'
  } finally {
    isSubmitting.value = false
  }
}

function handleOtpInput(event: Event) {
  const input = event.target as HTMLInputElement
  const digitsOnly = input.value.replace(/\D/g, '').slice(0, 6)
  resetOtp.value = digitsOnly
  input.value = digitsOnly
  clearError('otp')
}

async function handleVerifyOtpSubmit() {
  apiError.value = ''
  forgotSuccess.value = ''
  fieldErrors.value = {}

  if (!/^\d{6}$/.test(resetOtp.value)) {
    fieldErrors.value.otp = 'សូមបញ្ចូលលេខកូដផ្ទៀងផ្ទាត់ ៦ ខ្ទង់ដែលបានផ្ញើទៅអ៊ីមែលរបស់អ្នក។'
    return
  }

  isSubmitting.value = true
  try {
    const res = await verifyResetOtpApi({
      email: forgotEmail.value.trim(),
      otp: resetOtp.value,
    })
    forgotSuccess.value =
      res.message || 'ផ្ទៀងផ្ទាត់លេខកូដ OTP បានជោគជ័យ។ ឥឡូវនេះអ្នកអាចកំណត់ពាក្យសម្ងាត់ថ្មីបាន។'
    forgotStep.value = 'new-password'
  } catch (error) {
    if (error instanceof ApiError) {
      apiError.value = error.message
      if (error.errors?.otp?.[0]) {
        fieldErrors.value.otp = error.errors.otp[0]
      }
    } else {
      apiError.value = 'មិនអាចផ្ទៀងផ្ទាត់លេខកូដ OTP បានទេ។ សូមព្យាយាមម្តងទៀត។'
    }
  } finally {
    isSubmitting.value = false
  }
}

async function handleResetPasswordSubmit() {
  apiError.value = ''
  forgotSuccess.value = ''
  fieldErrors.value = {}

  if (resetPasswordForm.password.length < 8) {
    fieldErrors.value.resetPassword = 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៨ តួអក្សរ។'
  }
  if (resetPasswordForm.password !== resetPasswordForm.confirmPassword) {
    fieldErrors.value.resetConfirmPassword = 'ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ។'
  }
  if (Object.keys(fieldErrors.value).length > 0) return

  isSubmitting.value = true
  try {
    const email = forgotEmail.value.trim()
    const res = await resetPasswordApi({
      email,
      otp: resetOtp.value,
      password: resetPasswordForm.password,
      password_confirmation: resetPasswordForm.confirmPassword,
    })
    loginForm.email = email
    loginForm.password = ''
    forgotSuccess.value =
      res.message || 'ពាក្យសម្ងាត់របស់អ្នកត្រូវបានកំណត់ឡើងវិញដោយជោគជ័យ។ សូមចូលគណនី។'
    switchScreen('login', true)
  } catch (error) {
    if (error instanceof ApiError) {
      apiError.value = error.message
      if (error.errors?.password?.[0]) {
        fieldErrors.value.resetPassword = error.errors.password[0]
      }
      if (error.errors?.otp?.[0]) {
        fieldErrors.value.otp = error.errors.otp[0]
        forgotStep.value = 'otp'
      }
    } else {
      apiError.value = 'មិនអាចកំណត់ពាក្យសម្ងាត់ឡើងវិញបានទេ។ សូមព្យាយាមម្តងទៀត។'
    }
  } finally {
    isSubmitting.value = false
  }
}

function goBackToForgotEmail() {
  apiError.value = ''
  forgotSuccess.value = ''
  fieldErrors.value = {}
  resetOtp.value = ''
  forgotStep.value = 'email'
}

async function handleGoogleSignIn() {
  apiError.value = ''
  isGoogleLoading.value = true
  try {
    await redirectToGoogleOAuth()
  } catch (error) {
    apiError.value =
      error instanceof ApiError
        ? error.message
        : 'មិនអាចចាប់ផ្តើមការចូលគណនីជាមួយ Google បានទេ។ សូមព្យាយាមម្តងទៀត។'
    isGoogleLoading.value = false
  }
}

async function handleTelegramSignIn() {
  apiError.value = ''
  isTelegramLoading.value = true
  try {
    const res = await signInWithTelegramOAuth()
    if (res) {
      navigateTo(getDefaultRouteForUser(res.user))
    }
  } catch (error) {
    apiError.value =
      error instanceof ApiError
        ? error.message
        : 'មិនអាចចាប់ផ្តើមការចូលគណនីជាមួយ Telegram បានទេ។ សូមព្យាយាមម្តងទៀត។'
  } finally {
    isTelegramLoading.value = false
  }
}
</script>

<template>
  <main class="min-h-screen bg-[#F5F6FA] flex flex-col justify-between px-4 py-6 sm:py-10">
    <!-- Top Bar: Brand -->
    <div class="w-full max-w-[440px] mx-auto flex items-center justify-center mb-4">
      <div class="flex items-center gap-2.5 min-w-0">
        <img
          src="/images/rupp-logo.png"
          alt="និមិត្តសញ្ញាសាកលវិទ្យាល័យ"
          class="w-10 h-10 object-contain shrink-0"
        />
        <div class="min-w-0">
          <span class="khmer-title block text-[15px] sm:text-[16px] font-bold text-[#781D2B] leading-snug">
            ប្រព័ន្ធចុះឈ្មោះចូលរៀនសាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ
          </span>
        </div>
      </div>
    </div>

    <!-- Main Mobile-First Auth Card -->
    <div class="w-full max-w-[440px] mx-auto my-auto">
      <section class="bg-white rounded-2xl border border-[#E5E7EB] shadow-[0_8px_30px_rgba(17,24,39,0.05)] p-5 sm:p-7">
        <!-- Segmented Switcher (Sign In / Create Account) -->
        <SlidingTabs
          v-if="activeScreen !== 'forgot-password'"
          :model-value="activeScreen"
          indicator-class="bg-white rounded-lg shadow-xs"
          class="grid grid-cols-2 gap-1 bg-[#F3F4F6] p-1 rounded-xl mb-5"
        >
          <button
            type="button"
            :data-tab-active="activeScreen === 'login' ? 'true' : undefined"
            class="t-tab py-2.5 text-[13.5px] font-semibold rounded-lg transition-colors cursor-pointer"
            :class="
              activeScreen === 'login'
                ? 'text-[#781D2B]'
                : 'text-[#6B7280] hover:text-[#1F2937]'
            "
            @click="switchScreen('login')"
          >
            ចូលគណនី
          </button>
          <button
            type="button"
            :data-tab-active="activeScreen === 'register' ? 'true' : undefined"
            class="t-tab py-2.5 text-[13.5px] font-semibold rounded-lg transition-colors cursor-pointer"
            :class="
              activeScreen === 'register'
                ? 'text-[#781D2B]'
                : 'text-[#6B7280] hover:text-[#1F2937]'
            "
            @click="switchScreen('register')"
          >
            បេក្ខជនថ្មី
          </button>
        </SlidingTabs>

        <!-- Heading -->
        <div class="mb-5">
          <h1 class="text-[21px] sm:text-[23px] font-bold text-[#111827] leading-snug">
            {{
              activeScreen === 'login'
                ? 'សូមស្វាគមន៍'
                : activeScreen === 'register'
                  ? 'ចាប់ផ្តើមដាក់ពាក្យចូលរៀន'
                  : forgotStep === 'otp'
                    ? 'បញ្ចូលលេខកូដផ្ទៀងផ្ទាត់'
                    : forgotStep === 'new-password'
                      ? 'កំណត់ពាក្យសម្ងាត់ថ្មី'
                      : 'កំណត់ពាក្យសម្ងាត់ឡើងវិញ'
            }}
          </h1>
          <p class="text-[13.5px] text-[#6B7280] mt-1 leading-relaxed">
            {{
              activeScreen === 'login'
                ? 'ចូលគណនី​ បំពេញព័ត៍មាន​ បង់ប្រាក់ និងពិនិត្យមើលលទ្ធផល'
                : activeScreen === 'register'
                  ? 'បង្កើតគណនីក្នុងរយៈពេលខ្លី ដើម្បីបំពេញទម្រង់ពាក្យសុំចូលរៀន និងទទួលបានប័ណ្ណអនុញ្ញាតប្រឡង។'
                  : forgotStep === 'otp'
                    ? `យើងបានផ្ញើលេខកូដ OTP ៦ ខ្ទង់ទៅកាន់ ${forgotEmail.trim()}។ សូមបញ្ចូលលេខកូដខាងក្រោមក្នុងរយៈពេល ១០ នាទី។`
                    : forgotStep === 'new-password'
                      ? 'លេខកូដ OTP របស់អ្នកត្រូវបានផ្ទៀងផ្ទាត់ដោយជោគជ័យ។ សូមជ្រើសរើសពាក្យសម្ងាត់ថ្មីដែលមានសុវត្ថិភាពសម្រាប់គណនីរបស់អ្នក។'
                      : 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលដែលបានចុះឈ្មោះ ហើយយើងនឹងផ្ញើលេខកូដ OTP ៦ ខ្ទង់ជូនអ្នក។'
            }}
          </p>
        </div>

        <!-- Error Banner -->
        <div
          v-if="apiError"
          role="alert"
          class="mb-4 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px] flex items-start gap-2"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            class="shrink-0 mt-0.5"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{{ apiError }}</span>
        </div>

        <!-- Forgot Password Success -->
        <div
          v-if="forgotSuccess"
          role="status"
          class="mb-4 p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-[13px]"
        >
          {{ forgotSuccess }}
        </div>

        <!-- 1. LOGIN FORM -->
        <form
          v-if="activeScreen === 'login'"
          class="space-y-4"
          novalidate
          @submit.prevent="handleLoginSubmit"
        >
          <div>
            <label for="portal-login-email" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
              អាសយដ្ឋានអ៊ីមែល
            </label>
            <input
              id="portal-login-email"
              v-model="loginForm.email"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="បញ្ចូលអាសយដ្ឋានអ៊ីមែល"
              class="w-full h-12 px-3.5 rounded-xl border text-[15px] text-[#111827] bg-white focus:outline-none transition-colors"
              :class="
                fieldErrors.email
                  ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                  : 'border-[#D1D5DB] focus:border-[#781D2B]'
              "
              @input="clearError('email')"
            />
            <p v-if="fieldErrors.email" class="mt-1 text-[12px] text-[#DC2626]">
              {{ fieldErrors.email }}
            </p>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label for="portal-login-password" class="text-[13px] font-semibold text-[#374151]">
                ពាក្យសម្ងាត់
              </label>
              <button
                type="button"
                class="text-[12.5px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
                @click="switchScreen('forgot-password')"
              >
                ភ្លេចពាក្យសម្ងាត់មែនទេ?
              </button>
            </div>
            <div class="relative">
              <input
                id="portal-login-password"
                v-model="loginForm.password"
                :type="showLoginPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="បញ្ចូលពាក្យសម្ងាត់"
                class="w-full h-12 pl-3.5 pr-12 rounded-xl border text-[15px] text-[#111827] bg-white focus:outline-none transition-colors"
                :class="
                  fieldErrors.password
                    ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                    : 'border-[#D1D5DB] focus:border-[#781D2B]'
                "
                @input="clearError('password')"
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 px-3.5 text-[12px] font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                @click="showLoginPassword = !showLoginPassword"
              >
                {{ showLoginPassword ? 'លាក់' : 'បង្ហាញ' }}
              </button>
            </div>
            <p v-if="fieldErrors.password" class="mt-1 text-[12px] text-[#DC2626]">
              {{ fieldErrors.password }}
            </p>
          </div>

          <label class="inline-flex items-center gap-2 cursor-pointer select-none">
            <CheckboxCheck v-model="loginForm.rememberMe" size="sm" />
            <span class="text-[13px] text-[#4B5563]">ចងចាំខ្ញុំនៅលើឧបករណ៍នេះ</span>
          </label>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full h-12 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[15px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-xs"
          >
            <span>{{ isSubmitting ? 'កំពុងចូលគណនី...' : 'ចូលគណនី' }}</span>
          </button>
        </form>

        <!-- 2. REGISTER FORM -->
        <form
          v-else-if="activeScreen === 'register'"
          class="space-y-4"
          novalidate
          @submit.prevent="handleRegisterSubmit"
        >
          <div>
            <label for="portal-reg-name" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
              ឈ្មោះពេញ (ជាអក្សរឡាតាំង)
            </label>
            <input
              id="portal-reg-name"
              v-model="registerForm.name"
              type="text"
              autocomplete="name"
              placeholder="ឧ. Sokha Chan"
              class="w-full h-12 px-3.5 rounded-xl border text-[15px] text-[#111827] bg-white focus:outline-none transition-colors"
              :class="
                fieldErrors.name
                  ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                  : 'border-[#D1D5DB] focus:border-[#781D2B]'
              "
              @input="clearError('name')"
            />
            <p v-if="fieldErrors.name" class="mt-1 text-[12px] text-[#DC2626]">
              {{ fieldErrors.name }}
            </p>
          </div>

          <div>
            <label for="portal-reg-email" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
              អាសយដ្ឋានអ៊ីមែល
            </label>
            <input
              id="portal-reg-email"
              v-model="registerForm.email"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="បញ្ចូលអាសយដ្ឋានអ៊ីមែល"
              class="w-full h-12 px-3.5 rounded-xl border text-[15px] text-[#111827] bg-white focus:outline-none transition-colors"
              :class="
                fieldErrors.email
                  ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                  : 'border-[#D1D5DB] focus:border-[#781D2B]'
              "
              @input="clearError('email')"
            />
            <p v-if="fieldErrors.email" class="mt-1 text-[12px] text-[#DC2626]">
              {{ fieldErrors.email }}
            </p>
          </div>

          <div>
            <label for="portal-reg-password" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
              បង្កើតពាក្យសម្ងាត់
            </label>
            <div class="relative">
              <input
                id="portal-reg-password"
                v-model="registerForm.password"
                :type="showRegisterPassword ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="បង្កើតពាក្យសម្ងាត់ដែលមានសុវត្ថិភាព"
                class="w-full h-12 pl-3.5 pr-12 rounded-xl border text-[15px] text-[#111827] bg-white focus:outline-none transition-colors"
                :class="
                  fieldErrors.password
                    ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                    : 'border-[#D1D5DB] focus:border-[#781D2B]'
                "
                @input="clearError('password')"
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 px-3.5 text-[12px] font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                @click="showRegisterPassword = !showRegisterPassword"
              >
                {{ showRegisterPassword ? 'លាក់' : 'បង្ហាញ' }}
              </button>
            </div>
            <p v-if="fieldErrors.password" class="mt-1 text-[12px] text-[#DC2626]">
              {{ fieldErrors.password }}
            </p>
            <p v-else class="mt-1 text-[11.5px] text-[#6B7280]">
              {{ passwordStrengthHint }}
            </p>
          </div>

          <div>
            <label for="portal-reg-confirm" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
              បញ្ជាក់ពាក្យសម្ងាត់
            </label>
            <input
              id="portal-reg-confirm"
              v-model="registerForm.confirmPassword"
              :type="showRegisterPassword ? 'text' : 'password'"
              autocomplete="new-password"
              placeholder="បញ្ចូលពាក្យសម្ងាត់ម្តងទៀត"
              class="w-full h-12 px-3.5 rounded-xl border text-[15px] text-[#111827] bg-white focus:outline-none transition-colors"
              :class="
                fieldErrors.confirmPassword
                  ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                  : 'border-[#D1D5DB] focus:border-[#781D2B]'
              "
              @input="clearError('confirmPassword')"
            />
            <p v-if="fieldErrors.confirmPassword" class="mt-1 text-[12px] text-[#DC2626]">
              {{ fieldErrors.confirmPassword }}
            </p>
          </div>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full h-12 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[15px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-xs"
          >
            <span>{{ isSubmitting ? 'កំពុងបង្កើតគណនី...' : 'បង្កើតគណនី និងដាក់ពាក្យ' }}</span>
          </button>
        </form>

        <!-- 3. FORGOT / RESET PASSWORD (3-STEP OTP FLOW) -->
        <div v-else class="space-y-4">
          <!-- Step Indicator -->
          <div class="grid grid-cols-3 gap-2 mb-1">
            <div
              class="flex items-center gap-1.5 text-[11.5px] font-semibold"
              :class="forgotStep === 'email' ? 'text-[#781D2B]' : 'text-[#166534]'"
            >
              <span
                class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0"
                :class="
                  forgotStep === 'email'
                    ? 'bg-[#781D2B] text-white'
                    : 'bg-[#DCFCE7] text-[#166534]'
                "
              >
                1
              </span>
              <span class="truncate">អ៊ីមែល</span>
            </div>
            <div
              class="flex items-center gap-1.5 text-[11.5px] font-semibold"
              :class="
                forgotStep === 'otp'
                  ? 'text-[#781D2B]'
                  : forgotStep === 'new-password'
                    ? 'text-[#166534]'
                    : 'text-[#9CA3AF]'
              "
            >
              <span
                class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0"
                :class="
                  forgotStep === 'otp'
                    ? 'bg-[#781D2B] text-white'
                    : forgotStep === 'new-password'
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#F3F4F6] text-[#9CA3AF]'
                "
              >
                2
              </span>
              <span class="truncate">ផ្ទៀងផ្ទាត់ OTP</span>
            </div>
            <div
              class="flex items-center gap-1.5 text-[11.5px] font-semibold"
              :class="forgotStep === 'new-password' ? 'text-[#781D2B]' : 'text-[#9CA3AF]'"
            >
              <span
                class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0"
                :class="
                  forgotStep === 'new-password'
                    ? 'bg-[#781D2B] text-white'
                    : 'bg-[#F3F4F6] text-[#9CA3AF]'
                "
              >
                3
              </span>
              <span class="truncate">ពាក្យសម្ងាត់ថ្មី</span>
            </div>
          </div>

          <!-- Step 1: Enter Email -->
          <form
            v-if="forgotStep === 'email'"
            class="space-y-4"
            novalidate
            @submit.prevent="handleForgotSubmit"
          >
            <div>
              <label for="portal-forgot-email" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
                អាសយដ្ឋានអ៊ីមែលដែលបានចុះឈ្មោះ
              </label>
              <input
                id="portal-forgot-email"
                v-model="forgotEmail"
                type="email"
                inputmode="email"
                autocomplete="email"
                placeholder="បញ្ចូលអាសយដ្ឋានអ៊ីមែល"
                class="w-full h-12 px-3.5 rounded-xl border text-[15px] text-[#111827] bg-white focus:outline-none transition-colors"
                :class="
                  fieldErrors.forgotEmail
                    ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                    : 'border-[#D1D5DB] focus:border-[#781D2B]'
                "
                @input="clearError('forgotEmail')"
              />
              <p v-if="fieldErrors.forgotEmail" class="mt-1 text-[12px] text-[#DC2626]">
                {{ fieldErrors.forgotEmail }}
              </p>
            </div>

            <button
              type="submit"
              :disabled="isSubmitting"
              class="w-full h-12 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[15px] transition-colors cursor-pointer disabled:opacity-60"
            >
              {{ isSubmitting ? 'កំពុងផ្ញើលេខកូដ OTP...' : 'ផ្ញើលេខកូដ OTP ៦ ខ្ទង់' }}
            </button>
          </form>

          <!-- Step 2: Enter 6-Digit OTP -->
          <form
            v-else-if="forgotStep === 'otp'"
            class="space-y-4"
            novalidate
            @submit.prevent="handleVerifyOtpSubmit"
          >
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label for="portal-reset-otp" class="text-[13px] font-semibold text-[#374151]">
                  លេខកូដផ្ទៀងផ្ទាត់ ៦ ខ្ទង់
                </label>
                <button
                  type="button"
                  class="text-[12px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
                  @click="goBackToForgotEmail"
                >
                  ប្តូរអ៊ីមែល
                </button>
              </div>
              <input
                id="portal-reset-otp"
                :value="resetOtp"
                type="text"
                inputmode="numeric"
                autocomplete="one-time-code"
                maxlength="6"
                placeholder="000000"
                class="w-full h-13 px-4 rounded-xl border text-center font-mono text-[22px] font-bold tracking-[0.45em] text-[#111827] bg-white focus:outline-none transition-colors"
                :class="
                  fieldErrors.otp
                    ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                    : 'border-[#D1D5DB] focus:border-[#781D2B]'
                "
                @input="handleOtpInput"
              />
              <p v-if="fieldErrors.otp" class="mt-1 text-[12px] text-[#DC2626]">
                {{ fieldErrors.otp }}
              </p>
            </div>

            <button
              type="submit"
              :disabled="isSubmitting || resetOtp.length !== 6"
              class="w-full h-12 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[15px] transition-colors cursor-pointer disabled:opacity-60"
            >
              {{ isSubmitting ? 'កំពុងផ្ទៀងផ្ទាត់...' : 'ផ្ទៀងផ្ទាត់លេខកូដ OTP' }}
            </button>

            <div class="text-center">
              <button
                type="button"
                :disabled="resendCooldown > 0 || isSubmitting"
                class="text-[13px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                :class="
                  resendCooldown > 0
                    ? 'text-[#9CA3AF]'
                    : 'text-[#781D2B] hover:underline'
                "
                @click="handleResendOtp"
              >
                {{
                  resendCooldown > 0
                    ? `ផ្ញើលេខកូដ OTP ម្តងទៀតក្នុងរយៈពេល ${resendCooldown} វិនាទី`
                    : 'មិនទាន់ទទួលបានលេខកូដមែនទេ? ផ្ញើលេខកូដ OTP ម្តងទៀត'
                }}
              </button>
            </div>
          </form>

          <!-- Step 3: Set New Password -->
          <form
            v-else
            class="space-y-4"
            novalidate
            @submit.prevent="handleResetPasswordSubmit"
          >
            <div>
              <label for="portal-reset-password" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
                ពាក្យសម្ងាត់ថ្មី
              </label>
              <div class="relative">
                <input
                  id="portal-reset-password"
                  v-model="resetPasswordForm.password"
                  :type="showResetPassword ? 'text' : 'password'"
                  autocomplete="new-password"
                  placeholder="យ៉ាងតិច ៨ តួអក្សរ"
                  class="w-full h-12 pl-3.5 pr-12 rounded-xl border text-[15px] text-[#111827] bg-white focus:outline-none transition-colors"
                  :class="
                    fieldErrors.resetPassword
                      ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                      : 'border-[#D1D5DB] focus:border-[#781D2B]'
                  "
                  @input="clearError('resetPassword')"
                />
                <button
                  type="button"
                  class="absolute inset-y-0 right-0 px-3.5 text-[12px] font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                  @click="showResetPassword = !showResetPassword"
                >
                  {{ showResetPassword ? 'លាក់' : 'បង្ហាញ' }}
                </button>
              </div>
              <p v-if="fieldErrors.resetPassword" class="mt-1 text-[12px] text-[#DC2626]">
                {{ fieldErrors.resetPassword }}
              </p>
            </div>

            <div>
              <label for="portal-reset-confirm" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
                បញ្ជាក់ពាក្យសម្ងាត់ថ្មី
              </label>
              <input
                id="portal-reset-confirm"
                v-model="resetPasswordForm.confirmPassword"
                :type="showResetPassword ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="បញ្ចូលពាក្យសម្ងាត់ថ្មីម្តងទៀត"
                class="w-full h-12 px-3.5 rounded-xl border text-[15px] text-[#111827] bg-white focus:outline-none transition-colors"
                :class="
                  fieldErrors.resetConfirmPassword
                    ? 'border-[#DC2626] bg-[#FEF2F2]/30 focus:border-[#781D2B]'
                    : 'border-[#D1D5DB] focus:border-[#781D2B]'
                "
                @input="clearError('resetConfirmPassword')"
              />
              <p v-if="fieldErrors.resetConfirmPassword" class="mt-1 text-[12px] text-[#DC2626]">
                {{ fieldErrors.resetConfirmPassword }}
              </p>
            </div>

            <button
              type="submit"
              :disabled="isSubmitting"
              class="w-full h-12 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[15px] transition-colors cursor-pointer disabled:opacity-60"
            >
              {{ isSubmitting ? 'កំពុងធ្វើបច្ចុប្បន្នភាពពាក្យសម្ងាត់...' : 'ធ្វើបច្ចុប្បន្នភាពពាក្យសម្ងាត់' }}
            </button>
          </form>

          <button
            type="button"
            class="w-full py-2.5 text-[13.5px] font-semibold text-[#4B5563] hover:text-[#111827] cursor-pointer"
            @click="switchScreen('login')"
          >
            ← ត្រឡប់ទៅការចូលគណនី
          </button>
        </div>

        <!-- Social OAuth Sign-In (Google & Telegram) -->
        <template v-if="activeScreen !== 'forgot-password'">
          <div class="relative my-5 flex items-center">
            <div class="flex-1 border-t border-[#E5E7EB]"></div>
            <span class="px-3 text-[11.5px] font-medium text-[#9CA3AF]">ឬចូលគណនីជាមួយ</span>
            <div class="flex-1 border-t border-[#E5E7EB]"></div>
          </div>

          <div class="space-y-2.5">
            <button
              type="button"
              :disabled="isGoogleLoading || isTelegramLoading || isSubmitting"
              class="w-full h-11.5 px-4 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] text-[#1F2937] font-semibold text-[13.5px] flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              @click="handleGoogleSignIn"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29a11.99 11.99 0 0 0 0 10.76l3.98-3.09Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
                />
              </svg>
              <span>{{ isGoogleLoading ? 'កំពុងភ្ជាប់ទៅ Google...' : 'បន្តជាមួយ Google' }}</span>
            </button>

            <button
              type="button"
              :disabled="isTelegramLoading || isGoogleLoading || isSubmitting"
              class="w-full h-11.5 px-4 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F0F9FF] hover:border-[#2AABEE]/60 text-[#1F2937] font-semibold text-[13.5px] flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              @click="handleTelegramSignIn"
            >
              <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="12" fill="#2AABEE" />
                <path
                  fill="#FFFFFF"
                  d="M17.34 7.18c.15-.63-.21-.94-.67-.77L5.64 10.67c-.74.29-.73.71-.13.9l2.82.88 6.53-4.12c.31-.19.59-.09.36.12l-5.29 4.77-.21 3.07c.31 0 .44-.14.61-.3l1.47-1.43 3.06 2.26c.56.31.97.15 1.11-.52l2.01-9.12Z"
                />
              </svg>
              <span>{{ isTelegramLoading ? 'កំពុងភ្ជាប់ទៅ Telegram...' : 'បន្តជាមួយ Telegram' }}</span>
            </button>
          </div>
        </template>
      </section>
    </div>

    <footer class="text-center text-[11.5px] text-[#9CA3AF] mt-6">
      សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ · ប្រព័ន្ធទទួលពាក្យ និងប្រឡងចូលរៀន
    </footer>
  </main>
</template>
