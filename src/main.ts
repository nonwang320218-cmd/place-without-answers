import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import App from './App.vue'
import en from './i18n/en-US'
import zh from './i18n/zh-CN'
import { currentLanguage } from './composables/useLanguage'
import './styles/main.css'

const i18n = createI18n({
  legacy: false,
  locale: currentLanguage.value,
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zh,
    'en-US': en,
  },
})

createApp(App).use(i18n).mount('#app')
