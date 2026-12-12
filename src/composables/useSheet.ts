import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/** Dialog state held in browser history, so the system Back gesture closes the sheet. */
export function useSheet(name: string) {
  const route = useRoute()
  const router = useRouter()
  const sheets = computed(() =>
    String(route.query.sheet || '')
      .split('.')
      .filter(Boolean),
  )
  const isOpen = computed(() => sheets.value.includes(name))
  function open() {
    if (isOpen.value) return
    void router.push({ query: { ...route.query, sheet: [...sheets.value, name].join('.') } })
  }
  function close() {
    if (isOpen.value) router.back()
  }
  return { isOpen, open, close }
}
