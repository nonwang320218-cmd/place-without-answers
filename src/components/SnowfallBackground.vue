<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTheme } from '../composables/useTheme'

interface Flake {
  x: number
  y: number
  size: number
  speed: number
  drift: number
  opacity: number
  velocityX: number
  velocityY: number
  gatherStartX: number
  gatherStartY: number
  gatherX: number
  gatherY: number
  scatterX: number
  scatterY: number
}

const props = defineProps<{ focusTrigger: number }>()
const canvas = ref<HTMLCanvasElement | null>(null)
const { activeTheme } = useTheme()
const flakes: Flake[] = []
const pointer = { x: 0, y: 0, active: false }
const gatherDuration = 1000
const holdDuration = 300
const scatterDuration = 900
let context: CanvasRenderingContext2D | null = null
let frame = 0
let lastFrame = 0
let focusBurstStartedAt = 0
let width = 0
let height = 0
let pixelRatio = 1
let color = '#c2ddf3'
let motionPreference: MediaQueryList | null = null

function resetFlake(flake: Flake, startAbove: boolean) {
  flake.x = Math.random() * width
  flake.y = startAbove ? -flake.size : Math.random() * height
  flake.velocityX = 0
  flake.velocityY = 0
}

function resizeCanvas() {
  if (!canvas.value || !context) return

  focusBurstStartedAt = 0
  width = window.innerWidth
  height = window.innerHeight
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.value.width = Math.round(width * pixelRatio)
  canvas.value.height = Math.round(height * pixelRatio)
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

  const count = window.matchMedia('(max-width: 640px)').matches ? 38 : 82
  while (flakes.length < count) {
    const size = 2 + Math.random() * 3
    const flake: Flake = {
      x: 0,
      y: 0,
      size,
      speed: 18 + Math.random() * 36,
      drift: (Math.random() - 0.5) * 12,
      opacity: 0.3 + Math.random() * 0.4,
      velocityX: 0,
      velocityY: 0,
      gatherStartX: 0,
      gatherStartY: 0,
      gatherX: 0,
      gatherY: 0,
      scatterX: 0,
      scatterY: 0,
    }
    resetFlake(flake, false)
    flakes.push(flake)
  }
  flakes.length = Math.min(flakes.length, count)
  draw(0)
}

function draw(elapsed: number, timestamp = performance.now()) {
  if (!context) return
  context.clearRect(0, 0, width, height)

  const burstElapsed = focusBurstStartedAt ? timestamp - focusBurstStartedAt : Infinity
  const burstDuration = gatherDuration + holdDuration + scatterDuration
  const burstActive = burstElapsed < burstDuration
  if (focusBurstStartedAt && !burstActive) {
    focusBurstStartedAt = 0
    for (const flake of flakes) {
      flake.velocityX = 0
      flake.velocityY = 0
    }
  }

  for (const flake of flakes) {
    if (burstActive) {
      if (burstElapsed < gatherDuration) {
        const progress = burstElapsed / gatherDuration
        const easedProgress = 1 - Math.pow(1 - progress, 3)
        flake.x = flake.gatherStartX + (flake.gatherX - flake.gatherStartX) * easedProgress
        flake.y = flake.gatherStartY + (flake.gatherY - flake.gatherStartY) * easedProgress
      } else if (burstElapsed < gatherDuration + holdDuration) {
        flake.x = flake.gatherX
        flake.y = flake.gatherY
      } else {
        const progress = Math.min(
          (burstElapsed - gatherDuration - holdDuration) / scatterDuration,
          1,
        )
        const distance = 170 * progress
        flake.x = flake.gatherX + flake.scatterX * distance
        flake.y = flake.gatherY + flake.scatterY * distance + 36 * progress * progress
      }
    } else if (elapsed > 0) {
      if (pointer.active) {
        const dx = flake.x - pointer.x
        const dy = flake.y - pointer.y
        const distanceSquared = dx * dx + dy * dy
        if (distanceSquared < 130 * 130) {
          const distance = Math.max(Math.sqrt(distanceSquared), 1)
          const force = (1 - distance / 130) * 150
          flake.velocityX += (dx / distance) * force * elapsed
          flake.velocityY += (dy / distance) * force * elapsed
        } else {
          const damping = Math.pow(0.96, elapsed * 60)
          flake.velocityX *= damping
          flake.velocityY *= damping
        }
      } else {
        const damping = Math.pow(0.96, elapsed * 60)
        flake.velocityX *= damping
        flake.velocityY *= damping
      }

      flake.x += (flake.velocityX + flake.drift) * elapsed
      flake.y += (flake.speed + flake.velocityY) * elapsed
      if (flake.y > height + flake.size || flake.x > width + flake.size || flake.x < -flake.size)
        resetFlake(flake, true)
    }

    context.globalAlpha = burstActive ? Math.min(flake.opacity + 0.3, 1) : flake.opacity
    context.fillStyle = color
    context.shadowColor = color
    context.shadowBlur = burstActive ? 7 : 0
    context.beginPath()
    context.arc(
      flake.x,
      flake.y,
      burstActive ? flake.size * 0.7 : flake.size / 2,
      0,
      Math.PI * 2,
    )
    context.fill()
  }

  context.globalAlpha = 1
  context.shadowBlur = 0
}

