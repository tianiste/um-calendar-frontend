<script setup lang="ts">
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import { programmeLabel } from '@/services/programmeLabel'
import ProgrammeBadge from './ProgrammeBadge.vue'
const calendar = useCalendarStore()
const i18n = useLanguageStore()
function toggle(name: string, title: string) {
  const selected = calendar.selectedClasses[name] || []
  calendar.setClasses(
    name,
    selected.includes(title) ? selected.filter((item) => item !== title) : [...selected, title],
  )
}
</script>
<template>
  <details
    v-for="programme in calendar.programmes"
    :key="programme.name"
    class="panel class-filter"
  >
    <summary>
      {{ i18n.t('classes') }} ·
      {{
        calendar.selectedClasses[programme.name] === undefined
          ? i18n.t('allClasses')
          : `${calendar.selectedClasses[programme.name]!.length} ${i18n.t('selected')}`
      }}
      <ProgrammeBadge :name="programme.name" />
    </summary>
    <p class="muted">{{ i18n.t('classSelectionHelp') }}</p>
    <label class="hide-groups-toggle">
      <input
        type="radio"
        :name="'classes:' + programme.name"
        :checked="calendar.selectedClasses[programme.name] === undefined"
        @change="calendar.setClasses(programme.name, null)"
      />{{ i18n.t('allClasses') }}
    </label>
    <label class="hide-groups-toggle">
      <input
        type="radio"
        :name="'classes:' + programme.name"
        :checked="calendar.selectedClasses[programme.name] !== undefined"
        @change="calendar.setClasses(programme.name, [])"
      />{{ i18n.t('onlySelectedClasses') }}
    </label>
    <template v-if="calendar.selectedClasses[programme.name] !== undefined">
      <p v-if="programme.loading && !programme.lastSynced" role="status">{{ i18n.t('loading') }}</p>
      <div v-else-if="programme.error" role="alert">
        <p>{{ i18n.t('loadError') }}</p>
        <button class="text-button" @click="calendar.loadCalendar(programme.name)">
          {{ i18n.t('retry') }}
        </button>
      </div>
      <div
        v-else
        class="programme-results class-options"
        :aria-label="`${i18n.t('classes')}: ${programmeLabel(programme.name, i18n.language)}`"
      >
        <p v-if="!calendar.classesFor(programme.name).length" role="status">
          {{ i18n.t('noClasses') }}
        </p>
        <label
          v-for="title in calendar.classesFor(programme.name)"
          :key="title"
          class="programme-option"
          :class="{ selected: calendar.selectedClasses[programme.name]!.includes(title) }"
        >
          <input
            type="checkbox"
            :checked="calendar.selectedClasses[programme.name]!.includes(title)"
            @change="toggle(programme.name, title)"
          /><span>{{ title }}</span>
        </label>
      </div>
      <p
        v-if="
          !calendar
            .classesFor(programme.name)
            .some((title) => calendar.selectedClasses[programme.name]!.includes(title))
        "
        class="muted"
        role="status"
      >
        {{ i18n.t('noSelectedClasses') }}
      </p>
    </template>
  </details>
</template>
