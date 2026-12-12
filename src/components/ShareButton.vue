<script setup lang="ts">
import { computed, ref } from 'vue'
import { shareUrl } from '@/services/shareLink'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import AppIcon from './AppIcon.vue'
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const copied = ref(false)
const manual = ref(false)
// Hidden programmes are left out: the link carries what the visitor sees.
const names = computed(() =>
  calendar.selectedCalendars.filter((name) => !calendar.hiddenProgrammes.includes(name)),
)
const url = computed(() =>
  shareUrl(
    window.location.origin,
    names.value.map((name) => ({
      name,
      group: calendar.groupFor(name),
      classes: calendar.selectedClasses[name] ?? null,
      published: calendar.classesFor(name),
    })),
  ),
)
async function share() {
  copied.value = manual.value = false
  if (navigator.share) {
    try {
      await navigator.share({ title: 'UM Calendar', text: i18n.t('shareText'), url: url.value })
      return
    } catch (error) {
      // Closing the share menu is not a failure.
      if ((error as Error).name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url.value)
    copied.value = true
  } catch {
    manual.value = true
  }
}
</script>
<template>
  <div v-if="names.length" class="share">
    <button class="secondary-button" @click="share">
      <AppIcon name="share" :size="18" />{{ i18n.t('shareTimetable') }}
    </button>
    <p class="muted" role="status">
      {{ i18n.t(copied ? 'linkCopied' : manual ? 'copyManually' : 'shareHelp') }}
    </p>
    <input
      v-if="manual"
      class="share-link"
      readonly
      :value="url"
      :aria-label="i18n.t('shareTimetable')"
      @focus="($event.target as HTMLInputElement).select()"
    />
  </div>
</template>
