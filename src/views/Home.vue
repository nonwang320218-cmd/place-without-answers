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
import { requestComment, requestDailyQuestion, requestQuickReplies } from '../services/aiService'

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
const quickReplies = ref<string[]>([])
const quickRepliesLoading = ref(false)
const quickRepliesError = ref('')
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

function getCachedDailyQuestion(languageCode: Language) {
  try {
    return localStorage.getItem(`daily-question:${getTodayKey()}:${languageCode}`)
  } catch {
    dailyNotice.value = t('errors.dailyCache')
    return null
  }
}

function saveCachedDailyQuestion(languageCode: Language, question: string) {
  try {
    localStorage.setItem(`daily-question:${getTodayKey()}:${languageCode}`, question)
  } catch {
    dailyNotice.value = t('errors.dailyCache')
  }
}

function setDailyQuestion(question: string, languageCode: string) {
  const updatedQuestion: Question = activeQuestion.value.id === 0
    ? activeQuestion.value
    : {
        id: 0,
        category: 'humanity',
        zh: { question: '' },
        en: { question: '' },
      }

  if (languageCode === 'zh-CN') updatedQuestion.zh.question = question
  else updatedQuestion.en.question = question
  activeQuestion.value = updatedQuestion
}

async function updateDailyQuestion(languageCode: Language) {
  if (userInteractedWithQuestion && activeQuestion.value.id !== 0) return

  const requestId = ++latestQuestionRequest
  const cachedQuestion = getCachedDailyQuestion(languageCode)
  if (cachedQuestion) {
    if (language.value === languageCode && requestId === latestQuestionRequest)
      setDailyQuestion(cachedQuestion, languageCode)
    return
  }

  try {
    const question = (await requestDailyQuestion(languageCode, getAiErrors())).trim()
    if (!question) throw new Error(t('errors.empty'))

    saveCachedDailyQuestion(languageCode, question)
    if (language.value === languageCode &&
      requestId === latestQuestionRequest &&
      (!userInteractedWithQuestion || activeQuestion.value.id === 0))
      setDailyQuestion(question, languageCode)
  } catch {
    if (language.value === languageCode && requestId === latestQuestionRequest)
      dailyNotice.value = t('errors.dailyQuestion')
  }
}

watch(thought, (value) => {
  if (value.trim()) userInteractedWithQuestion = true
})

watch(language, (languageCode) => {
  if (activeQuestion.value.id === 0)
    void updateDailyQuestion(languageCode)
})

watch([currentQuestionText, language], ([questionText, languageCode]) => {
  if (!questionText.trim()) {
    latestQuickRepliesRequest += 1
    quickReplies.value = []
    quickRepliesLoading.value = false
    quickRepliesError.value = ''
    return
  }

  void loadQuickReplies(questionText, languageCode)
}, { immediate: true })

onMounted(() => {
  void updateDailyQuestion(language.value)
})

async function loadQuickReplies(
  questionText = currentQuestionText.value,
  languageCode = language.value,
) {
  if (!questionText.trim()) return

  const requestId = ++latestQuickRepliesRequest
  quickReplies.value = []
  quickRepliesLoading.value = true
  quickRepliesError.value = ''

  try {
    const replies = await requestQuickReplies(questionText, languageCode, getAiErrors())
    if (requestId === latestQuickRepliesRequest) quickReplies.value = replies
  } catch (reason) {
    if (requestId === latestQuickRepliesRequest)
      quickRepliesError.value = reason instanceof Error ? reason.message : t('errors.unknown')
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
      <span class="quick-replies-label">{{ $t('home.quickReplyPrompt') }}</span>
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
      <div v-else class="quick-replies-error" role="status">
        <span>{{ quickRepliesError || $t('home.quickRepliesError') }}</span>
        <button class="quick-replies-retry" type="button" @click="loadQuickReplies()">
          {{ $t('home.quickRepliesRetry') }}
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
