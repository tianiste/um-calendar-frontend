<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterView } from 'vue-router'
import { useThemeStore } from '@/stores/theme'
import { useMobile } from '@/composables/useMobile'
import { useSheet } from '@/composables/useSheet'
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
const filters = useSheet('filters')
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
const labels = { day: 'daily', week: 'weekly', month: 'monthly' } as const
onMounted(() => calendar.loadSavedGroup())
</script>
<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="header-inner">
        <div class="brand">
          <button
            v-if="schedule.selecting && calendar.selectedCalendar"
            class="icon-button"
            :aria-label="i18n.t('back')"
            @click="schedule.selecting = false"
          >
            <AppIcon name="back" /></button
          ><img :src="logo" alt="" width="36" height="36" />
          <div>
            <h1>UM Calendar</h1>
            <p>FOV Kranj</p>
          </div>
        </div>
        <button
          v-if="mobile && calendar.selectedCalendar"
          class="filters-button"
          aria-haspopup="dialog"
          :aria-expanded="filters.isOpen.value"
          @click="filters.open()"
        >
          <AppIcon name="filter" />{{ i18n.t('mobileFilters')
          }}<span v-if="calendar.activeFilters" class="filter-count">{{
            calendar.activeFilters
          }}</span>
        </button>
        <PreferenceControls v-else />
      </div>
    </header>
    <RouterView />
    <nav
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
          :class="{ active: schedule.view === view && !schedule.selecting }"
          :aria-current="schedule.view === view && !schedule.selecting ? 'page' : undefined"
          @click="schedule.switchView(view)"
        >
          <AppIcon :name="view" :size="22" /><span>{{ i18n.t(labels[view]) }}</span>
        </button>
      </div>
    </nav>
  </div>
</template>
