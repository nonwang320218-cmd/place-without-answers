<script setup lang="ts">
import { ArrowRight, Shuffle } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { useLanguage } from '../composables/useLanguage'

export interface Question {
  id: number
  category: 'philosophy' | 'absurd' | 'humanity' | 'useless'
  zh: { question: string }
  en: { question: string }
}

defineProps<{ question: Question }>()
defineEmits<{ another: [] }>()

const { t } = useI18n()
const { language } = useLanguage()
</script>

<template>
  <section class="question-section" aria-labelledby="question-text">
    <div class="question-meta">
      <span v-if="question.id === 0" class="question-index">{{ $t('home.dailyTag') }}</span>
      <span v-else class="question-index">{{ String(question.id).padStart(2, '0') }} / 16</span>
      <span class="meta-divider" aria-hidden="true"></span>
      <span class="question-category">{{ $t(`home.categories.${question.category}`) }}</span>
    </div>

    <h1 id="question-text" class="question-text">
      {{ language === 'zh-CN' ? question.zh.question : question.en.question }}
    </h1>

    <button class="another-question" type="button" @click="$emit('another')">
      <Shuffle :size="15" :stroke-width="1.8" aria-hidden="true" />
      <span>{{ $t('home.another') }}</span>
      <ArrowRight :size="14" :stroke-width="1.8" aria-hidden="true" />
    </button>
  </section>
</template>
