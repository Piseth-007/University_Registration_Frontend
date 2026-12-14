<script setup lang="ts">
import QRCode from 'qrcode'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import NumberPopIn from '../common/NumberPopIn.vue'
import SkeletonReveal from '../common/SkeletonReveal.vue'
import SlidingTabs from '../common/SlidingTabs.vue'
import { ApiError } from '../../services/api'
import {
  fetchApplicationKhqrApi,
  verifyApplicationKhqrApi,
  type ApiBakongKhqrPayload,
  type ApiStudentApplication,
} from '../../services/applicationService'

const props = defineProps<{
  applicationId: number
  referenceNumber: string
  paymentStatus?: string | null
}>()

const emit = defineEmits<{
  (e: 'verified', application: ApiStudentApplication): void
  (e: 'loaded', payload: ApiBakongKhqrPayload): void
}>()

const currency = ref<'USD' | 'KHR'>('USD')
const isLoading = ref(true)
const errorMessage = ref('')
const khqr = ref<ApiBakongKhqrPayload | null>(null)
const qrDataUrl = ref('')
const isVerifying = ref(false)
const verifyFeedback = ref('')
const verifyTone = ref<'info' | 'success' | 'error'>('info')
const isDownloading = ref(false)

// Live dynamic countdown & auto-polling timers
const secondsLeft = ref(0)
let countdownTimer: ReturnType<typeof setInterval> | null = null
let pollTimer: ReturnType<typeof setInterval> | null = null

const currencySymbol = computed(() => (currency.value === 'KHR' ? '៛' : '$'))
const isExpired = computed(() => Boolean(khqr.value) && secondsLeft.value <= 0)
const formattedCountdown = computed(() => {
  const total = Math.max(0, secondsLeft.value)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
})

function clearTimers() {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function startDynamicTimers(payload: ApiBakongKhqrPayload) {
  clearTimers()
  const expiresAtMs = new Date(payload.expires_at).getTime()
  const computeRemaining = () =>
    Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000))

  secondsLeft.value = Number.isFinite(expiresAtMs)
    ? computeRemaining()
    : payload.ttl_seconds || 1800

  countdownTimer = setInterval(() => {
    secondsLeft.value = Number.isFinite(expiresAtMs)
      ? computeRemaining()
      : Math.max(0, secondsLeft.value - 1)
    if (secondsLeft.value <= 0) {
      clearTimers()
    }
  }, 1000)

  // Auto-poll Bakong Open API every 5s when live token is configured
  if (payload.bakong_live_enabled && props.paymentStatus !== 'verified') {
    pollTimer = setInterval(() => {
      if (secondsLeft.value <= 0 || props.paymentStatus === 'verified') {
        clearTimers()
        return
      }
      void handleCheckPayment(true)
    }, 5000)
  }
}

async function loadKhqr() {
  if (!props.applicationId) return
  clearTimers()
  isLoading.value = true
  errorMessage.value = ''
  verifyFeedback.value = ''
  try {
    const res = await fetchApplicationKhqrApi(props.applicationId, currency.value)
    khqr.value = res.data
    emit('loaded', res.data)
    qrDataUrl.value = await QRCode.toDataURL(res.data.qr_string, {
      errorCorrectionLevel: 'H',
      margin: 1,
      width: 300,
      color: {
        dark: '#010101',
        light: '#FFFFFF',
      },
    })
    startDynamicTimers(res.data)
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : 'Unable to generate Bakong KHQR code right now.'
  } finally {
    isLoading.value = false
  }
}

async function handleCheckPayment(silent = false) {
  if (!khqr.value || isVerifying.value || isExpired.value) return
  isVerifying.value = true
  if (!silent) verifyFeedback.value = ''
  try {
    const res = await verifyApplicationKhqrApi(props.applicationId, khqr.value.md5)
    if (res.data.paid && res.data.application) {
      clearTimers()
      verifyTone.value = 'success'
      verifyFeedback.value = res.data.message
      emit('verified', res.data.application)
    } else if (!silent) {
      verifyTone.value = 'info'
      verifyFeedback.value = res.data.message
    }
  } catch (error) {
    if (!silent) {
      verifyTone.value = 'error'
      verifyFeedback.value =
        error instanceof ApiError
          ? error.message
          : 'Unable to check Bakong transaction status.'
    }
  } finally {
    isVerifying.value = false
  }
}

