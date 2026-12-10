<script setup lang="ts">
import { Sparkles } from 'lucide-vue-next'

defineProps<{
  comment: string
  question: string
  error: string
  loading: boolean
}>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <section
    v-if="loading || comment || error"
    class="comment-section"
    aria-live="polite"
    aria-atomic="true"
    aria-labelledby="comment-heading"
  >
    <div class="comment-heading-row">
      <span class="comment-mark"><Sparkles :size="15" :stroke-width="1.7" aria-hidden="true" /></span>
      <h2 id="comment-heading">{{ error ? $t('home.errorLabel') : $t('home.replyLabel') }}</h2>
      <span class="comment-question">{{ question }}</span>
    </div>

    <div v-if="loading" class="comment-loading">
      <span class="loading-line"></span>
      <span class="loading-line short"></span>
      <span class="sr-only">{{ $t('home.loading') }}</span>
    </div>
    <p v-else-if="error" class="comment-error" role="alert">
      {{ error }}
      <button class="retry-button" type="button" @click="$emit('retry')">{{ $t('home.errorRetry') }}</button>
    </p>
    <blockquote v-else class="comment-text">{{ comment }}</blockquote>
  </section>
</template>
