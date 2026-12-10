<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AIComment from '../components/AIComment.vue'
import QuestionDisplay, { type Question } from '../components/QuestionDisplay.vue'
import ThoughtEditor from '../components/ThoughtEditor.vue'
import type { Language } from '../composables/useLanguage'
import { useLanguage } from '../composables/useLanguage'
import questions from '../data/questions.json'
import quotes from '../data/quotes.json'
import {
  requestComment,
  requestDailyContent,
  requestQuickReplies,
  type DailyContent,
} from '../services/aiService'

const { t, locale } = useI18n()
const { language } = useLanguage()
const allQuestions = questions as Question[]
const activeQuestion = ref(allQuestions[Math.floor(Math.random() * allQuestions.length)]!)
const selectedQuote = quotes[Math.floor(Math.random() * quotes.length)]!
const thought = ref('')
const comment = ref('')
const error = ref('')
const loading = ref(false)
const dailyNotice = ref('')
const quickReplies = ref([
  t('home.quickReplyOne'),
  t('home.quickReplyTwo'),
  t('home.quickReplyThree'),
])
const quickRepliesLoading = ref(false)
const quickRepliesFallback = ref(true)
const canSubmit = computed(() => thought.value.trim().length > 0 && !loading.value)
const currentQuestionText = computed(() =>
  language.value === 'zh-CN' ? activeQuestion.value.zh.question : activeQuestion.value.en.question,
)
let latestQuestionRequest = 0
let latestCommentRequest = 0
let latestQuickRepliesRequest = 0
let userInteractedWithQuestion = false

function getAiErrors() {
  return {
    timeout: t('errors.timeout'),
    connection: t('errors.connection'),
    http: (status: number) => t('errors.http', { status }),
    empty: t('errors.empty'),
    invalidQuickReplies: t('errors.invalidQuickReplies'),
    unknown: t('errors.unknown'),
  }
}

function getTodayKey() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function getFallbackQuickReplies() {
  return [
    t('home.quickReplyOne'),
    t('home.quickReplyTwo'),
    t('home.quickReplyThree'),
  ]
}

function isValidQuickReplies(value: unknown, languageCode: Language): value is string[] {
  if (!Array.isArray(value) || value.length !== 3 ||
      !value.every((reply): reply is string => typeof reply === 'string' && reply.trim().length > 0))
    return false

  const replies = value.map((reply) => reply.trim())
  const normalized = replies.map((reply) =>
    reply.normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase(),
  )
  const tooLong = replies.some((reply) => languageCode === 'zh-CN'
    ? Array.from(reply).length > 10
    : reply.split(/\s+/).length > 6,
  )
  return new Set(normalized).size === 3 && !tooLong
}

function getCachedDailyContent(languageCode: Language): DailyContent | null {
  try {
    const cached = localStorage.getItem(`daily-content:${getTodayKey()}:${languageCode}`)
    if (!cached) return null

    const value: unknown = JSON.parse(cached)
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
    const content = value as { question?: unknown; quickReplies?: unknown }
    if (typeof content.question !== 'string' || !content.question.trim() ||
        !isValidQuickReplies(content.quickReplies, languageCode))
      return null

    return { question: content.question.trim(), quickReplies: content.quickReplies }
  } catch {
    dailyNotice.value = t('errors.dailyCache')
    return null
  }
}

function saveCachedDailyContent(languageCode: Language, content: DailyContent) {
  try {
    localStorage.setItem(
      `daily-content:${getTodayKey()}:${languageCode}`,
      JSON.stringify(content),
    )
  } catch {
    dailyNotice.value = t('errors.dailyCache')
  }
}

function setDailyContent(content: DailyContent, languageCode: Language) {
  const updatedQuestion: Question = activeQuestion.value.id === 0
    ? activeQuestion.value
    : {
        id: 0,
        category: 'humanity',
        zh: { question: '' },
        en: { question: '' },
      }

  if (languageCode === 'zh-CN') updatedQuestion.zh.question = content.question
  else updatedQuestion.en.question = content.question
  activeQuestion.value = updatedQuestion
  quickReplies.value = content.quickReplies
  quickRepliesFallback.value = false
  quickRepliesLoading.value = false
}

async function updateDailyQuestion(languageCode: Language) {
  if (userInteractedWithQuestion && activeQuestion.value.id !== 0) return

  const requestId = ++latestQuestionRequest
  const cachedContent = getCachedDailyContent(languageCode)
  if (cachedContent) {
    if (language.value === languageCode && requestId === latestQuestionRequest)
      setDailyContent(cachedContent, languageCode)
    return
  }

  if (language.value === languageCode) {
    quickReplies.value = []
    quickRepliesLoading.value = true
    quickRepliesFallback.value = false
  }

  try {
    const content = await requestDailyContent(languageCode, getAiErrors())

    saveCachedDailyContent(languageCode, content)
    if (language.value === languageCode &&
      requestId === latestQuestionRequest &&
      (!userInteractedWithQuestion || activeQuestion.value.id === 0))
      setDailyContent(content, languageCode)
  } catch (reason) {
    if (language.value === languageCode && requestId === latestQuestionRequest) {
      console.error('Failed to generate the daily question and quick replies.', reason)
      dailyNotice.value = t('errors.dailyQuestion')
      quickReplies.value = getFallbackQuickReplies()
      quickRepliesFallback.value = true
      quickRepliesLoading.value = false
    }
  }
}

