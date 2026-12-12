import { ref, watch } from 'vue'
import { defineStore } from 'pinia'

const THEME_STORAGE_KEY = 'um-calendar-theme'

export const useThemeStore = defineStore('theme', () => {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY)
  const system = window.matchMedia('(prefers-color-scheme: dark)')
  let chosen = savedTheme === 'light' || savedTheme === 'dark'
  const theme = ref<'light' | 'dark'>(
    chosen ? (savedTheme as 'light' | 'dark') : system.matches ? 'dark' : 'light',
  )
  // Follow the device until the visitor picks a theme.
  system.addEventListener('change', () => {
    if (!chosen) theme.value = system.matches ? 'dark' : 'light'
  })

  watch(
    theme,
    (newTheme) => {
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', newTheme === 'dark' ? '#0b1326' : '#f4f6fc')
      document.documentElement.classList.toggle('dark', newTheme === 'dark')
    },
    { immediate: true },
  )

  function toggleTheme() {
    theme.value = theme.value === 'light' ? 'dark' : 'light'
    chosen = true
    localStorage.setItem(THEME_STORAGE_KEY, theme.value)
  }

  return {
    theme,
    toggleTheme,
  }
})
