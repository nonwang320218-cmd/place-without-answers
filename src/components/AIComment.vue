<script setup lang="ts">
import { ref, watch } from 'vue'
import { Sparkles } from 'lucide-vue-next'

const props = defineProps<{
  comments: string[]
  question: string
  error: string
  loading: boolean
}>()
const selectedCommentIndex = ref<number | null>(null)

const emit = defineEmits<{
  retry: []
  choicesShown: []
}>()

watch(() => props.comments, () => {
  selectedCommentIndex.value = null
  if (props.comments.length > 1) emit('choicesShown')
}, { flush: 'post' })
</script>

<template>
  <section
    v-if="props.loading || props.comments.length || props.error"
    class="comment-section"
    aria-live="polite"
    aria-atomic="true"
    aria-labelledby="comment-heading"
  >
    <div class="comment-heading-row">
      <span class="comment-mark"><Sparkles :size="15" :stroke-width="1.7" aria-hidden="true" /></span>
      <h2 id="comment-heading">{{ props.error ? $t('home.errorLabel') : $t('home.replyLabel') }}</h2>
      <span class="comment-question">{{ props.question }}</span>
    </div>

    <div v-if="props.loading" class="comment-loading">
      <span class="loading-line"></span>
      <span class="loading-line short"></span>
      <span class="sr-only">{{ $t('home.loading') }}</span>
    </div>
    <p v-else-if="props.error" class="comment-error" role="alert">
      {{ props.error }}
      <button class="retry-button" type="button" @click="$emit('retry')">{{ $t('home.errorRetry') }}</button>
    </p>
    <blockquote v-else-if="props.comments.length === 1" class="comment-text">
      {{ props.comments[0] }}
    </blockquote>
    <div v-else-if="props.comments.length > 1" class="comment-choices">
      <p class="comment-choice-prompt">{{ $t('home.chooseCommentPrompt') }}</p>
      <div class="comment-choice-list" role="group" :aria-label="$t('home.chooseCommentPrompt')">
        <button
          v-for="(comment, index) in props.comments"
          :key="`${index}-${comment}`"
          class="comment-choice"
          :class="{ selected: selectedCommentIndex === index }"
          type="button"
          :aria-pressed="selectedCommentIndex === index"
          @click="selectedCommentIndex = index"
        >
          <span>{{ comment }}</span>
          <span v-if="selectedCommentIndex === index" class="comment-choice-selected">
            {{ $t('home.selectedComment') }}
          </span>
        </button>
      </div>
    </div>
  </section>
</template>