function animate(timestamp: number) {
  const elapsed = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 1 / 60
  lastFrame = timestamp
  draw(elapsed, timestamp)
  frame = window.requestAnimationFrame(animate)
}

async function gatherAtCommentChoices() {
  if (!context || motionPreference?.matches || document.hidden) return

  await nextTick()
  const choices = Array.from(document.querySelectorAll<HTMLElement>('.comment-choice'))
    .slice(0, 2)
    .map((element) => element.getBoundingClientRect())
  if (choices.length !== 2) return

  const pointsPerChoice = Math.ceil(flakes.length / choices.length)
  flakes.forEach((flake, index) => {
    const choiceIndex = index % choices.length
    const choice = choices[choiceIndex]!
    const pointIndex = Math.floor(index / choices.length)
    const angle = (pointIndex / pointsPerChoice) * Math.PI * 2
    const centerX = choice.left + choice.width / 2
    const centerY = choice.top + choice.height / 2
    const radiusX = choice.width / 2 + 18 + Math.random() * 8
    const radiusY = choice.height / 2 + 18 + Math.random() * 8

    flake.gatherStartX = flake.x
    flake.gatherStartY = flake.y
    flake.gatherX = centerX + Math.cos(angle) * radiusX
    flake.gatherY = centerY + Math.sin(angle) * radiusY

    const scatterAngle = angle + (Math.random() - 0.5) * 0.9
    flake.scatterX = Math.cos(scatterAngle)
    flake.scatterY = Math.sin(scatterAngle)
  })

  focusBurstStartedAt = performance.now()
  if (!frame) startAnimation()
}

function startAnimation() {
  if (!frame && !document.hidden && !motionPreference?.matches)
    frame = window.requestAnimationFrame(animate)
  else if (motionPreference?.matches)
    draw(0)
}

function stopAnimation() {
  if (frame) window.cancelAnimationFrame(frame)
  frame = 0
  lastFrame = 0
}

function onPointerMove(event: PointerEvent) {
  pointer.x = event.clientX
  pointer.y = event.clientY
  pointer.active = true
}

function onPointerLeave() {
  pointer.active = false
}

function onVisibilityChange() {
  if (document.hidden) stopAnimation()
  else startAnimation()
}

function onMotionPreferenceChange() {
  stopAnimation()
  startAnimation()
}

watch(activeTheme, (theme) => {
  color = theme === 'light' ? '#3d3b36' : '#c2ddf3'
  draw(0)
}, { immediate: true })

watch(() => props.focusTrigger, () => {
  void gatherAtCommentChoices()
})

onMounted(() => {
  context = canvas.value?.getContext('2d') ?? null
  if (!context) return

  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  resizeCanvas()
  motionPreference.addEventListener('change', onMotionPreferenceChange)
  window.addEventListener('resize', resizeCanvas)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('blur', onPointerLeave)
  document.addEventListener('visibilitychange', onVisibilityChange)
  startAnimation()
})

onBeforeUnmount(() => {
  stopAnimation()
  window.removeEventListener('resize', resizeCanvas)
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('blur', onPointerLeave)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  motionPreference?.removeEventListener('change', onMotionPreferenceChange)
})
</script>

<template>
  <canvas ref="canvas" class="snowfall-canvas" aria-hidden="true"></canvas>
</template>
