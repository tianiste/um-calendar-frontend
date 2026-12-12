import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/**
 * Open screens above the timetable, kept in browser history as `?sheet=timetable.add`. The system
 * Back gesture therefore steps out of them one at a time.
 */
export function useSheets() {
  const route = useRoute()
  const router = useRouter()
  const stack = computed(() =>
    String(route.query.sheet || '')
      .split('.')
      .filter(Boolean),
  )
  const top = computed(() => stack.value[stack.value.length - 1] || '')
  function open(name: string) {
    if (top.value === name) return
    void router.push({ query: { ...route.query, sheet: [...stack.value, name].join('.') } })
  }
  /** Moves on to another screen; Back then skips the one being left. */
  function replace(name: string) {
    return router.replace({ query: { ...route.query, sheet: name } })
  }
  function back(steps = 1) {
    if (stack.value.length) router.go(-Math.min(steps, stack.value.length))
  }
  function closeAll() {
    back(stack.value.length)
  }
  return { stack, top, open, replace, back, closeAll }
}
