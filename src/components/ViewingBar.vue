<script setup lang="ts">
import { computed } from 'vue'
import { useSheets } from '@/composables/useSheet'
import { programmeLabel } from '@/services/programmeLabel'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import { useSharedStore } from '@/stores/shared'
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const shared = useSharedStore()
const sheets = useSheets()
const canAdd = computed(() =>
  shared.viewed.some(({ name }) => !calendar.ownCalendars.includes(name)),
)
function add() {
  void calendar.addTimetable(shared.viewed)
  sheets.open('timetable')
}
</script>
<template>
  <section class="panel card-row viewing-bar">
    <span class="two-lines"
      ><small v-for="{ name } in shared.viewed" :key="name">{{
        programmeLabel(name, i18n.language)
      }}</small></span
    >
    <button v-if="canAdd" class="text-button" @click="add">{{ i18n.t('addToMine') }}</button>
  </section>
</template>
