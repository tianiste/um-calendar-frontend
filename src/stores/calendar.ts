import { computed, ref, shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import { getCalendar, getCalendarNames } from '@/services/api'
import { parseICS } from '@/services/calendarParser'
import type { CalendarEvent } from '@/types/calendar'
import { isDimmed } from '@/services/eventDisplay'
import { findOverlaps } from '@/services/eventOverlaps'
import { scheduleChanges, type ScheduleChange } from '@/services/scheduleInsights'
import {
  readCache,
  writeCache,
  isSavedCalendar,
  isProgrammeList,
  calendarCacheKey,
} from '@/services/offlineCache'
import { followedClasses } from '@/services/classSubject'
import { migrateProgrammePreferences } from '@/services/programmeMigration'
import {
  classTitle,
  classTitles,
  classVisible,
  isClassSelections,
  type ClassSelections,
} from '@/services/classSelection'

interface ProgrammeState {
  events: CalendarEvent[]
  loading: boolean
  error: boolean
  lastSynced: Date | null
  usingSaved: boolean
  cacheUnavailable: boolean
  changes: ScheduleChange[]
}

export interface TimetableProgramme {
  name: string
  group: string | null
  /** Null means every class. */
  classes: string[] | null
  published: string[]
  hidden?: boolean
}

const SELECTION_KEY = 'um-calendar-selected-programmes'
const GROUPS_KEY = 'um-calendar-programme-groups'
const CLASSES_KEY = 'um-calendar-programme-classes'
const KNOWN_CLASSES_KEY = 'um-calendar-programme-known-classes'
const REPLACED_KEY = 'um-calendar-replaced-timetable'
const CATALOGUE_KEY = 'um-calendar-offline-programmes'
function isGroups(value: unknown): value is Record<string, string | null> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).every((group) => group === null || typeof group === 'string')
  )
}

/** New visitors see only their own group; earlier visitors keep the dimmed default. */
function initialHideGroups(): boolean {
  const saved = localStorage.getItem('um-calendar-hide-other-groups')
  if (saved !== null) return saved === 'true'
  const newVisitor =
    !localStorage.getItem(SELECTION_KEY) && !localStorage.getItem('um-calendar-selected')
  // Saved now, because choosing a programme ends the "new visitor" state.
  if (newVisitor) writeCache('um-calendar-hide-other-groups', true)
  return newVisitor
}

interface OwnTimetable {
  selected: string[]
  groups: Record<string, string | null>
  classes: ClassSelections
  known: ClassSelections
  hidden: string[]
  hideOtherGroups: boolean
  states: Record<string, ProgrammeState>
}
function isTimetable(value: unknown): value is TimetableProgramme[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (item) =>
        typeof item?.name === 'string' &&
        (item.group === null || typeof item.group === 'string') &&
        (item.classes === null || isProgrammeList(item.classes)),
    )
  )
}

