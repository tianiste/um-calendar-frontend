<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useSheets } from '@/composables/useSheet'
import { useSheetDrag } from '@/composables/useSheetDrag'
import { classSubjects } from '@/services/classSubject'
import { programmeColor } from '@/services/programmeColor'
import { programmeParts } from '@/services/programmeLabel'
import { matchClasses, matchProgramme } from '@/services/shareLink'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import { useSharedStore } from '@/stores/shared'
import AppIcon from './AppIcon.vue'
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const shared = useSharedStore()
const sheets = useSheets()
const dialog = ref<HTMLDialogElement | null>(null)
const isOpen = computed(() => sheets.top.value === 'shared' && !!shared.pending)
const drag = useSheetDrag(dialog, () => sheets.back())
const published = ref<Record<string, string[]>>({})
const failed = ref(false)

const programmes = computed(() => {
  const matched = (shared.pending?.programmes || []).flatMap((item) => {
    const name = matchProgramme(item, calendar.catalogue)
    return name ? [{ name, item }] : []
  })
  return matched
    .filter(({ name }, index) => matched.findIndex((other) => other.name === name) === index)
    .map(({ name, item }) => {
      const titles = published.value[name]
      // Without published classes there is nothing to pick from, so follow the whole timetable.
      const classes = item.classes && titles?.length ? matchClasses(item.classes, titles) : null
      return {
        name,
        ...programmeParts(name, i18n.language),
        group: item.group,
        classes: classes?.titles ?? null,
        missing: classes?.missing ?? 0,
        waiting: !!item.classes && !titles,
        subjects: classes
          ? classSubjects(titles!)
              .filter((subject) =>
                subject.classes.some(({ title }) => classes.titles.includes(title)),
              )
              .map((subject) =>
                subject.classes.every(({ title }) => classes.titles.includes(title))
                  ? subject.name
                  : `${subject.name} (${i18n.t('partOfSubject')})`,
              )
          : [],
      }
    })
})
const invalid = computed(
  () => !shared.pending?.programmes || (calendar.catalogue.length > 0 && !programmes.value.length),
)
const unavailable = computed(
  () => (shared.pending?.programmes?.length || 0) - programmes.value.length,
)
const ready = computed(
  () => programmes.value.length > 0 && programmes.value.every((item) => !item.waiting),
)

async function load() {
  failed.value = false
  if (!calendar.catalogue.length) await calendar.loadCatalogue()
  const waiting = programmes.value.filter((item) => item.waiting)
  const results = await Promise.allSettled(
    waiting.map(async ({ name }) => {
      published.value[name] = await calendar.publishedClasses(name)
    }),
  )
  failed.value = results.some((result) => result.status === 'rejected')
}
// The list of programmes may still be loading when the link opens.
watch(
  () => isOpen.value && programmes.value.map((item) => item.name).join(),
  (names) => {
    if (names) void load()
  },
)
watch(isOpen, async (open) => {
  if (open) {
    dialog.value?.showModal()
    document.body.style.overflow = 'hidden'
  } else {
    dialog.value?.close()
    if (!sheets.stack.value.length) document.body.style.overflow = ''
    await nextTick()
    // Going back declines; the link can be opened again.
    if (sheets.top.value !== 'shared') shared.pending = null
    published.value = {}
  }
})
onUnmounted(() => {
  document.body.style.overflow = ''
})
const hasOwn = computed(() => calendar.ownCalendars.length > 0)
const alreadyMine = computed(() =>
  programmes.value.every(({ name }) => calendar.ownCalendars.includes(name)),
)
function choices() {
  return programmes.value.map(({ name, group, classes }) => ({
    name,
    group,
    classes,
    published: published.value[name] || [],
  }))
}
function view() {
  shared.viewed = choices()
  calendar.viewTimetable(shared.viewed)
  sheets.back()
}
function add() {
  void calendar.addTimetable(choices())
  // Show the result, where group and classes can be adjusted.
  void sheets.replace('timetable')
}
function use() {
  void calendar.replaceTimetable(choices())
  sheets.back()
}
</script>
<template>
  <dialog
    ref="dialog"
    class="sheet"
    :aria-label="i18n.t('sharedTimetable')"
    @cancel.prevent="sheets.back()"
    @click="$event.target === dialog && sheets.back()"
  >
    <div v-if="isOpen" class="sheet-inner">
      <header
        class="sheet-header"
        @touchstart.passive="drag.touchStart"
        @touchmove.passive="drag.touchMove"
        @touchend.passive="drag.touchEnd"
        @touchcancel.passive="drag.cancel"
      >
        <h2>{{ i18n.t('sharedTimetable') }}</h2>
        <button class="icon-button" :aria-label="i18n.t('close')" @click="sheets.back()">
          <AppIcon name="close" />
        </button>
      </header>
      <div class="sheet-body">
        <div v-if="invalid" class="state-panel" role="alert">
          <p>{{ i18n.t('sharedInvalid') }}</p>
        </div>
        <div
          v-else-if="failed || (calendar.catalogueError && !calendar.catalogue.length)"
          class="state-panel error-state"
          role="alert"
        >
          <p>{{ i18n.t('loadError') }}</p>
          <button class="primary-button" @click="load">{{ i18n.t('retry') }}</button>
        </div>
        <div v-else-if="!ready" role="status">
          <p class="muted">{{ i18n.t('loading') }}</p>
          <div v-for="n in 2" :key="n" class="skeleton" />
        </div>
        <template v-else>
          <article
            v-for="item in programmes"
            :key="item.name"
            class="panel programme-card"
            :style="{ '--programme-color': programmeColor(item.name) }"
          >
            <header class="two-lines">
              <strong>{{ item.title }}</strong
              ><small
                >{{ item.details
                }}<template v-if="item.group">
                  · {{ i18n.t('group') }} {{ item.group }}</template
                ></small
              >
            </header>
            <p v-if="!item.classes">{{ i18n.t('wholeTimetable') }}</p>
            <ul v-else-if="item.subjects.length" class="shared-subjects">
              <li v-for="subject in item.subjects" :key="subject">{{ subject }}</li>
            </ul>
            <p v-if="item.missing" class="muted">{{ i18n.t('sharedMissing') }}</p>
          </article>
          <p v-if="unavailable" class="muted">{{ i18n.t('sharedUnavailable') }}</p>
        </template>
        <div class="editor-footer shared-actions">
          <button v-if="invalid" class="primary-button" @click="sheets.back()">
            {{ i18n.t('close') }}
          </button>
          <template v-else-if="hasOwn">
            <button class="primary-button" :disabled="!ready" @click="view">
              {{ i18n.t('viewTimetable') }}
            </button>
            <button class="secondary-button" :disabled="!ready || alreadyMine" @click="add">
              {{ i18n.t('addToMine') }}
            </button>
            <p class="muted">{{ i18n.t(ready && alreadyMine ? 'alreadyMine' : 'viewHelp') }}</p>
            <button class="text-button" :disabled="!ready" @click="use">
              {{ i18n.t('replaceMine') }}
            </button>
          </template>
          <template v-else>
            <button class="primary-button" :disabled="!ready" @click="use">
              {{ i18n.t('useTimetable') }}
            </button>
            <button class="text-button" @click="sheets.back()">{{ i18n.t('chooseOwn') }}</button>
          </template>
        </div>
      </div>
    </div>
  </dialog>
</template>
