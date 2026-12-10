import { computed, watch } from 'vue'
import { usePreferredDark, useStorage } from '@vueuse/core'

export type ThemePreference = 'light' | 'dark' | 'system'

export function useTheme() {
  const preference = useStorage<ThemePreference>('place-theme', 'system')
  const prefersDark = usePreferredDark()
  const activeTheme = computed(() =>
    preference.value === 'system' ? (prefersDark.value ? 'dark' : 'light') : preference.value,
  )

  watch(activeTheme, (theme) => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      theme === 'dark' ? '#232422' : '#f5f2eb',
    )
  }, { immediate: true })

  return { preference, activeTheme }
}
