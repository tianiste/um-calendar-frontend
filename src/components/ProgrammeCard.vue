<script setup lang="ts">
import { computed } from 'vue'
import { classSubjects } from '@/services/classSubject'
import { eventGroups } from '@/services/eventDisplay'
import { programmeParts } from '@/services/programmeLabel'
import { programmeColor } from '@/services/programmeColor'
import { useCalendarStore } from '@/stores/calendar'
import { useLanguageStore } from '@/stores/language'
import AppIcon from './AppIcon.vue'
import GroupChips from './GroupChips.vue'
const props = defineProps<{ name: string }>()
const emit = defineEmits<{ edit: []; remove: [] }>()
const calendar = useCalendarStore()
const i18n = useLanguageStore()
const parts = computed(() => programmeParts(props.name, i18n.language))
const state = computed(() => calendar.programmes.find((item) => item.name === props.name))
const hidden = computed(() => calendar.hiddenProgrammes.includes(props.name))
const titles = computed(() => calendar.classesFor(props.name))
const group = computed({
  get: () => calendar.groupFor(props.name),
  set: (value) => calendar.setSelectedGroup(value, props.name),
})
const groups = computed(() => {
  const found = eventGroups(titles.value)
  return group.value && !found.includes(group.value) ? [...found, group.value] : found
})
const fresh = computed(() => calendar.newClasses(props.name).length)
const classes = computed(() => {
  const chosen = calendar.selectedClasses[props.name]
  if (!chosen) return i18n.t('allClasses')
  const subjects = classSubjects(titles.value)
  const picked = subjects.filter((subject) =>
    subject.classes.some((item) => chosen.includes(item.title)),
  )
  return `${picked.length} / ${subjects.length} ${i18n.t('subjects')}`
})
</script>
<template>
  <article
    class="panel programme-card"
    :class="{ 'is-hidden': hidden }"
    :style="{ '--programme-color': programmeColor(name) }"
  >
    <header class="two-lines">
      <strong>{{ parts.title }}</strong
      ><small>{{ parts.details }}</small>
    </header>
    <p v-if="state?.loading && !state.lastSynced" class="muted" role="status">
      {{ i18n.t('loading') }}
    </p>
    <div v-else-if="state?.error" class="card-row" role="alert">
      <span>{{ i18n.t('loadError') }}</span>
      <button class="text-button" @click="calendar.loadCalendar(name)">
        {{ i18n.t('retry') }}
      </button>
    </div>
    <p v-else-if="!titles.length" class="muted">{{ i18n.t('notPublished') }}</p>
    <template v-else>
      <GroupChips v-if="groups.length" v-model="group" :groups="groups" />
      <button class="card-row classes-row" @click="emit('edit')">
        <span>{{ i18n.t('classes') }}</span
        ><strong>{{ classes }}</strong
        ><span v-if="fresh" class="new-badge">{{ fresh }} {{ i18n.t('new') }}</span
        ><span class="row-action">{{ i18n.t('edit') }}<AppIcon name="right" :size="16" /></span>
      </button>
    </template>
    <footer class="card-row">
      <button class="text-button" :aria-pressed="hidden" @click="calendar.toggleProgramme(name)">
        <AppIcon :name="hidden ? 'eyeOff' : 'eye'" :size="18" />{{
          i18n.t(hidden ? 'showProgramme' : 'hideProgramme')
        }}
      </button>
      <button
        class="text-button danger"
        :aria-label="`${i18n.t('removeProgramme')}: ${parts.title}`"
        @click="emit('remove')"
      >
        {{ i18n.t('remove') }}
      </button>
    </footer>
  </article>
</template>
