<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useSheet } from '@/composables/useSheet'
import { useSheetDrag } from '@/composables/useSheetDrag'
import { getCalendar, getCalendarNames } from '@/services/api'
import { parseICS } from '@/services/calendarParser'
import { classTitles } from '@/services/classSelection'
import { searchProgrammes } from '@/services/programmeSearch'
import { programmeLabel } from '@/services/programmeLabel'
import {
  calendarCacheKey,
  isProgrammeList,
  isSavedCalendar,
  readCache,
  writeCache,
} from '@/services/offlineCache'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import AppIcon from './AppIcon.vue'
import ProgrammeBadge from './ProgrammeBadge.vue'
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const dialog = ref<HTMLDialogElement | null>(null)
const sheet = useSheet('classes')
const drag = useSheetDrag(dialog, close)
const searchInput = ref<HTMLInputElement | null>(null)
const classInput = ref<HTMLInputElement | null>(null)
const catalogue = ref<string[]>([])
const programmeSearch = ref('')
const classSearch = ref('')
const programme = ref('')
const titles = ref<string[]>([])
const chosen = ref<string[]>([])
const allClasses = ref(false)
const catalogueLoading = ref(false)
const catalogueError = ref(false)
const classesLoading = ref(false)
const classesError = ref(false)
const usingSaved = ref(false)
const label = (name: string) => programmeLabel(name, i18n.language)
const programmes = computed(() => searchProgrammes(catalogue.value, programmeSearch.value, label))
const classes = computed(() => searchProgrammes(titles.value, classSearch.value))
const editing = computed(() => calendar.selectedCalendars.includes(programme.value))
const count = computed(() => (allClasses.value ? titles.value.length : chosen.value.length))
const canApply = computed(
  () =>
    programme.value &&
    !classesLoading.value &&
    !classesError.value &&
    (editing.value ||
      (allClasses.value
        ? titles.value.length > 0
        : titles.value.some((title) => chosen.value.includes(title)))),
)
let request = 0
let returnFocus: HTMLElement | null = null
let previousOverflow = ''

