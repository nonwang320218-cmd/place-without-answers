<script setup lang="ts">
import { ArrowLeft, Feather } from 'lucide-vue-next'

const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <article class="about-page">
    <button class="back-link" type="button" @click="emit('close')">
      <ArrowLeft :size="15" :stroke-width="1.7" aria-hidden="true" />
      <span>{{ $t('about.back') }}</span>
    </button>

    <p class="eyebrow">{{ $t('about.eyebrow') }}</p>
    <h1 class="about-title">{{ $t('about.title') }}</h1>

    <div class="about-copy">
      <p v-for="paragraph in $tm('about.paragraphs')" :key="paragraph">{{ paragraph }}</p>
    </div>

    <section class="principles">
      <h3>{{ $t('about.principlesTitle') }}</h3>
      <ul>
        <li v-for="principle in $tm('about.principles')" :key="principle">{{ principle }}</li>
      </ul>
    </section>

    <p class="privacy-note">
      <Feather :size="15" :stroke-width="1.7" aria-hidden="true" />
      <span>{{ $t('about.privacy') }}</span>
    </p>
  </article>
</template>
