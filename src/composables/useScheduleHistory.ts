import { watch } from 'vue'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'
import { useScheduleStore, type CalendarView } from '@/stores/schedule'
import { parseLocalDate } from '@/services/scheduleInsights'
import { calendarViews, dateKey } from '@/services/schedulePeriod'
import { leftAt } from '@/services/viewScroll'
import { isShareHash } from '@/services/shareLink'
import { useSharedStore } from '@/stores/shared'
import { useSheets } from './useSheet'
import { sameDay } from '@/services/eventDisplay'

/**
 * Keeps the view and date in the URL. Changing view adds a history entry so Back returns to
 * the previous one; changing date replaces it so Back never steps through every swipe.
 * Today is written without a date, so a reopened page does not stay on an old day.
 */
export function useScheduleHistory() {
  const schedule = useScheduleStore()
  const route = useRoute()
  const router = useRouter()
  const shared = useSharedStore()
  const sheets = useSheets()

  function query() {
    return {
      view: schedule.view,
      ...(sameDay(schedule.date, new Date()) ? {} : { date: dateKey(schedule.date) }),
    }
  }
  function apply(values: Pick<LocationQuery, string>) {
    const view = values.view as CalendarView
    if (!calendarViews.includes(view)) return
    const date = parseLocalDate(String(values.date || '')) || new Date()
    if (!sameDay(date, schedule.date)) schedule.date = date
    if (view !== schedule.view) schedule.setView(view)
  }

  apply(Object.fromEntries(new URLSearchParams(window.location.search)))
  // Shared choices leave the address bar at once, so reloading does not ask about them again.
  async function settle(hash: string) {
    const received = shared.receive(hash)
    await router.replace({ query: query() })
    if (received) sheets.open('shared')
  }
  let started = false
  void router.isReady().then(async () => {
    if (route.name === 'home') await settle(route.hash)
    started = true
  })
  // A shared link opened while the app is already running only changes the hash.
  watch(
    () => route.hash,
    (hash) => {
      if (started && isShareHash(hash)) void settle(hash)
    },
  )

  let transition = schedule.transitionId
  watch([() => schedule.view, () => schedule.date], ([view]) => {
    const navigated = transition !== schedule.transitionId
    transition = schedule.transitionId
    const next = query()
    if (route.name !== 'home') return
    if (route.query.view === next.view && route.query.date === next.date) return
    const viewChanged = route.query.view !== view
    if (viewChanged) leftAt.set(history.state?.position, window.scrollY)
    // The router stores the old scroll position while navigating, so reset it afterwards.
    void router[viewChanged ? 'push' : 'replace']({ query: next }).then(() => {
      if (navigated) window.scrollTo(0, 0)
    })
  })
  watch(
    () => [route.query.view, route.query.date],
    () => apply(route.query),
  )
}
