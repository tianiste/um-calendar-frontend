<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { getCalendar } from '@/services/api'
import { parseICS } from '@/services/calendarParser'
import { classTitles } from '@/services/classSelection'
import { classSubjects, type ClassInfo, type ClassSubject } from '@/services/classSubject'
import { eventGroups } from '@/services/eventDisplay'
import { searchProgrammes } from '@/services/programmeSearch'
import { programmeParts } from '@/services/programmeLabel'
import { calendarCacheKey, isSavedCalendar, readCache, writeCache } from '@/services/offlineCache'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import AppIcon from './AppIcon.vue'
import GroupChips from './GroupChips.vue'

/** Adds a programme, or edits one that is already in the timetable. */
const props = defineProps<{ name: string }>()
const emit = defineEmits<{ done: [] }>()
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const parts = computed(() => programmeParts(props.name, i18n.language))
const editing = calendar.selectedCalendars.includes(props.name)
const fresh = calendar.newClasses(props.name)
// A selection remembered from before the programme was removed is offered again.
const partial = ref(calendar.selectedClasses[props.name] !== undefined)
const chosen = ref<Set<string>>(new Set(calendar.selectedClasses[props.name] || []))
const group = ref(calendar.groupFor(props.name))
const titles = ref<string[]>([])
const loading = ref(false)
const failed = ref(false)
const usingSaved = ref(false)
const search = ref('')
const open = ref<Set<string>>(new Set())
let active = true
onBeforeUnmount(() => {
  active = false
})

const subjects = computed(() => classSubjects(titles.value))
const visibleSubjects = computed(() => {
  const names = searchProgrammes(
    subjects.value.map((subject) => subject.name),
    search.value,
  )
  return names.map((name) => subjects.value.find((subject) => subject.name === name)!)
})
const groups = computed(() => {
  const found = eventGroups(titles.value)
  return group.value && !found.includes(group.value) ? [...found, group.value] : found
})
const chosenSubjects = computed(() => subjects.value.filter((subject) => count(subject) > 0).length)
const canSave = computed(() => {
  if (!partial.value || chosenSubjects.value > 0) return true
  // Nothing to choose from yet: keep the remembered selection for when classes are published.
  return !titles.value.length && !loading.value && !failed.value
})
// Narrowing down a whole timetable starts from everything, so only unwanted classes need a tap.
watch(partial, (value) => {
  if (value && editing && !chosen.value.size) chosen.value = new Set(titles.value)
})

async function load() {
  failed.value = false
  const loaded = calendar.programmes.find((item) => item.name === props.name)
  if (loaded?.lastSynced) {
    titles.value = calendar.classesFor(props.name)
    usingSaved.value = loaded.usingSaved
    return
  }
  const saved = readCache(calendarCacheKey(props.name), isSavedCalendar)
  if (saved?.name === props.name) {
    try {
      titles.value = classTitles(parseICS(saved.ics))
      usingSaved.value = true
    } catch {
      /* Try the network if the snapshot cannot be parsed. */
    }
  }
  loading.value = true
  try {
    const ics = await getCalendar(props.name)
    const published = classTitles(parseICS(ics))
    if (!active) return
    titles.value = published
    usingSaved.value = false
    writeCache(calendarCacheKey(props.name), {
      name: props.name,
      ics,
      updated: new Date().toISOString(),
    })
  } catch {
    failed.value = !usingSaved.value
  } finally {
    loading.value = false
  }
}
void load()

