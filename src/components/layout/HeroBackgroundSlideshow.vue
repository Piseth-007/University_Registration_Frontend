<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

export type HeroSlideKey = 'campus' | 'heritage' | 'walkway' | 'graduation'

export interface HeroSlideItem {
  key: HeroSlideKey
  src: string
  alt: string
  objectPosition: string
}

const DEFAULT_SLIDES: HeroSlideItem[] = [
  {
    key: 'campus',
    src: '/images/hero-campus.webp',
    alt: 'Royal University of Phnom Penh Main Campus',
    objectPosition: 'center 86%',
  },
  {
    key: 'heritage',
    src: '/images/about/about-hero.jpg',
    alt: 'Royal University of Phnom Penh Heritage Campus',
    objectPosition: 'center center',
  },
  {
    key: 'walkway',
    src: '/images/about/overview-walkway.jpg',
    alt: 'University Campus Walkway and Grounds',
    objectPosition: 'center 40%',
  },
  {
    key: 'graduation',
    src: '/images/graduation.jpg',
    alt: 'University Academic Life and Graduation',
    objectPosition: 'center 35%',
  },
]

const props = withDefaults(
  defineProps<{
    startWith?: HeroSlideKey
    slides?: HeroSlideItem[]
    overlayClass?: string
    intervalMs?: number
    fadeMs?: number
    showIndicators?: boolean
  }>(),
  {
    startWith: 'campus',
    overlayClass:
      'bg-[linear-gradient(90deg,rgba(32,14,18,0.88)_0%,rgba(120,29,43,0.68)_46%,rgba(37,37,37,0.22)_100%)]',
    intervalMs: 6200,
    fadeMs: 1800,
    showIndicators: true,
  },
)

const orderedSlides = computed<HeroSlideItem[]>(() => {
  if (props.slides && props.slides.length > 0) {
    return props.slides
  }
  const startIdx = DEFAULT_SLIDES.findIndex((s) => s.key === props.startWith)
  if (startIdx <= 0) return DEFAULT_SLIDES
  return [
    ...DEFAULT_SLIDES.slice(startIdx),
    ...DEFAULT_SLIDES.slice(0, startIdx),
  ]
})

const activeIndex = ref(0)
const outgoingIndex = ref<number | null>(null)
const progressKey = ref(0)

let slideTimer: ReturnType<typeof setInterval> | null = null
let outgoingCleanupTimer: ReturnType<typeof setTimeout> | null = null

const zoomDurationMs = computed(() => props.intervalMs + props.fadeMs)

function transitionToSlide(nextIndex: number) {
  const total = orderedSlides.value.length
  if (total <= 1) return

  const normalizedNext = ((nextIndex % total) + total) % total
  if (normalizedNext === activeIndex.value) return

  outgoingIndex.value = activeIndex.value
  activeIndex.value = normalizedNext
  progressKey.value += 1

  if (outgoingCleanupTimer) {
    clearTimeout(outgoingCleanupTimer)
  }
  outgoingCleanupTimer = setTimeout(() => {
    outgoingIndex.value = null
  }, props.fadeMs + 120)
}

function advanceSlide() {
  transitionToSlide(activeIndex.value + 1)
}

function startAutoPlay() {
  stopAutoPlay()
  if (orderedSlides.value.length <= 1) return
  slideTimer = setInterval(advanceSlide, props.intervalMs)
}

function stopAutoPlay() {
  if (slideTimer) {
    clearInterval(slideTimer)
    slideTimer = null
  }
}

function selectSlide(index: number) {
  if (index === activeIndex.value) return
  transitionToSlide(index)
  startAutoPlay()
}

onMounted(() => {
  startAutoPlay()
})

onBeforeUnmount(() => {
  stopAutoPlay()
  if (outgoingCleanupTimer) {
    clearTimeout(outgoingCleanupTimer)
    outgoingCleanupTimer = null
  }
})
</script>

<template>
  <!-- Background Image Slides & Editorial Gradient Overlay -->
  <div class="absolute inset-0 z-1 overflow-hidden pointer-events-none select-none">
    <div
      v-for="(slide, idx) in orderedSlides"
      :key="slide.key"
      class="hero-slide-layer absolute inset-0"
      :class="{
        'is-active': idx === activeIndex,
        'is-outgoing': idx === outgoingIndex,
      }"
      :style="{
        transitionDuration: `${fadeMs}ms`,
      }"
    >
      <img
        :src="slide.src"
        :alt="slide.alt"
        loading="eager"
        decoding="async"
        class="hero-slide-image w-full h-full object-cover block select-none"
        :class="{
          'is-zooming': idx === activeIndex || idx === outgoingIndex,
        }"
        :style="{
          objectPosition: slide.objectPosition,
          animationDuration: `${zoomDurationMs}ms`,
        }"
      />
    </div>

    <!-- Multi-Stop Editorial Overlay -->
    <div class="absolute inset-0 z-2" :class="overlayClass"></div>
  </div>

  <!-- Minimal Slide Indicators -->
  <div
    v-if="showIndicators && orderedSlides.length > 1"
    class="absolute bottom-3.5 left-0 right-0 z-3 pointer-events-none"
  >
    <div class="container-layout flex justify-end">
      <div
        class="inline-flex items-center gap-1.5 pointer-events-auto"
        role="tablist"
        aria-label="Hero background slides"
      >
        <button
          v-for="(slide, idx) in orderedSlides"
          :key="slide.key"
          type="button"
          role="tab"
          :aria-selected="idx === activeIndex"
          :aria-label="`Show slide ${idx + 1}`"
          class="group relative h-1.25 rounded-full overflow-hidden transition-all duration-500 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white"
          :class="
            idx === activeIndex
              ? 'w-8 bg-white/30'
              : 'w-2.5 bg-white/35 hover:bg-white/60'
          "
          @click="selectSlide(idx)"
        >
          <span
            v-if="idx === activeIndex"
            :key="progressKey"
            class="hero-indicator-progress block h-full w-full bg-white rounded-full origin-left"
            :style="{ animationDuration: `${intervalMs}ms` }"
          ></span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hero-slide-layer {
  opacity: 0;
  z-index: 0;
  transition: none;
  will-change: opacity;
}

.hero-slide-layer.is-outgoing {
  opacity: 1;
  z-index: 1;
  transition: none;
}

.hero-slide-layer.is-active {
  opacity: 1;
  z-index: 2;
  transition-property: opacity;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
}

.hero-slide-image {
  transform: scale(1) translateZ(0);
  backface-visibility: hidden;
  will-change: transform;
}

.hero-slide-image.is-zooming {
  animation-name: heroKenBurnsZoom;
  animation-timing-function: cubic-bezier(0.3, 0.05, 0.4, 1);
  animation-fill-mode: forwards;
}

@keyframes heroKenBurnsZoom {
  0% {
    transform: scale(1) translateZ(0);
  }
  100% {
    transform: scale(1.09) translateZ(0);
  }
}

.hero-indicator-progress {
  animation-name: heroSlideProgress;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}

@keyframes heroSlideProgress {
  0% {
    transform: scaleX(0);
  }
  100% {
    transform: scaleX(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-slide-image.is-zooming {
    animation: none;
    transform: scale(1);
  }

  .hero-slide-layer {
    transition-duration: 400ms !important;
  }
}
</style>
