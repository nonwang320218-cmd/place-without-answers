<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AboutView from './views/AboutView.vue'
import Home from './views/Home.vue'
import AppHeader from './components/AppHeader.vue'
import SnowfallBackground from './components/SnowfallBackground.vue'
import { useLanguage } from './composables/useLanguage'
import { useTheme } from './composables/useTheme'
import { initializeAnalytics } from './services/analytics'

const { locale } = useI18n()
const { language } = useLanguage()
useTheme()
initializeAnalytics()
watch(language, (value) => {
  locale.value = value
  document.documentElement.lang = value
}, { immediate: true })

const currentPage = ref<'home' | 'about'>('home')
const snowfallFocusTrigger = ref(0)

function focusSnowfallOnChoices() {
  snowfallFocusTrigger.value += 1
}
</script>

<template>
  <div class="site-shell">
    <SnowfallBackground :focus-trigger="snowfallFocusTrigger" />
    <AppHeader @open-about="currentPage = 'about'" />
    <main v-show="currentPage === 'home'" class="site-main">
      <Home @comment-choices-shown="focusSnowfallOnChoices" />
    </main>
    <main v-show="currentPage === 'about'" class="site-main about-main">
      <AboutView @close="currentPage = 'home'" />
    </main>
    <footer class="site-footer">
      <span>{{ $t('footer.note') }}</span>
      <span>{{ $t('footer.copyright') }}</span>
    </footer>
  </div>
</template>