watch(thought, (value) => {
  if (value.trim()) userInteractedWithQuestion = true
})

watch(language, (languageCode) => {
  if (activeQuestion.value.id === 0)
    void updateDailyQuestion(languageCode)
  else
    void loadQuickReplies(currentQuestionText.value, languageCode)
})

onMounted(() => {
  void updateDailyQuestion(language.value)
})

async function loadQuickReplies(
  questionText = currentQuestionText.value,
  languageCode = language.value,
) {
  if (!questionText.trim()) return

  const requestId = ++latestQuickRepliesRequest
  quickReplies.value = getFallbackQuickReplies()
  quickRepliesLoading.value = true
  quickRepliesFallback.value = true

  try {
    const replies = await requestQuickReplies(questionText, languageCode, getAiErrors())
    if (requestId === latestQuickRepliesRequest) {
      quickReplies.value = replies
      quickRepliesFallback.value = false
    }
  } catch (reason) {
    if (requestId === latestQuickRepliesRequest) {
      console.error('Failed to generate quick replies; using generic options.', reason)
      quickReplies.value = getFallbackQuickReplies()
      quickRepliesFallback.value = true
    }
  } finally {
    if (requestId === latestQuickRepliesRequest) quickRepliesLoading.value = false
  }
}

function chooseAnotherQuestion() {
  userInteractedWithQuestion = true
  latestQuestionRequest += 1
  const alternatives = allQuestions.filter((question) => question.id !== activeQuestion.value.id)
  activeQuestion.value = alternatives[Math.floor(Math.random() * alternatives.length)]!
  clearThought()
  void loadQuickReplies(currentQuestionText.value, language.value)
}

function clearThought() {
  latestCommentRequest += 1
  loading.value = false
  thought.value = ''
  comment.value = ''
  error.value = ''
}

async function submitThought(quickReply?: string) {
  const submittedThought = (quickReply ?? thought.value).trim()
  if (!submittedThought || loading.value) return

  thought.value = submittedThought
  loading.value = true
  comment.value = ''
  error.value = ''
  const requestId = ++latestCommentRequest
  const requestedLanguage = language.value
  const questionText = currentQuestionText.value

  try {
    const response = await requestComment(
      questionText,
      submittedThought,
      requestedLanguage,
      getAiErrors(),
    )
    if (requestId === latestCommentRequest) comment.value = response
  } catch (reason) {
    if (requestId === latestCommentRequest)
      error.value = reason instanceof Error ? reason.message : t('errors.unknown')
  } finally {
    if (requestId === latestCommentRequest) loading.value = false
  }
}
</script>

<template>
  <div class="home-page">
    <div class="home-intro">
      <p class="eyebrow">{{ $t('home.eyebrow') }}</p>
      <p class="intro-line">{{ $t('home.intro') }}</p>
      <p class="intro-subtitle">{{ $t('brand.subtitle') }}</p>
    </div>

    <QuestionDisplay :question="activeQuestion" @another="chooseAnotherQuestion" />
    <div v-if="currentQuestionText" class="quick-replies" aria-live="polite">
      <span class="quick-replies-label">
        {{ $t(quickRepliesFallback ? 'home.quickRepliesFallback' : 'home.quickReplyPrompt') }}
      </span>
      <p v-if="quickRepliesLoading" class="quick-replies-status" role="status">
        {{ $t('home.quickRepliesLoading') }}
      </p>
      <div
        v-else-if="quickReplies.length"
        class="quick-replies-options"
        role="group"
        :aria-label="t('home.quickReplyPrompt')"
      >
        <button
          v-for="quickReply in quickReplies"
          :key="quickReply"
          class="quick-reply"
          type="button"
          :disabled="loading"
          @click="submitThought(quickReply)"
        >
          {{ quickReply }}
        </button>
      </div>
    </div>
    <p v-if="dailyNotice" class="daily-notice" role="status">{{ dailyNotice }}</p>

    <ThoughtEditor
      v-model="thought"
      :loading="loading"
      :can-submit="canSubmit"
      @submit="submitThought"
      @clear="clearThought"
    />

    <AIComment
      :comment="comment"
      :question="currentQuestionText"
      :error="error"
      :loading="loading"
      @retry="submitThought"
    />

    <aside class="quiet-note" aria-live="polite">
      <span class="quiet-rule" aria-hidden="true"></span>
      <p>{{ locale === 'zh-CN' ? selectedQuote.zh : selectedQuote.en }}</p>
    </aside>
  </div>
</template>
