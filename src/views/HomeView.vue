<script setup lang="ts">
import FirstVisit from '@/components/FirstVisit.vue'
import MyTimetable from '@/components/MyTimetable.vue'
import SharedTimetable from '@/components/SharedTimetable.vue'
import ViewingBar from '@/components/ViewingBar.vue'
import MonthView from '@/components/MonthView.vue'
import WeekView from '@/components/WeekView.vue'
import DayView from '@/components/DayView.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useCalendarStore } from '@/stores/calendar'
import { useScheduleStore } from '@/stores/schedule'
import { useLanguageStore } from '@/stores/language'
import { eventTypes } from '@/services/eventDisplay'
import { computed, onMounted, onUnmounted, ref, nextTick, watch } from 'vue'
import { useMobile } from '@/composables/useMobile'
import MobileNowNext from '@/components/MobileNowNext.vue'
import { useNow } from '@/composables/useNow'
import { useSwipeNavigation } from '@/composables/useSwipeNavigation'
import NextClassCard from '@/components/NextClassCard.vue'
import ProgrammeStatus from '@/components/ProgrammeStatus.vue'
import ScheduleChanges from '@/components/ScheduleChanges.vue'
import { sameDay } from '@/services/eventDisplay'
import { programmeLabel } from '@/services/programmeLabel'
import { showsNow } from '@/services/schedulePeriod'
import ScheduleNavigation from '@/components/ScheduleNavigation.vue'
const calendar = useCalendarStore()
const schedule = useScheduleStore()
const i18n = useLanguageStore()
const now = useNow()
const mobile = useMobile()
const motion = ref<HTMLElement | null>(null)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
function slideFrom(offset: number, opacity: number) {
  motion.value?.animate(
    [
      { opacity, transform: `translateX(${offset}px)` },
      { opacity: 1, transform: 'translateX(0)' },
    ],
    { duration: 200, easing: 'ease-out' },
  )
}
watch(
  () => schedule.transitionId,
  async () => {
    await nextTick()
    if (!motion.value) return
    motion.value.style.transform = ''
    motion.value.getAnimations().forEach((animation) => animation.cancel())
    if (!mobile.value || reducedMotion.matches) return
    // After a swipe the next page arrives from just beyond where the finger let go.
    if (schedule.swipeOffset)
      slideFrom(schedule.direction * motion.value.offsetWidth + schedule.swipeOffset, 1)
    else slideFrom(schedule.direction * 18, 0.55)
  },
)
let dragOffset = 0
function followFinger(offset: number | null) {
  if (!motion.value || reducedMotion.matches) return
  motion.value.style.transform = offset ? `translateX(${offset}px)` : ''
  if (offset === null) slideFrom(dragOffset, 1)
  dragOffset = offset ?? 0
}
const unpublished = computed(() =>
  calendar.programmes
    .filter((item) => item.lastSynced && !item.loading && !item.events.length)
    .map((item) => item.name),
)
const syncProblem = computed(
  () => (calendar.usingSaved && !calendar.loading) || calendar.failedCalendars.length > 0,
)
const swipe = useSwipeNavigation((direction, offset) => schedule.move(direction, offset), {
  allowButtons: true,
  drag: followFinger,
})
const awayFromToday = computed(() => !showsNow(schedule.view, schedule.date, now.value))
let lastNow = now.value
watch(now, (value) => {
  // A page left open overnight moves on, unless the visitor was looking at another date.
  if (!sameDay(value, lastNow) && showsNow(schedule.view, schedule.date, lastNow))
    schedule.date = value
  lastNow = value
})
const STALE_AFTER = 15 * 60 * 1000
function refreshIfStale() {
  if (document.visibilityState !== 'visible' || !navigator.onLine) return
  if (calendar.lastSynced && Date.now() - +calendar.lastSynced > STALE_AFTER) reconnect()
}
function reconnect() {
  if (calendar.selectedCalendar && !calendar.loading) void calendar.refreshCalendars()
}
// Saved programmes load straight away; the catalogue then resolves any that were renamed.
void calendar.setCalendars(calendar.loadSavedCalendars())
void calendar.loadCatalogue()
onMounted(() => {
  window.addEventListener('online', reconnect)
  document.addEventListener('visibilitychange', refreshIfStale)
})
onUnmounted(() => {
  window.removeEventListener('online', reconnect)
  document.removeEventListener('visibilitychange', refreshIfStale)
})
</script>
<template>
  <main class="main-content">
    <FirstVisit v-if="!calendar.selectedCalendar" />
    <MyTimetable />
    <SharedTimetable />
    <template v-if="calendar.selectedCalendar">
      <ViewingBar v-if="calendar.viewingShared" />
      <ScheduleNavigation v-if="mobile && calendar.lastSynced" />
      <ProgrammeStatus v-if="!mobile || syncProblem" />
      <p v-for="name in unpublished" :key="name" class="panel notice" role="status">
        <strong>{{ programmeLabel(name, i18n.language) }}</strong
        ><br />{{ i18n.t('notPublished') }}
      </p>
      <ScheduleChanges />
      <div
        v-if="calendar.selectedCalendars.every((name) => calendar.hiddenProgrammes.includes(name))"
        class="panel daily-insights"
      >
        <p>{{ i18n.t('allHidden') }}</p>
        <button class="text-button" @click="calendar.showAllProgrammes()">
          {{ i18n.t('showAll') }}
        </button>
      </div>
      <section
        v-if="calendar.loading && !calendar.lastSynced"
        class="panel state-panel"
        role="status"
        aria-live="polite"
      >
        <div class="spinner" />
        <h2>{{ i18n.t('loading') }}</h2>
        <div v-for="n in 3" :key="n" class="skeleton" />
      </section>
      <section v-else-if="calendar.error" class="panel state-panel error-state" role="alert">
        <AppIcon name="warning" :size="36" />
        <h2>{{ i18n.t('loadError') }}</h2>
        <p>{{ i18n.t('errorHelp') }}</p>
        <button class="primary-button" @click="calendar.refreshCalendars()">
          {{ i18n.t('retry') }}
        </button>
      </section>
      <template v-else>
        <p v-if="calendar.failedCalendars.length" class="offline-status" role="status">
          {{ i18n.t('incompleteTimetable') }}
        </p>
        <MobileNowNext v-if="mobile && schedule.view !== 'month'" />
        <NextClassCard v-if="!mobile" />
        <ScheduleNavigation v-if="!mobile" />
        <div
          class="swipe-schedule"
          @touchstart.passive="swipe.touchStart"
          @touchmove.passive="swipe.touchMove"
          @touchend.passive="swipe.touchEnd"
          @touchcancel.passive="swipe.cancel"
          @click.capture="swipe.click"
        >
          <div ref="motion" class="schedule-motion">
            <MonthView v-if="schedule.view === 'month'" />
            <WeekView v-else-if="schedule.view === 'week'" />
            <DayView v-else />
          </div>
        </div>
        <button
          v-if="!mobile && awayFromToday"
          class="floating-today"
          @click="schedule.date = new Date()"
        >
          <AppIcon name="day" :size="18" />{{ i18n.t('today') }}
        </button>
        <footer v-if="!mobile" class="legend panel">
          <h2>{{ i18n.t('legend') }}</h2>
          <div>
            <span v-for="type in eventTypes" :key="type" :class="type"
              ><i class="event-dot" />{{ i18n.t(type) }}</span
            >
          </div>
        </footer>
      </template>
    </template>
  </main>
</template>
