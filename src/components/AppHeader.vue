<script setup lang="ts">
import { BookOpen, Monitor, Moon, Sun } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import type { Language } from '../composables/useLanguage'
import { useLanguage } from '../composables/useLanguage'
import { useTheme } from '../composables/useTheme'

const emit = defineEmits<{ openAbout: [] }>()
const { t } = useI18n()
const { language, setLanguage } = useLanguage()
const { preference } = useTheme()

function chooseLanguage(value: Language) {
  setLanguage(value)
}
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <div class="brand">
        <span class="brand-title">{{ $t('brand.title') }}</span>
        <span class="brand-subtitle">{{ $t('brand.english') }}</span>
      </div>

      <div class="header-tools">
        <button
          class="about-link"
          type="button"
          @click="emit('openAbout')"
        >
          <BookOpen :size="15" :stroke-width="1.7" aria-hidden="true" />
          <span>{{ $t('nav.about') }}</span>
        </button>

        <div class="language-switch" role="group" :aria-label="t('nav.language')">
          <button type="button" :aria-pressed="language === 'zh-CN'" @click="chooseLanguage('zh-CN')">中文</button>
          <span aria-hidden="true">/</span>
          <button type="button" :aria-pressed="language === 'en-US'" @click="chooseLanguage('en-US')">EN</button>
        </div>

        <label class="theme-switch">
          <Sun v-if="preference === 'light'" :size="16" :stroke-width="1.7" aria-hidden="true" />
          <Moon v-else-if="preference === 'dark'" :size="16" :stroke-width="1.7" aria-hidden="true" />
          <Monitor v-else :size="16" :stroke-width="1.7" aria-hidden="true" />
          <span class="sr-only">{{ $t('nav.theme') }}</span>
          <select v-model="preference" :aria-label="t('nav.theme')">
            <option value="system">{{ $t('theme.system') }}</option>
            <option value="light">{{ $t('theme.light') }}</option>
            <option value="dark">{{ $t('theme.dark') }}</option>
          </select>
        </label>
      </div>
    </div>
  </header>
</template>
