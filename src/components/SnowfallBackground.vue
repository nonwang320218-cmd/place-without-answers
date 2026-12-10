<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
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
}

const canvas = ref<HTMLCanvasElement | null>(null)
const { activeTheme } = useTheme()
const flakes: Flake[] = []
const pointer = { x: 0, y: 0, active: false }
let context: CanvasRenderingContext2D | null = null
let frame = 0
let lastFrame = 0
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
    }
    resetFlake(flake, false)
    flakes.push(flake)
  }
  flakes.length = Math.min(flakes.length, count)
  draw(0)
}

function draw(elapsed: number) {
  if (!context) return
  context.clearRect(0, 0, width, height)

  for (const flake of flakes) {
    if (elapsed > 0) {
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

    context.globalAlpha = flake.opacity
    context.fillStyle = color
    context.beginPath()
    context.arc(flake.x, flake.y, flake.size / 2, 0, Math.PI * 2)
    context.fill()
  }

  context.globalAlpha = 1
}

function animate(timestamp: number) {
  const elapsed = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 1 / 60
  lastFrame = timestamp
  draw(elapsed)
  frame = window.requestAnimationFrame(animate)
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
