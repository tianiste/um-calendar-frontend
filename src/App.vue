<script setup lang="ts">
import { computed } from 'vue'
import { RouterView } from 'vue-router'
import { useThemeStore } from '@/stores/theme'
import { useMobile } from '@/composables/useMobile'
import { useSheets } from '@/composables/useSheet'
import { useScheduleHistory } from '@/composables/useScheduleHistory'
import PreferenceControls from '@/components/PreferenceControls.vue'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import { useScheduleStore } from '@/stores/schedule'
import { calendarViews as views } from '@/services/schedulePeriod'
import AppIcon from '@/components/AppIcon.vue'
import logo from '../design/stitch/logo.svg'
import { useSwipeNavigation } from '@/composables/useSwipeNavigation'
useThemeStore()
const mobile = useMobile()
const sheets = useSheets()
useScheduleHistory()
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const schedule = useScheduleStore()
const tabsSwipe = useSwipeNavigation(
  (direction) => {
    const index = Math.max(0, Math.min(views.length - 1, views.indexOf(schedule.view) + direction))
    schedule.switchView(views[index]!)
  },
  { allowButtons: true },
)
const hasNews = computed(() =>
  calendar.selectedCalendars.some((name) => calendar.newClasses(name).length),
)
const labels = { day: 'daily', week: 'weekly', month: 'monthly' } as const
</script>
<template>
  <div class="app-shell">
    <header class="app-header">
      <div v-if="calendar.viewingShared" class="header-inner viewing">
        <strong role="status"><AppIcon name="eye" />{{ i18n.t('viewingShared') }}</strong>
        <button class="timetable-button" @click="calendar.stopViewing()">
          {{ i18n.t('backToMine') }}
        </button>
      </div>
      <div v-else class="header-inner">
        <div class="brand">
          <img :src="logo" alt="" width="36" height="36" />
          <div>
            <h1>UM Calendar</h1>
            <p>FOV Kranj</p>
          </div>
        </div>
        <div class="header-actions">
          <PreferenceControls v-if="!mobile || !calendar.selectedCalendar" />
          <button
            v-if="calendar.selectedCalendar"
            class="timetable-button"
            aria-haspopup="dialog"
            @click="sheets.open('timetable')"
          >
            <AppIcon name="school" />{{ i18n.t('myTimetable')
            }}<i v-if="hasNews" class="news-dot" role="img" :aria-label="i18n.t('newClasses')" />
          </button>
        </div>
      </div>
    </header>
    <RouterView />
    <nav
      v-if="calendar.selectedCalendar"
      class="bottom-nav"
      :aria-label="i18n.t('navigation')"
      @touchstart.passive="tabsSwipe.touchStart"
      @touchmove.passive="tabsSwipe.touchMove"
      @touchend.passive="tabsSwipe.touchEnd"
      @touchcancel.passive="tabsSwipe.cancel"
      @click.capture="tabsSwipe.click"
    >
      <div>
        <button
          v-for="view in views"
          :key="view"
          :class="{ active: schedule.view === view }"
          :aria-current="schedule.view === view ? 'page' : undefined"
          @click="schedule.switchView(view)"
        >
          <AppIcon :name="view" :size="22" /><span>{{ i18n.t(labels[view]) }}</span>
        </button>
      </div>
    </nav>
  </div>
</template>
