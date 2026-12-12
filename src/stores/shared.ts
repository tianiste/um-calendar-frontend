import { ref } from 'vue'
import type { TimetableProgramme } from './calendar'
import { defineStore } from 'pinia'
import { isShareHash, parseShareHash, type SharedProgramme } from '@/services/shareLink'

/** A timetable received through a link, waiting for the visitor to accept or decline it. */
export const useSharedStore = defineStore('shared', () => {
  const pending = ref<{ programmes: SharedProgramme[] | null } | null>(null)
  /** What is being viewed, so it can still be added afterwards. */
  const viewed = ref<TimetableProgramme[]>([])
  function receive(hash: string): boolean {
    if (!isShareHash(hash)) return false
    pending.value = { programmes: parseShareHash(hash) }
    return true
  }
  return { pending, viewed, receive }
})