async function handleDownloadKhqrPng() {
  if (!khqr.value || !qrDataUrl.value || isDownloading.value) return
  isDownloading.value = true
  try {
    const width = 440
    const height = 610
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, width, height)

    // Official Bakong Red header (#E21A1A) with bottom-right diagonal notch
    ctx.fillStyle = '#E21A1A'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(width, 0)
    ctx.lineTo(width, 108)
    ctx.lineTo(width - 34, 74)
    ctx.lineTo(0, 74)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#FFFFFF'
    ctx.font = '800 28px Inter, Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('KHQR', width / 2, 39)

    ctx.fillStyle = '#111827'
    ctx.textAlign = 'left'
    ctx.font = '600 16px Inter, Arial, sans-serif'
    ctx.fillText(khqr.value.merchant_name, 36, 118)

    ctx.font = '800 30px Inter, Arial, sans-serif'
    ctx.fillText(khqr.value.formatted_amount, 36, 158)
    const amountWidth = ctx.measureText(khqr.value.formatted_amount).width
    ctx.font = '600 15px Inter, Arial, sans-serif'
    ctx.fillStyle = '#4B5563'
    ctx.fillText(khqr.value.currency, 36 + amountWidth + 8, 162)

    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = 1.5
    ctx.setLineDash([8, 8])
    ctx.beginPath()
    ctx.moveTo(0, 198)
    ctx.lineTo(width, 198)
    ctx.stroke()
    ctx.setLineDash([])

    const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = qrDataUrl.value
    })
    const qrSize = 290
    const qrX = (width - qrSize) / 2
    const qrY = 230
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize)

    const cx = width / 2
    const cy = qrY + qrSize / 2
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.arc(cx, cy, 28, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#111827'
    ctx.beginPath()
    ctx.arc(cx, cy, 22, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#FFFFFF'
    ctx.font = '800 22px Inter, Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(currencySymbol.value, cx, cy + 1)

    ctx.fillStyle = '#6B7280'
    ctx.font = '600 13px Inter, Arial, sans-serif'
    ctx.fillText(`Bill Ref: ${khqr.value.bill_number}`, width / 2, 558)

    const pngUrl = canvas.toDataURL('image/png')
    const link = document.createElement('a')
    link.href = pngUrl
    link.download = `KHQR-${khqr.value.bill_number}-${khqr.value.currency}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  } finally {
    isDownloading.value = false
  }
}

watch(currency, () => {
  void loadKhqr()
})

watch(
  () => props.applicationId,
  () => {
    void loadKhqr()
  },
)

onMounted(() => {
  void loadKhqr()
})

onBeforeUnmount(() => {
  clearTimers()
})
</script>

<template>
  <div class="flex flex-col items-center gap-3 w-full max-w-[300px] mx-auto">
    <!-- Currency Switcher (USD / KHR) & Live Expiry Pill -->
    <div class="w-full flex items-center justify-between gap-2">
      <SlidingTabs
        :model-value="currency"
        indicator-class="bg-[#E21A1A] rounded-lg"
        class="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E5E7EB] shadow-2xs"
      >
        <button
          type="button"
          :data-tab-active="currency === 'USD' ? 'true' : undefined"
          class="t-tab px-3 py-1 rounded-lg text-[11.5px] font-bold transition-colors cursor-pointer"
          :class="
            currency === 'USD'
              ? 'text-white'
              : 'text-[#4B5563] hover:text-[#111827]'
          "
          @click="currency = 'USD'"
        >
          USD ($)
        </button>
        <button
          type="button"
          :data-tab-active="currency === 'KHR' ? 'true' : undefined"
          class="t-tab px-3 py-1 rounded-lg text-[11.5px] font-bold transition-colors cursor-pointer"
          :class="
            currency === 'KHR'
              ? 'text-white'
              : 'text-[#4B5563] hover:text-[#111827]'
          "
          @click="currency = 'KHR'"
        >
          KHR (៛)
        </button>
      </SlidingTabs>

      <span
        v-if="khqr && !isLoading"
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border"
        :class="
          isExpired
            ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
            : 'bg-white text-[#374151] border-[#E5E7EB]'
        "
      >
        <span
          class="w-1.5 h-1.5 rounded-full"
          :class="isExpired ? 'bg-[#DC2626]' : 'bg-[#16A34A] animate-pulse'"
        ></span>
        <span>{{ isExpired ? 'Expired' : formattedCountdown }}</span>
      </span>
    </div>

    <!-- Official Bakong KHQR Digital Payment Card -->
    <div
      class="w-full bg-white rounded-[20px] border border-[#E5E7EB] shadow-[0_10px_30px_rgba(17,24,39,0.09)] overflow-hidden"
    >
      <!-- Official Red KHQR Header with Signature Bottom-Right Folded Notch -->
      <div class="relative bg-[#E21A1A] h-[54px] flex items-center justify-center">
        <img
          src="/images/khqr/khqr-logo-white.svg"
          alt="KHQR"
          class="h-[22px] w-auto object-contain select-none"
        />
        <svg
          viewBox="0 0 26 26"
          class="w-[26px] h-[26px] absolute right-0 -bottom-[25px] pointer-events-none"
          aria-hidden="true"
        >
          <polygon points="0,0 26,0 26,26" fill="#E21A1A" />
        </svg>
      </div>

      <!-- Merchant Name & Dynamic Amount -->
      <div class="px-6 pt-5 pb-4 text-left">
        <p class="text-[12.5px] font-semibold text-[#111827] tracking-tight truncate">
          {{ khqr?.merchant_name || 'ROYAL UNIVERSITY OF PHNOM PENH' }}
        </p>
        <div class="flex items-baseline gap-1.5 mt-1">
          <span class="text-[26px] font-extrabold text-[#111827] leading-none tracking-tight">
            <NumberPopIn
              :value="khqr ? khqr.formatted_amount : currency === 'KHR' ? '60,000' : '15.00'"
              stagger-mode="decimal"
            />
          </span>
          <span class="text-[13px] font-bold text-[#4B5563]">
            {{ khqr?.currency || currency }}
          </span>
        </div>
      </div>

      <!-- Official Dashed Divider -->
      <div class="border-t border-dashed border-black/30"></div>

      <!-- Real Scannable QR Matrix + Centered Bakong Currency Emblem -->
      <div class="px-6 py-5 flex flex-col items-center">
        <div
          v-if="errorMessage && !isLoading"
          class="w-full p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12px] text-center"
        >
          <p>{{ errorMessage }}</p>
          <button
            type="button"
            class="mt-2 px-3 py-1 rounded-lg bg-white border border-[#FECACA] font-semibold cursor-pointer"
            @click="loadKhqr"
          >
            Retry
          </button>
        </div>

        <SkeletonReveal
          v-else
          mode="stack"
          :loading="isLoading"
          aria-label="Generating dynamic Bakong KHQR"
        >
          <template #skeleton>
            <div class="w-[216px] h-[216px] rounded-xl bg-[#F3F4F6] p-4 flex flex-col items-center justify-center gap-3">
              <div class="grid grid-cols-3 gap-2 w-28 h-28">
                <span class="t-skel-box"></span>
                <span class="t-skel-bar h-full"></span>
                <span class="t-skel-box"></span>
                <span class="t-skel-bar h-full"></span>
                <span class="t-skel-circle w-8 h-8 m-auto"></span>
                <span class="t-skel-bar h-full"></span>
                <span class="t-skel-box"></span>
                <span class="t-skel-bar h-full"></span>
                <span class="t-skel-box"></span>
              </div>
              <span class="text-[11.5px] font-medium text-[#6B7280]">
                Generating Dynamic KHQR…
              </span>
            </div>
          </template>

          <div class="relative w-[216px] h-[216px] flex items-center justify-center">
            <img
              v-if="qrDataUrl"
              :src="qrDataUrl"
              :alt="`Dynamic Bakong KHQR for ${referenceNumber}`"
              class="w-full h-full object-contain rounded-lg transition-opacity"
              :class="isExpired ? 'opacity-20 blur-[2px]' : ''"
            />

            <!-- Centered Circular Currency Emblem ($ or ៛) -->
            <div
              v-if="qrDataUrl && !isExpired"
              class="absolute w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-xs"
              aria-hidden="true"
            >
              <span
                class="w-8 h-8 rounded-full bg-[#111827] text-white text-[15px] font-extrabold flex items-center justify-center leading-none"
              >
                {{ currencySymbol }}
              </span>
            </div>

            <!-- Expired Dynamic QR Overlay -->
            <div
              v-if="isExpired"
              class="absolute inset-0 flex flex-col items-center justify-center text-center p-3"
            >
              <p class="text-[12.5px] font-bold text-[#991B1B]">Dynamic QR Expired</p>
              <button
                type="button"
                class="mt-2 px-3.5 py-2 rounded-xl bg-[#E21A1A] hover:bg-[#B91C1C] text-white text-[12px] font-bold shadow-sm cursor-pointer"
                @click="loadKhqr"
              >
                Regenerate KHQR
              </button>
            </div>
          </div>
        </SkeletonReveal>

        <p class="text-[11px] font-medium text-[#6B7280] mt-3 text-center">
          Dynamic KHQR • Scan with <strong class="text-[#111827]">Bakong</strong>, ABA, ACLEDA, or Wing
        </p>
      </div>
    </div>

    <!-- Action Buttons: Save PNG, Regenerate, & Live Bakong Verification -->
    <div class="w-full flex flex-col gap-2">
      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          :disabled="!qrDataUrl || isDownloading || isExpired"
          class="h-9 px-3 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] disabled:opacity-50 text-[12px] font-semibold text-[#1F2937] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          @click="handleDownloadKhqrPng"
        >
          <span>{{ isDownloading ? 'Saving…' : 'Save PNG' }}</span>
        </button>

        <button
          type="button"
          :disabled="isLoading"
          class="h-9 px-3 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] disabled:opacity-50 text-[12px] font-semibold text-[#1F2937] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          @click="loadKhqr"
        >
          <span>Regenerate QR</span>
        </button>
      </div>

      <button
        v-if="khqr?.bakong_live_enabled && paymentStatus !== 'verified' && !isExpired"
        type="button"
        :disabled="isVerifying"
        class="w-full h-9 px-3.5 rounded-xl bg-[#166534] hover:bg-[#14532D] disabled:opacity-50 text-white text-[12.5px] font-semibold transition-colors cursor-pointer"
        @click="handleCheckPayment(false)"
      >
        {{ isVerifying ? 'Checking Bakong…' : 'Check Payment Status' }}
      </button>

      <p
        v-if="khqr?.bakong_live_enabled && paymentStatus !== 'verified' && !isExpired && !verifyFeedback"
        class="text-[11px] text-[#166534] text-center font-medium"
      >
        Auto-checking Bakong payment every 5 seconds…
      </p>

      <p
        v-if="verifyFeedback"
        class="text-[11.5px] font-medium text-center px-2.5 py-1.5 rounded-lg"
        :class="
          verifyTone === 'success'
            ? 'bg-[#ECFDF5] text-[#166534]'
            : verifyTone === 'error'
              ? 'bg-[#FEF2F2] text-[#991B1B]'
              : 'bg-[#F3F4F6] text-[#374151]'
        "
      >
        {{ verifyFeedback }}
      </p>
    </div>
  </div>
</template>
