import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { calendarViews, type CalendarView } from '@/services/schedulePeriod'

export type { CalendarView }
const VIEW_KEY = 'um-calendar-view'

function savedView(): CalendarView {
  try {
    const saved = localStorage.getItem(VIEW_KEY) as CalendarView
    if (calendarViews.includes(saved)) return saved
  } catch {
    /* Optional preference. */
  }
  return 'week'
}

export const useScheduleStore = defineStore('schedule', () => {
  const view = ref<CalendarView>(savedView())
  const previousView = ref<'week' | 'month'>('week')
  const date = ref(new Date())
  const selecting = ref(false)
  const direction = ref(1)
  const transitionId = ref(0)
  // Horizontal finger offset the incoming page continues from after a swipe.
  const swipeOffset = ref(0)
  watch(view, (value) => {
    try {
      localStorage.setItem(VIEW_KEY, value)
    } catch {
      /* Optional preference. */
    }
  })
  function setView(value: CalendarView) {
    if (value !== view.value) {
      direction.value = calendarViews.indexOf(value) > calendarViews.indexOf(view.value) ? 1 : -1
      transitionId.value++
    }
    swipeOffset.value = 0
    if (view.value !== 'day') previousView.value = view.value
    view.value = value
  }
  function switchView(value: CalendarView) {
    setView(value)
    selecting.value = false
  }
  function openDay(value: Date) {
    date.value = new Date(value)
    switchView('day')
  }
  function move(amount: number, offset = 0) {
    direction.value = amount < 0 ? -1 : 1
    swipeOffset.value = offset
    transitionId.value++
    const next = new Date(date.value)
    if (view.value === 'month') {
      const day = next.getDate()
      next.setDate(1)
      next.setMonth(next.getMonth() + amount)
      next.setDate(Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
    } else next.setDate(next.getDate() + amount * (view.value === 'week' ? 7 : 1))
    date.value = next
  }
  return {
    view,
    previousView,
    date,
    selecting,
    direction,
    transitionId,
    swipeOffset,
    setView,
    switchView,
    openDay,
    move,
  }
})
