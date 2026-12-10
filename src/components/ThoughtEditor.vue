<script setup lang="ts">
import { ArrowUpRight, Eraser } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'

defineProps<{
  modelValue: string
  loading: boolean
  canSubmit: boolean
}>()
const emit = defineEmits<{
  'update:modelValue': [value: string]
  submit: []
  clear: []
}>()
const { t } = useI18n()
</script>

<template>
  <form class="thought-editor" @submit.prevent="emit('submit')">
    <label class="editor-label" for="thought-input">{{ $t('home.editorLabel') }}</label>
    <textarea
      id="thought-input"
      :value="modelValue"
      rows="5"
      :placeholder="t('home.placeholder')"
      :disabled="loading"
      @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
      @keydown.enter.exact.prevent="emit('submit')"
    ></textarea>

    <div class="editor-bottom">
      <span class="keyboard-hint">{{ $t('home.shortcut') }}</span>
      <div class="editor-actions">
        <button class="clear-button" type="button" :disabled="!modelValue || loading" @click="emit('clear')">
          <Eraser :size="15" :stroke-width="1.7" aria-hidden="true" />
          <span>{{ $t('home.clear') }}</span>
        </button>
        <button class="submit-button" type="submit" :disabled="!canSubmit">
          <span>{{ loading ? $t('home.loading') : $t('home.submit') }}</span>
          <ArrowUpRight v-if="!loading" :size="17" :stroke-width="1.8" aria-hidden="true" />
          <span v-else class="loading-dots" aria-hidden="true">···</span>
        </button>
      </div>
    </div>
  </form>
</template>