export const useCalendarStore = defineStore('calendar', () => {
  /** The visitor's own timetable, set aside while a shared one is on screen. */
  const own = shallowRef<OwnTimetable | null>(null)
  const viewingShared = computed(() => own.value !== null)
  /** Nothing is saved while viewing, so the visitor's own timetable cannot be overwritten. */
  function savePreference(key: string, value: unknown) {
    if (!own.value) writeCache(key, value)
  }
  const selectedCalendars = ref<string[]>([])
  const hiddenProgrammes = ref(readCache('um-calendar-hidden-programmes', isProgrammeList) || [])
  function toggleProgramme(name: string) {
    hiddenProgrammes.value = hiddenProgrammes.value.includes(name)
      ? hiddenProgrammes.value.filter((item) => item !== name)
      : [...hiddenProgrammes.value, name]
    savePreference('um-calendar-hidden-programmes', hiddenProgrammes.value)
  }
  function showAllProgrammes() {
    hiddenProgrammes.value = []
    savePreference('um-calendar-hidden-programmes', [])
  }
  // Kept as a read-only convenience for existing single-programme checks.
  const selectedCalendar = computed(() => selectedCalendars.value[0] || '')
  const states = ref<Record<string, ProgrammeState>>({})
  const requests = new Map<string, number>()
  const groups = ref(readCache(GROUPS_KEY, isGroups) || {})
  const selectedClasses = ref(readCache(CLASSES_KEY, isClassSelections) || {})
  function classesFor(name: string): string[] {
    return classTitles(states.value[name]?.events || [])
  }
  // Titles already offered to the visitor, so later additions can be recognised.
  const knownClasses = ref(readCache(KNOWN_CLASSES_KEY, isClassSelections) || {})
  function setClasses(name: string, titles: string[] | null, published: string[]) {
    if (titles === null) delete selectedClasses.value[name]
    else selectedClasses.value[name] = [...new Set(titles.map(classTitle))]
    savePreference(CLASSES_KEY, selectedClasses.value)
    markKnown(name, published)
  }
  function markKnown(name: string, published: string[]) {
    knownClasses.value[name] = [...new Set([...(knownClasses.value[name] || []), ...published])]
    savePreference(KNOWN_CLASSES_KEY, knownClasses.value)
  }
  /** Keeps a partial selection up to date when the timetable gains classes. */
  function followNewClasses(name: string) {
    const chosen = selectedClasses.value[name]
    const published = classesFor(name)
    if (!chosen || !published.length) return
    const known = knownClasses.value[name]
    if (!known) return markKnown(name, published)
    const added = followedClasses(chosen, known, published)
    if (!added.length) return
    selectedClasses.value[name] = [...chosen, ...added]
    savePreference(CLASSES_KEY, selectedClasses.value)
    markKnown(name, added)
  }
  /** Published classes a partial selection has not decided about yet. */
  function newClasses(name: string): string[] {
    const known = knownClasses.value[name]
    if (!known || !selectedClasses.value[name]) return []
    return classesFor(name).filter((title) => !known.includes(title))
  }
  function includesClass(event: CalendarEvent): boolean {
    return classVisible(event, selectedClasses.value)
  }
  const hideOtherGroups = ref(initialHideGroups())
  watch(hideOtherGroups, (value) => {
    savePreference('um-calendar-hide-other-groups', value)
  })
  const programmes = computed(() =>
    selectedCalendars.value.map((name) => ({ name, ...states.value[name]! })),
  )
  const events = computed(() =>
    programmes.value
      .flatMap((programme) => programme.events || [])
      .sort((a, b) => a.start.getTime() - b.start.getTime() || a.id.localeCompare(b.id)),
  )
  const loading = computed(() => programmes.value.some((programme) => programme.loading))
  const lastSynced = computed(() => {
    const dates = programmes.value.flatMap((programme) =>
      programme.lastSynced ? [programme.lastSynced.getTime()] : [],
    )
    return dates.length ? new Date(Math.min(...dates)) : null
  })
  const error = computed(
    () => !!selectedCalendars.value.length && !loading.value && !lastSynced.value,
  )
  const usingSaved = computed(() => programmes.value.some((programme) => programme.usingSaved))
  const cacheUnavailable = computed(() =>
    programmes.value.some((programme) => programme.cacheUnavailable),
  )
  const failedCalendars = computed(() => programmes.value.filter((programme) => programme.error))
  const selectedGroup = computed(() => groupFor(selectedCalendar.value))
  const hasGroupFilter = computed(() => selectedCalendars.value.some((name) => !!groupFor(name)))
  function groupFor(programme?: string): string | null {
    return groups.value[programme || selectedCalendar.value] || null
  }
  function dimmed(event: CalendarEvent): boolean {
    return isDimmed(event.title, groupFor(event.programme))
  }
  const visibleEvents = computed(() =>
    events.value.filter(
      (event) =>
        !hiddenProgrammes.value.includes(event.programme || '') &&
        includesClass(event) &&
        (!hideOtherGroups.value || !dimmed(event)),
    ),
  )
  const overlaps = computed(() =>
    findOverlaps(visibleEvents.value.filter((event) => !dimmed(event))),
  )

  async function loadCalendar(name: string) {
    if (!selectedCalendars.value.includes(name)) return
    const request = (requests.get(name) || 0) + 1
    requests.set(name, request)
    const old = states.value[name]
    const state: ProgrammeState = {
      events: old?.events || [],
      loading: true,
      error: false,
      lastSynced: old?.lastSynced || null,
      usingSaved: !!old?.usingSaved,
      cacheUnavailable: false,
      changes: old?.changes || [],
    }
    states.value[name] = state
    const saved =
      readCache(calendarCacheKey(name), isSavedCalendar) ||
      readCache('um-calendar-offline-calendar', isSavedCalendar)
    if (!state.lastSynced && saved?.name === name) {
      try {
        state.events = annotate(parseICS(saved.ics), name)
        state.lastSynced = new Date(saved.updated)
        state.usingSaved = true
      } catch {
        /* Ignore invalid snapshots and try the network. */
      }
    }
    const current = () => selectedCalendars.value.includes(name) && requests.get(name) === request
    try {
      const ics = await getCalendar(name)
      const parsed = annotate(parseICS(ics), name)
      if (!current()) return
      const changes = state.lastSynced ? scheduleChanges(state.events, parsed) : []
      states.value[name] = {
        changes: changes.length ? changes : state.changes,
        events: parsed,
        loading: false,
        error: false,
        usingSaved: false,
        lastSynced: new Date(),
        cacheUnavailable: false,
      }
      followNewClasses(name)
      const updated = states.value[name]!
      updated.cacheUnavailable = !writeCache(calendarCacheKey(name), {
        name,
        ics,
        updated: updated.lastSynced!.toISOString(),
      })
    } catch {
      if (current()) {
        const failed = states.value[name]!
        failed.error = !failed.lastSynced
        failed.usingSaved = !!failed.lastSynced
      }
    } finally {
      if (current()) states.value[name]!.loading = false
    }
  }

  function annotate(items: CalendarEvent[], name: string): CalendarEvent[] {
    return items.map((event, index) => ({
      ...event,
      programme: name,
      sourceId: event.id,
      id: JSON.stringify([name, event.id, event.start.toISOString(), index]),
    }))
  }

  async function setCalendars(names: string[]) {
    const unique = [...new Set(names.filter(Boolean))]
    for (const name of selectedCalendars.value) {
      if (!unique.includes(name)) {
        requests.set(name, (requests.get(name) || 0) + 1)
        delete states.value[name]
      }
    }
    for (const name of unique) {
      if (!states.value[name])
        states.value[name] = {
          events: [],
          loading: true,
          error: false,
          lastSynced: null,
          usingSaved: false,
          cacheUnavailable: false,
          changes: [],
        }
    }
    selectedCalendars.value = unique
    savePreference(SELECTION_KEY, unique)
    await Promise.all(unique.filter((name) => !states.value[name]!.lastSynced).map(loadCalendar))
  }
  /** Class titles of any programme, including ones outside the timetable. */
  async function publishedClasses(name: string): Promise<string[]> {
    if (states.value[name]?.lastSynced) return classesFor(name)
    try {
      const ics = await getCalendar(name)
      const titles = classTitles(parseICS(ics))
      writeCache(calendarCacheKey(name), { name, ics, updated: new Date().toISOString() })
      return titles
    } catch (error) {
      const saved = readCache(calendarCacheKey(name), isSavedCalendar)
      if (saved?.name === name) return classTitles(parseICS(saved.ics))
      throw error
    }
  }
  const ownCalendars = computed(() => own.value?.selected ?? selectedCalendars.value)
  function viewTimetable(items: TimetableProgramme[]) {
    // Opening a second link while viewing must not mistake the first one for the visitor's own.
    own.value ??= {
      selected: selectedCalendars.value,
      groups: groups.value,
      classes: selectedClasses.value,
      known: knownClasses.value,
      hidden: hiddenProgrammes.value,
      hideOtherGroups: hideOtherGroups.value,
      states: states.value,
    }
    stopRequests()
    const byName = <T>(value: (item: TimetableProgramme) => T) =>
      Object.fromEntries(items.map((item) => [item.name, value(item)]))
    states.value = {}
    selectedCalendars.value = []
    groups.value = byName((item) => item.group)
    selectedClasses.value = Object.fromEntries(
      items.flatMap(({ name, classes }) => (classes ? [[name, classes]] : [])),
    )
    knownClasses.value = byName((item) => item.published)
    hiddenProgrammes.value = []
    hideOtherGroups.value = true
    void setCalendars(items.map(({ name }) => name))
  }
  function stopViewing() {
    const mine = own.value
    if (!mine) return
    stopRequests()
    states.value = mine.states
    selectedCalendars.value = mine.selected
    groups.value = mine.groups
    selectedClasses.value = mine.classes
    knownClasses.value = mine.known
    hiddenProgrammes.value = mine.hidden
    hideOtherGroups.value = mine.hideOtherGroups
    own.value = null
    // Programmes may have been renamed, or stopped loading, in the meantime.
    if (catalogue.value.length) reconcileCalendarNames(catalogue.value)
    for (const item of programmes.value) if (item.loading) void loadCalendar(item.name)
  }
  /** Responses still on their way belong to the timetable that is leaving the screen. */
  function stopRequests() {
    for (const [name, request] of requests) requests.set(name, request + 1)
  }

  /** Adds programmes the visitor does not have yet; their existing choices stay as they are. */
  function addTimetable(items: TimetableProgramme[]) {
    stopViewing()
    const added = items.filter(({ name }) => !selectedCalendars.value.includes(name))
    applyPreferences(added)
    return setCalendars([...selectedCalendars.value, ...added.map(({ name }) => name)])
  }
  /** The timetable before a shared one replaced it, kept until undone or dismissed. */
  const replaced = ref(readCache(REPLACED_KEY, isTimetable))
  function setReplaced(value: TimetableProgramme[] | null) {
    replaced.value = value
    writeCache(REPLACED_KEY, value)
  }
  function applyPreferences(items: TimetableProgramme[]) {
    for (const { name, group, classes, published, hidden } of items) {
      setSelectedGroup(group, name)
      setClasses(name, classes, published)
      if (hiddenProgrammes.value.includes(name) !== !!hidden) toggleProgramme(name)
    }
  }
  function replaceTimetable(items: TimetableProgramme[]) {
    stopViewing()
    if (selectedCalendars.value.length)
      setReplaced(
        selectedCalendars.value.map((name) => ({
          name,
          group: groupFor(name),
          classes: selectedClasses.value[name] ?? null,
          published: [],
          hidden: hiddenProgrammes.value.includes(name),
        })),
      )
    applyPreferences(items)
    return setCalendars(items.map(({ name }) => name))
  }
  function undoReplace() {
    const previous = replaced.value
    if (!previous) return
    setReplaced(null)
    applyPreferences(previous)
    void setCalendars(previous.map(({ name }) => name))
  }
  function reconcileCalendarNames(available: string[]) {
    const migrated = migrateProgrammePreferences(
      selectedCalendars.value,
      groups.value,
      hiddenProgrammes.value,
      available,
      selectedClasses.value,
    )
    groups.value = migrated.groups
    selectedClasses.value = migrated.classes
    savePreference(CLASSES_KEY, selectedClasses.value)
    hiddenProgrammes.value = migrated.hidden
    savePreference(GROUPS_KEY, groups.value)
    savePreference('um-calendar-hidden-programmes', hiddenProgrammes.value)
    if (
      migrated.selected.some((name, index) => name !== selectedCalendars.value[index]) ||
      migrated.selected.length !== selectedCalendars.value.length
    ) {
      void setCalendars(migrated.selected)
    }
  }
  const catalogue = ref<string[]>(readCache(CATALOGUE_KEY, isProgrammeList) || [])
  const catalogueLoading = ref(false)
  const catalogueError = ref(false)
  /** Programmes come from the API each time, so newly published ones appear by themselves. */
  async function loadCatalogue() {
    if (catalogueLoading.value) return
    catalogueLoading.value = true
    catalogueError.value = false
    try {
      catalogue.value = await getCalendarNames()
      reconcileCalendarNames(catalogue.value)
      writeCache(CATALOGUE_KEY, catalogue.value)
    } catch {
      catalogueError.value = true
    } finally {
      catalogueLoading.value = false
    }
  }
  async function refreshCalendars() {
    await Promise.all(selectedCalendars.value.map(loadCalendar))
  }
  function removeCalendar(name: string) {
    return setCalendars(selectedCalendars.value.filter((value) => value !== name))
  }
  function loadSavedCalendars(): string[] {
    const saved = readCache(SELECTION_KEY, isProgrammeList)
    if (saved) return saved
    const legacy = localStorage.getItem('um-calendar-selected')
    const legacyGroup = localStorage.getItem('um-calendar-selected-group')
    if (legacy && !(legacy in groups.value) && legacyGroup) {
      groups.value[legacy] = legacyGroup
      savePreference(GROUPS_KEY, groups.value)
    }
    return legacy ? [legacy] : []
  }
  function loadSavedCalendar(): string | null {
    return loadSavedCalendars()[0] || null
  }
  function setSelectedGroup(group: string | null, name = selectedCalendar.value) {
    if (!name) return
    groups.value[name] = group
    savePreference(GROUPS_KEY, groups.value)
  }
  function clearGroups() {
    for (const name of selectedCalendars.value) groups.value[name] = null
    savePreference(GROUPS_KEY, groups.value)
  }
  function loadSavedGroup() {
    return selectedGroup.value
  }

  return {
    selectedClasses,
    newClasses,
    publishedClasses,
    replaced,
    viewingShared,
    ownCalendars,
    viewTimetable,
    stopViewing,
    addTimetable,
    replaceTimetable,
    undoReplace,
    dismissReplaced: () => setReplaced(null),
    catalogue,
    catalogueLoading,
    catalogueError,
    loadCatalogue,
    classesFor,
    setClasses,
    includesClass,
    hiddenProgrammes,
    toggleProgramme,
    showAllProgrammes,
    dismissChanges: (name: string) => {
      if (states.value[name]) states.value[name]!.changes = []
    },
    selectedCalendar,
    selectedCalendars,
    programmes,
    events,
    loading,
    error,
    lastSynced,
    usingSaved,
    cacheUnavailable,
    failedCalendars,
    hideOtherGroups,
    visibleEvents,
    overlaps,
    selectedGroup,
    hasGroupFilter,
    groupFor,
    dimmed,
    setCalendars,
    removeCalendar,
    loadCalendar,
    refreshCalendars,
    reconcileCalendarNames,
    loadSavedCalendar,
    loadSavedCalendars,
    setSelectedGroup,
    clearGroups,
    loadSavedGroup,
  }
})