function clearProgrammeSearch() {
  programmeSearch.value = ''
  searchInput.value?.focus()
}
function clearClassSearch() {
  classSearch.value = ''
  classInput.value?.focus()
}
async function loadCatalogue() {
  catalogueLoading.value = true
  catalogueError.value = false
  catalogue.value = [
    ...new Set([
      ...(readCache('um-calendar-offline-programmes', isProgrammeList) || []),
      ...calendar.selectedCalendars,
    ]),
  ]
  try {
    catalogue.value = await getCalendarNames()
    writeCache('um-calendar-offline-programmes', catalogue.value)
  } catch {
    catalogueError.value = true
  } finally {
    catalogueLoading.value = false
  }
}
async function open(name = '') {
  returnFocus = document.activeElement as HTMLElement
  previousOverflow = document.body.style.overflow
  programme.value = ''
  programmeSearch.value = ''
  classSearch.value = ''
  dialog.value?.showModal()
  document.body.style.overflow = 'hidden'
  sheet.open()
  if (name) void chooseProgramme(name)
  else {
    void loadCatalogue()
    await nextTick()
    searchInput.value?.focus()
  }
}
function close() {
  sheet.close()
}
watch(sheet.isOpen, (value) => {
  if (value || !dialog.value?.open) return
  request++
  dialog.value?.close()
  document.body.style.overflow = previousOverflow
  returnFocus?.focus()
})
async function back() {
  request++
  programme.value = ''
  void loadCatalogue()
  await nextTick()
  searchInput.value?.focus()
}
async function chooseProgramme(name: string, retry = false) {
  const current = ++request
  programme.value = name
  classSearch.value = ''
  classesError.value = false
  usingSaved.value = false
  classesLoading.value = false
  if (!retry) {
    chosen.value = [...(calendar.selectedClasses[name] || [])]
    allClasses.value =
      calendar.selectedCalendars.includes(name) && calendar.selectedClasses[name] === undefined
  }
  const loaded = calendar.programmes.find((item) => item.name === name)
  if (loaded?.lastSynced && !retry) {
    titles.value = calendar.classesFor(name)
    usingSaved.value = loaded.usingSaved
  } else {
    titles.value = []
    const saved = readCache(calendarCacheKey(name), isSavedCalendar)
    if (saved?.name === name) {
      try {
        titles.value = classTitles(parseICS(saved.ics))
        usingSaved.value = true
      } catch {
        /* Try the network if the snapshot cannot be parsed. */
      }
    }
    classesLoading.value = true
    try {
      const ics = await getCalendar(name)
      const events = parseICS(ics)
      if (current !== request) return
      titles.value = classTitles(events)
      usingSaved.value = false
      writeCache(calendarCacheKey(name), { name, ics, updated: new Date().toISOString() })
    } catch {
      if (current === request) classesError.value = !usingSaved.value
    } finally {
      if (current === request) classesLoading.value = false
    }
  }
  if (current !== request) return
  await nextTick()
  classInput.value?.focus()
}
function toggle(title: string) {
  const selected = allClasses.value ? titles.value : chosen.value
  allClasses.value = false
  chosen.value = selected.includes(title)
    ? selected.filter((item) => item !== title)
    : [...selected, title]
}
function apply() {
  if (!canApply.value) return
  calendar.setClasses(programme.value, allClasses.value ? null : chosen.value)
  if (calendar.hiddenProgrammes.includes(programme.value)) calendar.toggleProgramme(programme.value)
  void calendar.setCalendars([...calendar.selectedCalendars, programme.value])
  close()
}
onBeforeUnmount(() => {
  request++
  if (dialog.value?.open) document.body.style.overflow = previousOverflow
})
</script>
<template>
  <div class="class-picker-toolbar">
    <button class="primary-button add-class-button" aria-haspopup="dialog" @click="open()">
      <AppIcon name="plus" :size="18" />{{ i18n.t('addClass') }}
    </button>
    <div class="selected-programmes class-selections">
      <button
        v-for="name in calendar.selectedCalendars.filter(
          (name) => calendar.selectedClasses[name] !== undefined,
        )"
        :key="name"
        class="selected-programme-chip class-selection-button"
        :aria-label="`${i18n.t('editClasses')}: ${label(name)}`"
        aria-haspopup="dialog"
        @click="open(name)"
      >
        <ProgrammeBadge :name="name" />
        <span>{{ calendar.selectedClasses[name]!.length }} · {{ i18n.t('classes') }}</span>
        <AppIcon name="edit" :size="16" />
      </button>
    </div>
  </div>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="mobile-filter-sheet class-picker-dialog"
      :aria-label="i18n.t('addClass')"
      @cancel.prevent="close"
      @click="$event.target === dialog && close()"
    >
      <div class="sheet-inner class-picker-inner">
        <header
          class="sheet-header"
          @touchstart.passive="drag.touchStart"
          @touchmove.passive="drag.touchMove"
          @touchend.passive="drag.touchEnd"
          @touchcancel.passive="drag.cancel"
        >
          <h2>{{ i18n.t(editing && programme ? 'editClasses' : 'addClass') }}</h2>
          <button class="icon-button" :aria-label="i18n.t('close')" @click="close">
            <AppIcon name="close" />
          </button>
        </header>
        <div class="class-picker-content">
          <template v-if="!programme">
            <p class="muted">{{ i18n.t('addClassHelp') }}</p>
            <div class="search-panel">
              <label for="class-programme-search">{{ i18n.t('searchLabel') }}</label>
              <div class="search-input">
                <input
                  id="class-programme-search"
                  ref="searchInput"
                  v-model="programmeSearch"
                  type="search"
                  :placeholder="i18n.t('searchPlaceholder')"
                  autocomplete="off"
                />
                <button
                  v-if="programmeSearch"
                  class="icon-button"
                  :aria-label="i18n.t('clearSearch')"
                  @click="clearProgrammeSearch"
                >
                  <AppIcon name="close" :size="18" />
                </button>
              </div>
            </div>
            <p v-if="catalogueLoading && !catalogue.length" role="status">
              {{ i18n.t('loadingProgrammes') }}
            </p>
            <div
              v-else-if="catalogueError && !catalogue.length"
              class="state-panel error-state"
              role="alert"
            >
              <p>{{ i18n.t('programmesError') }}</p>
              <button class="primary-button" @click="loadCatalogue">{{ i18n.t('retry') }}</button>
            </div>
            <div v-else class="programme-results">
              <div v-if="catalogueError" class="offline-status" role="status">
                {{ i18n.t('programmesError') }}
                <button class="text-button" @click="loadCatalogue">{{ i18n.t('retry') }}</button>
              </div>
              <p v-if="!programmes.length" role="status">
                {{ i18n.t(catalogue.length ? 'noResults' : 'noProgrammes') }}
              </p>
              <button v-for="name in programmes" :key="name" @click="chooseProgramme(name)">
                <span>{{ label(name) }}</span
                ><AppIcon name="right" :size="18" />
              </button>
            </div>
          </template>
          <template v-else>
            <button class="text-button change-class-programme" @click="back">
              <AppIcon name="back" :size="16" />{{ i18n.t('changeProgramme') }}
            </button>
            <ProgrammeBadge :name="programme" />
            <p class="muted">{{ i18n.t('classSelectionHelp') }}</p>
            <p v-if="usingSaved" class="offline-status" role="status">
              {{ i18n.t('savedSchedule') }} · {{ i18n.t('savedHelp') }}
            </p>
            <p v-if="classesLoading && !titles.length" role="status">{{ i18n.t('loading') }}</p>
            <div v-else-if="classesError" class="state-panel error-state" role="alert">
              <p>{{ i18n.t('loadError') }}</p>
              <button class="primary-button" @click="chooseProgramme(programme, true)">
                {{ i18n.t('retry') }}
              </button>
            </div>
            <template v-else>
              <div class="search-panel">
                <label for="class-search">{{ i18n.t('searchClasses') }}</label>
                <div class="search-input">
                  <input
                    id="class-search"
                    ref="classInput"
                    v-model="classSearch"
                    type="search"
                    :placeholder="i18n.t('searchClassesPlaceholder')"
                    autocomplete="off"
                  />
                  <button
                    v-if="classSearch"
                    class="icon-button"
                    :aria-label="i18n.t('clearSearch')"
                    @click="clearClassSearch"
                  >
                    <AppIcon name="close" :size="18" />
                  </button>
                </div>
              </div>
              <label class="hide-groups-toggle"
                ><input v-model="allClasses" type="checkbox" />{{ i18n.t('allClasses') }}</label
              >
              <div class="programme-results">
                <p v-if="!classes.length" role="status">
                  {{ i18n.t(titles.length ? 'noClassResults' : 'noClasses') }}
                </p>
                <label
                  v-for="title in classes"
                  :key="title"
                  class="programme-option"
                  :class="{ selected: allClasses || chosen.includes(title) }"
                >
                  <input
                    type="checkbox"
                    :checked="allClasses || chosen.includes(title)"
                    @change="toggle(title)"
                  /><span>{{ title }}</span>
                </label>
              </div>
              <p
                v-if="!allClasses && !titles.some((title) => chosen.includes(title))"
                class="muted"
                role="status"
              >
                {{ i18n.t('noSelectedClasses') }}
              </p>
            </template>
          </template>
        </div>
        <footer class="class-picker-footer">
          <button class="text-button" @click="close">{{ i18n.t('cancel') }}</button>
          <button v-if="programme" class="primary-button" :disabled="!canApply" @click="apply">
            {{ i18n.t(editing ? 'saveClassSelection' : 'addSelectedClasses') }} ({{ count }})
          </button>
        </footer>
      </div>
    </dialog>
  </Teleport>
</template>
