<script setup lang="ts">
import { useInstall } from '@/composables/useInstall'
import { useLanguageStore } from '@/stores/language'
const i18n = useLanguageStore()
const { canInstall, showIosHint, install } = useInstall()
</script>
<template>
  <div v-if="canInstall || showIosHint" class="panel sheet-row">
    <span
      ><strong>{{ i18n.t('installApp') }}</strong
      ><small>{{ i18n.t(canInstall ? 'installHelp' : 'installIos') }}</small></span
    >
    <button v-if="canInstall" class="primary-button" @click="install">
      {{ i18n.t('install') }}
    </button>
  </div>
</template>
