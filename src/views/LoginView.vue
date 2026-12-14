<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import PageSideBySide from '../components/common/PageSideBySide.vue'
import SlidingTabs from '../components/common/SlidingTabs.vue'
import {
  forgotPasswordApi,
  resetPasswordApi,
  verifyResetOtpApi,
} from '../services/authService'
import { ApiError } from '../services/api'
import { useI18n } from '../i18n'
import { navigateTo, useRoute } from '../router'
import {
  authUser,
  getDefaultRouteForUser,
  isAuthenticated,
  loginWithApi,
  redirectToGoogleOAuth,
  registerWithApi,
} from '../stores/auth'
import type { AuthScreenMode } from '../types/admissions'

const { path } = useRoute()
const { activeLang, setLanguage } = useI18n()

function getScreenFromPath(currentPath: string): AuthScreenMode {
  if (currentPath === '/register') return 'register'
  if (currentPath === '/forgot-password') return 'forgot-password'
  return 'login'
}

const activeScreen = ref<AuthScreenMode>(getScreenFromPath(path.value))
const screenOrder: Record<AuthScreenMode, number> = {
  login: 0,
  register: 1,
  'forgot-password': 2,
}
const screenDirection = ref<'forward' | 'backward'>('forward')

watch(activeScreen, (next, prev) => {
  screenDirection.value = screenOrder[next] < screenOrder[prev] ? 'backward' : 'forward'
})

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
const forgotStepOrder: Record<ForgotPasswordStep, number> = {
  email: 0,
  otp: 1,
  'new-password': 2,
}
const forgotStepDirection = ref<'forward' | 'backward'>('forward')

watch(forgotStep, (next, prev) => {
  forgotStepDirection.value =
    forgotStepOrder[next] < forgotStepOrder[prev] ? 'backward' : 'forward'
})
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
const apiError = ref('')
const fieldErrors = ref<Record<string, string>>({})

const passwordStrengthHint = computed(() => {
  const pwd = registerForm.password
  if (!pwd) return 'Use 8+ chars with upper/lowercase, number, and symbol (e.g. Student@123).'
  const checks = [
    pwd.length >= 8,
    /[a-z]/.test(pwd) && /[A-Z]/.test(pwd),
    /\d/.test(pwd),
    /[^A-Za-z0-9]/.test(pwd),
  ]
  const passed = checks.filter(Boolean).length
  if (passed === 4) return 'Strong password — ready to create account.'
  return 'Include 8+ chars, uppercase & lowercase letters, a number, and a symbol.'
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
    fieldErrors.value.email = 'Please enter a valid email address.'
  }
  if (!loginForm.password || loginForm.password.length < 6) {
    fieldErrors.value.password = 'Please enter your password.'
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
      apiError.value = 'Unable to sign in. Please check your connection.'
    }
  } finally {
    isSubmitting.value = false
  }
}

