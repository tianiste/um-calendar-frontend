<script setup lang="ts">
import { computed } from 'vue'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import { useScheduleStore } from '@/stores/schedule'
import { useNow } from '@/composables/useNow'
import { sameDay } from '@/services/eventDisplay'
import type { CalendarEvent } from '@/types/calendar'
import ProgrammeBadge from './ProgrammeBadge.vue'
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const schedule = useScheduleStore()
const now = useNow()
const eligible = computed(() => calendar.visibleEvents.filter((event) => !calendar.dimmed(event)))
const current = computed(() =>
  eligible.value.filter((event) => event.start <= now.value && event.end > now.value),
)
const next = computed(() => eligible.value.find((event) => event.start > now.value))
const items = computed(() =>
  current.value.length ? current.value : next.value ? [next.value] : [],
)
function when(event: CalendarEvent) {
  const day = sameDay(event.start, now.value)
    ? i18n.t('today')
    : i18n.date(event.start, { weekday: 'short', day: 'numeric', month: 'short' })
  return `${day}, ${i18n.time(event.start)}–${i18n.time(event.end)}`
}
function minutesLeft(event: CalendarEvent) {
  return Math.ceil(((current.value.length ? +event.end : +event.start) - +now.value) / 60000)
}
function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  return `${hours ? `${hours} ${i18n.t('hours')} ` : ''}${minutes % 60} ${i18n.t('minutes')}`
}
</script>
<template>
  <section class="panel mobile-now-next">
    <details v-if="items.length">
      <summary>
        <strong
          ><b
            >{{ i18n.t(current.length ? 'nowShort' : 'nextShort')
            }}<template v-if="current.length > 1"> ({{ current.length }})</template>:</b
          >
          {{ items[0]!.title }}</strong
        >
        <span
          >{{ when(items[0]!)
          }}<template v-if="items[0]!.location"> · {{ items[0]!.location }}</template></span
        >
        <span
          v-if="current.length > 1 || calendar.overlaps.has(items[0]!.id)"
          class="overlap-note"
          >{{ i18n.t('overlap') }}</span
        >
      </summary>
      <div v-for="event in items" :key="event.id" class="mobile-class-detail">
        <strong>{{ event.title }}</strong>
        <ProgrammeBadge v-if="event.programme" :name="event.programme" />
        <p>
          {{ i18n.date(event.start) }} · {{ i18n.time(event.start) }}–{{ i18n.time(event.end) }} ·
          {{ event.location }}
        </p>
        <p v-if="minutesLeft(event) < 1440">
          {{ i18n.t(current.length ? 'remaining' : 'startsIn') }} {{ duration(minutesLeft(event)) }}
        </p>
        <button class="text-button" @click="schedule.openDay(event.start)">
          {{ i18n.t('openDay') }}
        </button>
      </div>
      <div v-if="current.length && next" class="mobile-class-detail">
        <small>{{ i18n.t('nextClass') }}</small>
        <strong>{{ next.title }}</strong>
        <ProgrammeBadge v-if="next.programme" :name="next.programme" />
        <p>
          {{ i18n.date(next.start) }} · {{ i18n.time(next.start) }}–{{ i18n.time(next.end) }} ·
          {{ next.location }}
        </p>
        <p v-if="calendar.overlaps.has(next.id)" class="overlap-note">{{ i18n.t('overlap') }}</p>
        <button class="text-button" @click="schedule.openDay(next.start)">
          {{ i18n.t('openDay') }}
        </button>
      </div>
    </details>
    <p v-else>{{ i18n.t('noNextClass') }}</p>
  </section>
</template>