function count(subject: ClassSubject) {
  return subject.classes.filter((item) => chosen.value.has(item.title)).length
}
function toggleSubject(subject: ClassSubject) {
  const all = count(subject) === subject.classes.length
  for (const { title } of subject.classes) {
    if (all) chosen.value.delete(title)
    else chosen.value.add(title)
  }
}
function toggleClass(title: string) {
  if (!chosen.value.delete(title)) chosen.value.add(title)
}
function toggleOpen(name: string) {
  if (!open.value.delete(name)) open.value.add(name)
}
/** Classes of other groups stay out of the way once a group is chosen. */
function shown(subject: ClassSubject) {
  return subject.classes.filter(
    (item) => !group.value || !item.group || item.group.split('.')[0] === group.value,
  )
}
function describe(item: ClassInfo) {
  const kind = i18n.t(item.kind === 'consultation' ? 'consultation' : item.kind)
  return [kind, item.group && `${i18n.t('group')} ${item.group}`, item.note]
    .filter(Boolean)
    .join(' · ')
}
function summary(subject: ClassSubject) {
  return [...new Set(subject.classes.map((item) => i18n.t(item.kind)))].join(', ')
}
function save() {
  if (!canSave.value) return
  calendar.setSelectedGroup(group.value, props.name)
  calendar.setClasses(props.name, partial.value ? [...chosen.value] : null, titles.value)
  if (calendar.hiddenProgrammes.includes(props.name)) calendar.toggleProgramme(props.name)
  if (!editing) void calendar.setCalendars([...calendar.selectedCalendars, props.name])
  emit('done')
}
</script>
<template>
  <div class="programme-editor">
    <div class="two-lines editor-title">
      <strong>{{ parts.title }}</strong
      ><small>{{ parts.details }}</small>
    </div>
    <div v-if="loading && !titles.length" role="status">
      <p class="muted">{{ i18n.t('loading') }}</p>
      <div v-for="n in 3" :key="n" class="skeleton" />
    </div>
    <div v-else-if="failed" class="state-panel error-state" role="alert">
      <p>{{ i18n.t('loadError') }}</p>
      <button class="primary-button" @click="load">{{ i18n.t('retry') }}</button>
    </div>
    <p v-else-if="!titles.length" class="panel notice" role="status">
      {{ i18n.t('notPublished') }}
    </p>
    <template v-else>
      <p v-if="usingSaved && !loading" class="offline-status" role="status">
        {{ i18n.t('savedSchedule') }} · {{ i18n.t('savedHelp') }}
      </p>
      <GroupChips v-if="groups.length" v-model="group" :groups="groups" />
      <div class="scope" role="radiogroup" :aria-label="i18n.t('classes')">
        <label :class="{ active: !partial }"
          ><input v-model="partial" type="radio" name="scope" :value="false" />{{
            i18n.t('wholeTimetable')
          }}</label
        >
        <label :class="{ active: partial }"
          ><input v-model="partial" type="radio" name="scope" :value="true" />{{
            i18n.t('someClasses')
          }}</label
        >
      </div>
      <template v-if="partial">
        <div v-if="subjects.length > 6" class="search-input">
          <AppIcon name="search" :size="18" />
          <input
            v-model="search"
            type="search"
            :aria-label="i18n.t('searchClasses')"
            :placeholder="i18n.t('searchClassesPlaceholder')"
            autocomplete="off"
          />
        </div>
        <p v-if="!visibleSubjects.length" class="muted" role="status">
          {{ i18n.t('noClassResults') }}
        </p>
        <ul class="subjects">
          <li v-for="subject in visibleSubjects" :key="subject.name">
            <div class="subject">
              <label
                ><input
                  type="checkbox"
                  :checked="count(subject) === subject.classes.length"
                  :indeterminate.prop="
                    count(subject) > 0 && count(subject) < subject.classes.length
                  "
                  @change="toggleSubject(subject)"
                /><span class="two-lines"
                  ><strong>{{ subject.name }}</strong
                  ><small>{{ summary(subject) }}</small></span
                ></label
              >
              <span
                v-if="subject.classes.some((item) => fresh.includes(item.title))"
                class="new-badge"
                >{{ i18n.t('new') }}</span
              >
              <button
                v-if="subject.classes.length > 1"
                class="icon-button"
                :aria-expanded="open.has(subject.name)"
                :aria-label="`${i18n.t('classDetails')}: ${subject.name}`"
                @click="toggleOpen(subject.name)"
              >
                <AppIcon :name="open.has(subject.name) ? 'up' : 'down'" />
              </button>
            </div>
            <div v-if="open.has(subject.name)" class="subject-classes">
              <label v-for="item in shown(subject)" :key="item.title"
                ><input
                  type="checkbox"
                  :checked="chosen.has(item.title)"
                  @change="toggleClass(item.title)"
                /><span>{{ describe(item) }}</span
                ><span v-if="fresh.includes(item.title)" class="new-badge">{{
                  i18n.t('new')
                }}</span></label
              >
            </div>
          </li>
        </ul>
        <p class="muted">{{ i18n.t('followHelp') }}</p>
      </template>
    </template>
    <div class="editor-footer">
      <button class="primary-button" :disabled="!canSave" @click="save">
        {{ i18n.t(editing ? 'saveClassSelection' : 'addToTimetable')
        }}<template v-if="partial"> ({{ chosenSubjects }})</template>
      </button>
    </div>
  </div>
</template>
