<script setup lang="ts">
import { useLanguageStore } from '@/stores/language'
defineProps<{ groups: string[]; modelValue: string | null }>()
const emit = defineEmits<{ 'update:modelValue': [group: string | null] }>()
const i18n = useLanguageStore()
</script>
<template>
  <div class="group-row" role="group" :aria-label="i18n.t('group')">
    <span>{{ i18n.t('group') }}</span>
    <button
      class="chip"
      :class="{ active: !modelValue }"
      :aria-pressed="!modelValue"
      @click="emit('update:modelValue', null)"
    >
      {{ i18n.t('all') }}
    </button>
    <button
      v-for="group in groups"
      :key="group"
      class="chip"
      :class="{ active: modelValue === group }"
      :aria-pressed="modelValue === group"
      :aria-label="`${i18n.t('group')} ${group}`"
      @click="emit('update:modelValue', group)"
    >
      {{ group }}
    </button>
  </div>
</template>
