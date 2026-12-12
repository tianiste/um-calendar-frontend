import { ref } from 'vue'

interface SwipeOptions {
  /** Let swipes start on buttons and disclosures; their tap is suppressed after a swipe. */
  allowButtons?: boolean
  /** Follows the finger horizontally. Called with null when a drag ends without navigating. */
  drag?: (offset: number | null) => void
}

export function useSwipeNavigation(
  move: (direction: number, offset: number) => void,
  options: SwipeOptions = {},
) {
  const swiped = ref(false)
  let swipeEndedAt = 0
  let dragging = false
  let start: { x: number; y: number; time: number } | null = null
  function touchStart(event: TouchEvent) {
    cancel()
    swiped.value = false
    const touch = event.touches[0]
    const target = event.target as Element
    start =
      event.touches.length === 1 &&
      touch &&
      !target.closest(
        options.allowButtons
          ? 'input, select, a, textarea, [data-no-swipe]'
          : 'button, input, select, a, textarea, summary, details, [data-no-swipe]',
      ) &&
      touch.clientX > 24 &&
      touch.clientX < window.innerWidth - 24
        ? { x: touch.clientX, y: touch.clientY, time: Date.now() }
        : null
  }
  function touchMove(event: TouchEvent) {
    if (event.touches.length !== 1) return cancel()
    const touch = event.touches[0]
    if (!start || !touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (!dragging && Math.abs(dy) > 40) return cancel()
    if (!options.drag) return
    if (!dragging && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) dragging = true
    if (dragging) options.drag(dx)
  }
  function touchEnd(event: TouchEvent) {
    const touch = event.changedTouches[0]
    if (start && touch) {
      const dx = touch.clientX - start.x,
        dy = touch.clientY - start.y
      // A followed drag has visible feedback, so it may be slower than a blind swipe.
      const deliberate =
        dragging || (Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - start.time < 900)
      if (Math.abs(dx) >= 70 && deliberate) {
        swiped.value = true
        swipeEndedAt = Date.now()
        dragging = false
        move(dx < 0 ? 1 : -1, dx)
      }
    }
    cancel()
  }
  function cancel() {
    if (dragging) options.drag?.(null)
    dragging = false
    start = null
  }
  function click(event: MouseEvent) {
    if (swiped.value && Date.now() - swipeEndedAt < 450) {
      event.preventDefault()
      event.stopPropagation()
    }
    swiped.value = false
  }
  return { touchStart, touchMove, touchEnd, cancel, click }
}
