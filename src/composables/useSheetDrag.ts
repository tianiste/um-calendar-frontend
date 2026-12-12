import type { Ref } from 'vue'

/** Drag a bottom sheet down by its header to dismiss it. */
export function useSheetDrag(sheet: Ref<HTMLElement | null>, close: () => void) {
  let startY: number | null = null
  let offset = 0
  function reset() {
    startY = null
    offset = 0
    if (sheet.value) sheet.value.style.transform = ''
  }
  function touchStart(event: TouchEvent) {
    reset()
    // Wider screens show a centred dialog instead of a sheet.
    if (event.touches.length === 1 && window.innerWidth < 700) startY = event.touches[0]!.clientY
  }
  function touchMove(event: TouchEvent) {
    if (event.touches.length !== 1) return reset()
    if (startY === null || !sheet.value) return
    offset = Math.max(0, event.touches[0]!.clientY - startY)
    sheet.value.style.transform = offset ? `translateY(${offset}px)` : ''
  }
  function touchEnd() {
    const dismiss = offset > 90
    reset()
    if (dismiss) close()
  }
  return { touchStart, touchMove, touchEnd, cancel: reset }
}
