import { computed, ref } from 'vue'

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}
const prompt = ref<InstallPromptEvent | null>(null)
const installed = ref(false)

/** Registered at startup because the browser may offer installation before the UI mounts. */
export function listenForInstall() {
  installed.value =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    prompt.value = event as InstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    installed.value = true
    prompt.value = null
  })
}
export function useInstall() {
  const iphone = /iPhone|iPod/.test(navigator.userAgent)
  return {
    canInstall: computed(() => !installed.value && !!prompt.value),
    // iOS has no install prompt; people have to use the Share menu.
    showIosHint: computed(() => !installed.value && iphone),
    async install() {
      const event = prompt.value
      prompt.value = null
      await event?.prompt()
    },
  }
}
