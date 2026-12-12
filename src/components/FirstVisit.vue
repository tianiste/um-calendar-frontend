<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSheets } from '@/composables/useSheet'
import { useLanguageStore } from '@/stores/language'
import AppIcon from './AppIcon.vue'
import ProgrammeEditor from './ProgrammeEditor.vue'
import ProgrammeSearch from './ProgrammeSearch.vue'
const i18n = useLanguageStore()
const sheets = useSheets()
const programme = ref('')
const setup = computed(() => sheets.top.value === 'setup' && !!programme.value)
function choose(name: string) {
  programme.value = name
  sheets.open('setup')
  window.scrollTo(0, 0)
}
</script>
<template>
  <section class="selection-page">
    <template v-if="setup">
      <button class="text-button back-link" @click="sheets.back()">
        <AppIcon name="back" :size="16" />{{ i18n.t('changeProgramme') }}
      </button>
      <ProgrammeEditor :key="programme" :name="programme" @done="sheets.back()" />
    </template>
    <div v-show="!setup" class="first-visit">
      <div>
        <h2>{{ i18n.t('selectProgramme') }}</h2>
        <p class="muted">{{ i18n.t('selectionHelp') }}</p>
      </div>
      <ProgrammeSearch @choose="choose" />
    </div>
  </section>
</template>
