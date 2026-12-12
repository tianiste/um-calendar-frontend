<script setup lang="ts">
import { useLanguageStore } from '@/stores/language'
import { useThemeStore } from '@/stores/theme'
import AppIcon from './AppIcon.vue'
const i18n = useLanguageStore()
const theme = useThemeStore()
</script>
<template>
  <div class="header-actions">
    <div class="language-switch">
      <button
        :class="{ active: i18n.language === 'en' }"
        :aria-pressed="i18n.language === 'en'"
        aria-label="Switch to English"
        @click="i18n.setLanguage('en')"
      >
        EN</button
      ><button
        :class="{ active: i18n.language === 'sl' }"
        :aria-pressed="i18n.language === 'sl'"
        aria-label="Preklopi na slovenščino"
        @click="i18n.setLanguage('sl')"
      >
        SLO
      </button>
    </div>
    <button
      class="icon-button theme-button"
      :aria-label="i18n.t(theme.theme === 'dark' ? 'lightMode' : 'darkMode')"
      @click="theme.toggleTheme"
    >
      <AppIcon :name="theme.theme === 'dark' ? 'moon' : 'sun'" />
    </button>
  </div>
</template>
