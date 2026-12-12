<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { eventTypes } from '@/services/eventDisplay'
import { programmeParts } from '@/services/programmeLabel'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import { useSheets } from '@/composables/useSheet'
import { useSheetDrag } from '@/composables/useSheetDrag'
import AppIcon from './AppIcon.vue'
import InstallPanel from './InstallPanel.vue'
import PreferenceControls from './PreferenceControls.vue'
import ProgrammeCard from './ProgrammeCard.vue'
import ProgrammeEditor from './ProgrammeEditor.vue'
import ProgrammeSearch from './ProgrammeSearch.vue'
import ShareButton from './ShareButton.vue'
import ProgrammeStatus from './ProgrammeStatus.vue'
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const sheets = useSheets()
const dialog = ref<HTMLDialogElement | null>(null)
const body = ref<HTMLElement | null>(null)
const isOpen = computed(() => sheets.stack.value[0] === 'timetable' && !calendar.viewingShared)
const drag = useSheetDrag(dialog, () => sheets.closeAll())
const programme = ref('')
const removed = ref<{ name: string; index: number } | null>(null)
const screen = computed(() => {
  if (sheets.top.value === 'classes' && programme.value) return 'classes'
  return sheets.top.value === 'add' ? 'add' : 'overview'
})
const title = computed(() =>
  i18n.t(
    screen.value === 'overview'
      ? 'myTimetable'
      : screen.value === 'classes' && calendar.selectedCalendars.includes(programme.value)
        ? 'editClasses'
        : 'addProgramme',
  ),
)
let returnFocus: HTMLElement | null = null
watch(isOpen, async (open) => {
  if (open) {
    returnFocus = document.activeElement as HTMLElement
    removed.value = null
    dialog.value?.showModal()
    document.body.style.overflow = 'hidden'
  } else {
    dialog.value?.close()
    document.body.style.overflow = ''
    await nextTick()
    returnFocus?.focus()
  }
})
watch(screen, async () => {
  await nextTick()
  body.value?.scrollTo(0, 0)
})
onUnmounted(() => {
  document.body.style.overflow = ''
})
function edit(name: string) {
  programme.value = name
  sheets.open('classes')
}
function finish() {
  sheets.back(sheets.stack.value.length - 1)
}
function remove(name: string) {
  removed.value = { name, index: calendar.selectedCalendars.indexOf(name) }
  void calendar.removeCalendar(name)
}
function undo() {
  if (!removed.value) return
  const names = [...calendar.selectedCalendars]
  names.splice(removed.value.index, 0, removed.value.name)
  removed.value = null
  void calendar.setCalendars(names)
}
</script>
<template>
  <dialog
    ref="dialog"
    class="sheet"
    :aria-label="title"
    @cancel.prevent="sheets.back()"
    @click="$event.target === dialog && sheets.closeAll()"
  >
    <div v-if="isOpen" class="sheet-inner">
      <header
        class="sheet-header"
        @touchstart.passive="drag.touchStart"
        @touchmove.passive="drag.touchMove"
        @touchend.passive="drag.touchEnd"
        @touchcancel.passive="drag.cancel"
      >
        <button
          v-if="screen !== 'overview'"
          class="icon-button"
          :aria-label="i18n.t('back')"
          @click="sheets.back()"
        >
          <AppIcon name="back" />
        </button>
        <h2>{{ title }}</h2>
        <button
          v-if="screen === 'overview'"
          class="text-button sheet-close"
          @click="sheets.closeAll()"
        >
          {{ i18n.t('closeFilters') }}
        </button>
      </header>
      <div ref="body" class="sheet-body">
        <template v-if="screen === 'overview'">
          <div v-if="calendar.replaced" class="panel card-row" role="status">
            <span>{{ i18n.t('replacedTimetable') }}</span>
            <button class="text-button" @click="calendar.undoReplace()">
              {{ i18n.t('undo') }}
            </button>
            <button
              class="icon-button"
              :aria-label="i18n.t('dismissUndo')"
              @click="calendar.dismissReplaced()"
            >
              <AppIcon name="close" :size="18" />
            </button>
          </div>
          <ProgrammeCard
            v-for="name in calendar.selectedCalendars"
            :key="name"
            :name="name"
            @edit="edit(name)"
            @remove="remove(name)"
          />
          <div v-if="removed" class="panel card-row" role="status">
            <span
              >{{ i18n.t('removed') }}:
              {{ programmeParts(removed.name, i18n.language).title }}</span
            >
            <button class="text-button" @click="undo">{{ i18n.t('undo') }}</button>
          </div>
          <button class="primary-button add-programme" @click="sheets.open('add')">
            <AppIcon name="plus" :size="18" />{{ i18n.t('addProgramme') }}
          </button>
          <ShareButton />
          <label v-if="calendar.hasGroupFilter" class="hide-groups-toggle"
            ><input v-model="calendar.hideOtherGroups" type="checkbox" />{{
              i18n.t('hideGroups')
            }}</label
          >
          <h3 class="sheet-section">{{ i18n.t('settings') }}</h3>
          <div class="panel sheet-row">
            <strong>{{ i18n.t('appearance') }}</strong>
            <PreferenceControls />
          </div>
          <InstallPanel />
          <template v-if="calendar.selectedCalendars.length">
            <div class="sheet-row">
              <strong>{{ i18n.t('syncDetails') }}</strong>
              <button
                class="icon-button"
                :aria-label="i18n.t('refresh')"
                :disabled="calendar.loading"
                @click="calendar.refreshCalendars()"
              >
                <AppIcon name="refresh" />
              </button>
            </div>
            <ProgrammeStatus />
          </template>
          <footer class="legend panel">
            <h2>{{ i18n.t('legend') }}</h2>
            <div>
              <span v-for="type in eventTypes" :key="type" :class="type"
                ><i class="event-dot" />{{ i18n.t(type) }}</span
              >
            </div>
          </footer>
        </template>
        <KeepAlive include="ProgrammeSearch">
          <ProgrammeSearch v-if="screen === 'add'" @choose="edit" />
        </KeepAlive>
        <ProgrammeEditor
          v-if="screen === 'classes'"
          :key="programme"
          :name="programme"
          @done="finish"
        />
      </div>
    </div>
  </dialog>
</template>