async function handleRegisterSubmit() {
  apiError.value = ''
  fieldErrors.value = {}

  if (!registerForm.name.trim()) {
    fieldErrors.value.name = 'Please enter your full name.'
  }
  if (!registerForm.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerForm.email.trim())) {
    fieldErrors.value.email = 'Please enter a valid email address.'
  }
  if (registerForm.password.length < 8) {
    fieldErrors.value.password = 'Password must be at least 8 characters.'
  }
  if (registerForm.password !== registerForm.confirmPassword) {
    fieldErrors.value.confirmPassword = 'Passwords do not match.'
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
      apiError.value = 'Unable to create account. Please try again.'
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
    fieldErrors.value.forgotEmail = 'Please enter your registered email address.'
    return
  }

  isSubmitting.value = true
  try {
    const res = await forgotPasswordApi({ email })
    forgotSuccess.value =
      res.message || 'A 6-digit verification code has been sent to your email.'
    resetOtp.value = ''
    startResendCooldown(res.retry_after_seconds ?? 60)
    forgotStep.value = 'otp'
  } catch (error) {
    apiError.value =
      error instanceof ApiError
        ? error.message
        : 'Unable to send verification code. Please try again.'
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
      res.message || 'A new 6-digit verification code has been sent to your email.'
    resetOtp.value = ''
    startResendCooldown(res.retry_after_seconds ?? 60)
  } catch (error) {
    apiError.value =
      error instanceof ApiError
        ? error.message
        : 'Unable to resend verification code. Please try again.'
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
    fieldErrors.value.otp = 'Please enter the 6-digit verification code sent to your email.'
    return
  }

  isSubmitting.value = true
  try {
    const res = await verifyResetOtpApi({
      email: forgotEmail.value.trim(),
      otp: resetOtp.value,
    })
    forgotSuccess.value =
      res.message || 'OTP verified successfully. You may now set a new password.'
    forgotStep.value = 'new-password'
  } catch (error) {
    if (error instanceof ApiError) {
      apiError.value = error.message
      if (error.errors?.otp?.[0]) {
        fieldErrors.value.otp = error.errors.otp[0]
      }
    } else {
      apiError.value = 'Unable to verify OTP code. Please try again.'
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
    fieldErrors.value.resetPassword = 'Password must be at least 8 characters.'
  }
  if (resetPasswordForm.password !== resetPasswordForm.confirmPassword) {
    fieldErrors.value.resetConfirmPassword = 'Passwords do not match.'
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
      res.message || 'Your password has been reset successfully. Please sign in.'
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
      apiError.value = 'Unable to reset password. Please try again.'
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
        : 'Unable to start Google Sign-In. Please try again.'
    isGoogleLoading.value = false
  }
}
</script>

