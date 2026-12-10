import { useStorage } from '@vueuse/core'

export type Language = 'zh-CN' | 'en-US'

export const currentLanguage = useStorage<Language>('place-language', 'zh-CN')

export function useLanguage() {
  function setLanguage(language: Language) {
    currentLanguage.value = language
  }

  return { language: currentLanguage, setLanguage }
}
