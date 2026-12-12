<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useCalendarStore } from '@/stores/calendar'
import { useScheduleStore } from '@/stores/schedule'
import { useLanguageStore } from '@/stores/language'
import { eventsForDay, sameDay } from '@/services/eventDisplay'
import { weekStart } from '@/services/schedulePeriod'
import EventCard from './EventCard.vue'
import AppIcon from './AppIcon.vue'
import CurrentClassBanner from './CurrentClassBanner.vue'
const calendar = useCalendarStore()
const schedule = useScheduleStore()
const i18n = useLanguageStore()
const days = computed(() => {
  const start = weekStart(schedule.date)
  return Array.from(
    { length: 7 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  )
})
// Manual choices last while the week is shown, including across timetable refreshes.
const toggled = ref<Map<number, boolean>>(new Map())
watch(
  () => +days.value[0]!,
  () => {
    toggled.value = new Map()
  },
)
const collapsed = computed(() => {
  const now = new Date()
  const current = days.value.some((day) => sameDay(day, now))
  return new Set(
    days.value.flatMap((day, index) => {
      const past = current && day < now && !sameDay(day, now)
      const empty = !eventsForDay(calendar.visibleEvents, day).length && !sameDay(day, now)
      return (toggled.value.get(index) ?? (past || empty)) ? [index] : []
    }),
  )
})
const weekEvents = computed(() =>
  calendar.visibleEvents.filter((event) =>
    days.value.some((day) => eventsForDay([event], day).length > 0),
  ),
)
function toggle(index: number) {
  toggled.value.set(index, !collapsed.value.has(index))
}
function setAll(value: boolean) {
  toggled.value = new Map(days.value.map((_, index) => [index, value]))
}
</script>
<template>
  <CurrentClassBanner :events="weekEvents" />
  <div class="week-tools">
    <span
      >{{
        days.reduce((total, day) => total + eventsForDay(calendar.visibleEvents, day).length, 0)
      }}
      {{ i18n.t('events') }}</span
    >
    <div>
      <button class="text-button" @click="setAll(true)">
        {{ i18n.t('collapseAll') }}</button
      ><button class="text-button" @click="setAll(false)">{{ i18n.t('expandAll') }}</button>
    </div>
  </div>
  <div class="week-stream">
    <section
      v-for="(day, index) in days"
      :key="day.toISOString()"
      class="week-day"
      :class="{ 'is-today': sameDay(day, new Date()) }"
    >
      <button
        class="day-heading"
        :aria-expanded="!collapsed.has(index)"
        :aria-controls="'week-day-' + index"
        @click="toggle(index)"
      >
        <span class="date-number">{{ day.getDate() }}</span
        ><span class="day-heading-text"
          ><strong>{{ i18n.date(day, { weekday: 'long', month: 'short', day: 'numeric' }) }}</strong
          ><small
            >{{ eventsForDay(calendar.visibleEvents, day).length }} {{ i18n.t('events')
            }}<template v-if="sameDay(day, new Date())"> · {{ i18n.t('today') }}</template></small
          ></span
        ><AppIcon :name="collapsed.has(index) ? 'down' : 'up'" />
      </button>
      <div v-show="!collapsed.has(index)" :id="'week-day-' + index" class="day-content">
        <EventCard
          v-for="event in eventsForDay(calendar.visibleEvents, day)"
          :key="event.id + event.start.toISOString()"
          :event="event"
        />
        <p v-if="!eventsForDay(calendar.visibleEvents, day).length" class="empty-day">
          {{ i18n.t('empty') }}
        </p>
        <button class="open-day text-button" @click="schedule.openDay(day)">
          {{ i18n.t('openDay') }}<AppIcon name="right" :size="16" />
        </button>
      </div>
    </section>
  </div>
</template>
