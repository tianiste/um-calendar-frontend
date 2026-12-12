<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { searchProgrammes } from '@/services/programmeSearch'
import {
  attendanceLabel,
  programmeInfo,
  programmeLabel,
  programmeParts,
} from '@/services/programmeLabel'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import AppIcon from './AppIcon.vue'
const emit = defineEmits<{ choose: [name: string] }>()
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const search = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
const year = ref<string | null>(null)
const degree = ref<string | null>(null)
const attendance = ref<string | null>(null)

const programmes = computed(() =>
  calendar.catalogue.map((name) => ({ name, info: programmeInfo(name) })),
)
const unique = (values: (string | undefined)[]) => [
  ...new Set(values.filter((value): value is string => !!value)),
]
// Built from the published programmes, so a new year or level gets its own button.
const facets = computed(() => [
  {
    label: i18n.t('year'),
    model: year,
    options: unique(programmes.value.map(({ info }) => info?.year))
      .sort()
      .map((value) => ({ value, label: i18n.language === 'sl' ? `${value}. letnik` : `Year ${value}` })),
  },
  {
    label: i18n.t('level'),
    model: degree,
    options: unique(programmes.value.map(({ info }) => info?.degree)).map((value) => ({
      value,
      label: value,
    })),
  },
  {
    label: i18n.t('attendance'),
    model: attendance,
    options: unique(programmes.value.map(({ info }) => info && String(info.fullTime)) as string[]).map(
      (value) => ({ value, label: attendanceLabel(value === 'true', i18n.language) }),
    ),
  },
])
const results = computed(() => {
  // A programme with an unfamiliar name cannot be filtered, so it always stays visible.
  const matching = programmes.value.filter(
    ({ info }) =>
      !info ||
      ((!year.value || info.year === year.value) &&
        (!degree.value || info.degree === degree.value) &&
        (!attendance.value || String(info.fullTime) === attendance.value)),
  )
  return searchProgrammes(
    matching.map(({ name }) => name),
    search.value,
    (name) => programmeLabel(name, i18n.language),
  ).map((name) => ({ name, ...programmeParts(name, i18n.language) }))
})
function clearSearch() {
  search.value = ''
  searchInput.value?.focus()
}
onMounted(() => calendar.loadCatalogue())
</script>
<template>
  <div class="programme-search">
    <div v-if="calendar.catalogue.length" class="facets">
      <div v-for="facet in facets" :key="facet.label" role="group" :aria-label="facet.label">
        <button
          v-for="option in facet.options"
          :key="option.value"
          class="chip"
          :class="{ active: facet.model.value === option.value }"
          :aria-pressed="facet.model.value === option.value"
          @click="facet.model.value = facet.model.value === option.value ? null : option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>
    <div class="search-input">
      <AppIcon name="search" :size="18" />
      <input
        ref="searchInput"
        v-model="search"
        type="search"
        :aria-label="i18n.t('searchLabel')"
        :placeholder="i18n.t('searchPlaceholder')"
        autocomplete="off"
      /><button
        v-if="search"
        class="icon-button"
        :aria-label="i18n.t('clearSearch')"
        @click="clearSearch"
      >
        <AppIcon name="close" :size="18" />
      </button>
    </div>
    <div v-if="calendar.catalogueLoading && !calendar.catalogue.length" role="status">
      <p class="muted">{{ i18n.t('loadingProgrammes') }}</p>
      <div v-for="n in 4" :key="n" class="skeleton" />
    </div>
    <div
      v-else-if="calendar.catalogueError && !calendar.catalogue.length"
      class="state-panel error-state"
      role="alert"
    >
      <AppIcon name="warning" :size="32" />
      <h3>{{ i18n.t('programmesError') }}</h3>
      <p>{{ i18n.t('errorHelp') }}</p>
      <button class="primary-button" @click="calendar.loadCatalogue()">
        {{ i18n.t('retry') }}
      </button>
    </div>
    <div v-else class="programme-results">
      <p v-if="!results.length" class="muted" role="status">
        {{ i18n.t(calendar.catalogue.length ? 'noResults' : 'noProgrammes') }}
      </p>
      <button v-for="item in results" :key="item.name" @click="emit('choose', item.name)">
        <span class="two-lines"
          ><strong>{{ item.title }}</strong
          ><small>{{ item.details }}</small></span
        >
        <span v-if="calendar.selectedCalendars.includes(item.name)" class="sync-badge">{{
          i18n.t('addedProgramme')
        }}</span>
        <AppIcon name="right" :size="18" />
      </button>
    </div>
  </div>
</template>