<template>
  <main class="min-h-screen bg-[#F5F6FA] flex flex-col justify-between px-4 py-6 sm:py-10">
    <!-- Top Bar: Language Toggle -->
    <div class="w-full max-w-[440px] mx-auto flex items-center justify-between mb-4">
      <div class="flex items-center gap-2.5 min-w-0">
        <img
          src="/images/rupp-logo.png"
          alt="University Logo"
          class="w-10 h-10 object-contain shrink-0"
        />
        <div class="min-w-0">
          <span class="khmer-title block text-[11px] text-[#781D2B] leading-tight truncate">
            ប្រព័ន្ធដាក់ពាក្យចូលរៀនសាកលវិទ្យាល័យ
          </span>
          <span class="block text-[13px] font-bold text-[#1F2937] truncate">
            Online Admission Portal
          </span>
        </div>
      </div>

      <div
        data-no-i18n="true"
        role="group"
        aria-label="Language Switcher"
        class="inline-flex items-center bg-white border border-[#E5E7EB] rounded-lg p-0.5 shrink-0"
      >
        <button
          type="button"
          class="px-2.5 py-1 text-[11.5px] font-semibold rounded-md transition-colors cursor-pointer"
          :class="
            activeLang === 'KH'
              ? 'bg-[#781D2B] text-white'
              : 'text-[#4B5563] hover:text-[#111827]'
          "
          @click="setLanguage('KH')"
        >
          ខ្មែរ
        </button>
        <button
          type="button"
          class="px-2.5 py-1 text-[11.5px] font-semibold rounded-md transition-colors cursor-pointer"
          :class="
            activeLang === 'EN'
              ? 'bg-[#781D2B] text-white'
              : 'text-[#4B5563] hover:text-[#111827]'
          "
          @click="setLanguage('EN')"
        >
          EN
        </button>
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
            Sign In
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
            New Applicant
          </button>
        </SlidingTabs>

        <!-- Heading -->
        <div class="mb-5">
          <h1 class="text-[21px] sm:text-[23px] font-bold text-[#111827] leading-snug">
            {{
              activeScreen === 'login'
                ? 'Welcome back'
                : activeScreen === 'register'
                  ? 'Start your application'
                  : forgotStep === 'otp'
                    ? 'Enter verification code'
                    : forgotStep === 'new-password'
                      ? 'Set a new password'
                      : 'Reset your password'
            }}
          </h1>
          <p class="text-[13.5px] text-[#6B7280] mt-1 leading-relaxed">
            {{
              activeScreen === 'login'
                ? 'Sign in to complete your application, upload payment, or view your Exam Code.'
                : activeScreen === 'register'
                  ? 'Create an account in seconds to fill out your form and receive your Exam Pass.'
                  : forgotStep === 'otp'
                    ? `We sent a 6-digit OTP code to ${forgotEmail.trim()}. Enter it below within 10 minutes.`
                    : forgotStep === 'new-password'
                      ? 'Your OTP is verified. Choose a strong new password for your account.'
                      : 'Enter your registered email address and we will send you a 6-digit OTP code.'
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

        <!-- Google Sign-In (for Login & Register) -->
        <template v-if="activeScreen !== 'forgot-password'">
          <button
            type="button"
            :disabled="isGoogleLoading || isSubmitting"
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
            <span>{{ isGoogleLoading ? 'Connecting to Google...' : 'Continue with Google' }}</span>
          </button>

          <div class="relative my-5 flex items-center">
            <div class="flex-1 border-t border-[#E5E7EB]"></div>
            <span class="px-3 text-[11.5px] font-medium text-[#9CA3AF] uppercase">or with email</span>
            <div class="flex-1 border-t border-[#E5E7EB]"></div>
          </div>
        </template>

        <!-- 1. LOGIN / REGISTER / FORGOT PASSWORD FORMS -->
        <PageSideBySide :direction="screenDirection">
          <!-- 1. LOGIN FORM -->
          <form
            v-if="activeScreen === 'login'"
            key="login"
            class="space-y-4"
            novalidate
            @submit.prevent="handleLoginSubmit"
          >
          <div>
            <label for="portal-login-email" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
              Email Address
            </label>
            <input
              id="portal-login-email"
              v-model="loginForm.email"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="you@example.com"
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
                Password
              </label>
              <button
                type="button"
                class="text-[12.5px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
                @click="switchScreen('forgot-password')"
              >
                Forgot password?
              </button>
            </div>
            <div class="relative">
              <input
                id="portal-login-password"
                v-model="loginForm.password"
                :type="showLoginPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="Enter password"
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
                {{ showLoginPassword ? 'Hide' : 'Show' }}
              </button>
            </div>
            <p v-if="fieldErrors.password" class="mt-1 text-[12px] text-[#DC2626]">
              {{ fieldErrors.password }}
            </p>
          </div>

          <label class="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              v-model="loginForm.rememberMe"
              type="checkbox"
              class="w-4 h-4 accent-[#781D2B] rounded cursor-pointer"
            />
            <span class="text-[13px] text-[#4B5563]">Keep me signed in on this device</span>
          </label>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full h-12 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[15px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-xs"
          >
            <span>{{ isSubmitting ? 'Signing in...' : 'Sign In' }}</span>
          </button>
        </form>

        <!-- 2. REGISTER FORM -->
          <form
            v-else-if="activeScreen === 'register'"
            key="register"
            class="space-y-4"
            novalidate
            @submit.prevent="handleRegisterSubmit"
          >
          <div>
            <label for="portal-reg-name" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
              Full Name (English)
            </label>
            <input
              id="portal-reg-name"
              v-model="registerForm.name"
              type="text"
              autocomplete="name"
              placeholder="e.g. Sokha Chan"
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
              Email Address
            </label>
            <input
              id="portal-reg-email"
              v-model="registerForm.email"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="you@example.com"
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
              Create Password
            </label>
            <div class="relative">
              <input
                id="portal-reg-password"
                v-model="registerForm.password"
                :type="showRegisterPassword ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="Create a strong password"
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
                {{ showRegisterPassword ? 'Hide' : 'Show' }}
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
              Confirm Password
            </label>
            <input
              id="portal-reg-confirm"
              v-model="registerForm.confirmPassword"
              :type="showRegisterPassword ? 'text' : 'password'"
              autocomplete="new-password"
              placeholder="Re-enter password"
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
            <span>{{ isSubmitting ? 'Creating account...' : 'Create Account & Apply' }}</span>
          </button>
        </form>

        <!-- 3. FORGOT / RESET PASSWORD (3-STEP OTP FLOW) -->
          <div v-else key="forgot-password" class="space-y-4">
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
              <span class="truncate">Email</span>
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
              <span class="truncate">Verify OTP</span>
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
              <span class="truncate">New Password</span>
            </div>
          </div>

          <PageSideBySide :direction="forgotStepDirection">
            <!-- Step 1: Enter Email -->
            <form
              v-if="forgotStep === 'email'"
              key="forgot-email"
              class="space-y-4"
              novalidate
              @submit.prevent="handleForgotSubmit"
            >
            <div>
              <label for="portal-forgot-email" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
                Registered Email Address
              </label>
              <input
                id="portal-forgot-email"
                v-model="forgotEmail"
                type="email"
                inputmode="email"
                autocomplete="email"
                placeholder="you@example.com"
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
              {{ isSubmitting ? 'Sending OTP...' : 'Send 6-Digit OTP' }}
            </button>
          </form>

            <!-- Step 2: Enter 6-Digit OTP -->
            <form
              v-else-if="forgotStep === 'otp'"
              key="forgot-otp"
              class="space-y-4"
              novalidate
              @submit.prevent="handleVerifyOtpSubmit"
            >
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label for="portal-reset-otp" class="text-[13px] font-semibold text-[#374151]">
                  6-Digit Verification Code
                </label>
                <button
                  type="button"
                  class="text-[12px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
                  @click="goBackToForgotEmail"
                >
                  Change email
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
              {{ isSubmitting ? 'Verifying...' : 'Verify OTP Code' }}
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
                    ? `Resend OTP in ${resendCooldown}s`
                    : 'Didn’t receive the code? Resend OTP'
                }}
              </button>
            </div>
          </form>

            <!-- Step 3: Set New Password -->
            <form
              v-else
              key="forgot-new-password"
              class="space-y-4"
              novalidate
              @submit.prevent="handleResetPasswordSubmit"
            >
            <div>
              <label for="portal-reset-password" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
                New Password
              </label>
              <div class="relative">
                <input
                  id="portal-reset-password"
                  v-model="resetPasswordForm.password"
                  :type="showResetPassword ? 'text' : 'password'"
                  autocomplete="new-password"
                  placeholder="Minimum 8 characters"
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
                  {{ showResetPassword ? 'Hide' : 'Show' }}
                </button>
              </div>
              <p v-if="fieldErrors.resetPassword" class="mt-1 text-[12px] text-[#DC2626]">
                {{ fieldErrors.resetPassword }}
              </p>
            </div>

            <div>
              <label for="portal-reset-confirm" class="block text-[13px] font-semibold text-[#374151] mb-1.5">
                Confirm New Password
              </label>
              <input
                id="portal-reset-confirm"
                v-model="resetPasswordForm.confirmPassword"
                :type="showResetPassword ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="Re-enter new password"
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
              {{ isSubmitting ? 'Updating password...' : 'Update Password' }}
            </button>
            </form>
          </PageSideBySide>

          <button
            type="button"
            class="w-full py-2.5 text-[13.5px] font-semibold text-[#4B5563] hover:text-[#111827] cursor-pointer"
            @click="switchScreen('login')"
          >
            ← Back to Sign In
          </button>
        </div>
        </PageSideBySide>
      </section>

      <!-- Staff / Admin hint -->
      <p class="text-center text-[12px] text-[#6B7280] mt-4">
        Students, Admission Staff, and Administrators sign in here.
      </p>
    </div>

    <footer class="text-center text-[11.5px] text-[#9CA3AF] mt-6">
      Royal University of Phnom Penh · Admission &amp; Examination System
    </footer>
  </main>
</template>
