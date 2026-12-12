<script setup lang="ts">
import { computed } from 'vue'
import { programmeColor } from '@/services/programmeColor'
import { programmeLabel } from '@/services/programmeLabel'
import { useLanguageStore } from '@/stores/language'
const props = defineProps<{ name: string }>()
const i18n = useLanguageStore()
const color = computed(() => programmeColor(props.name))
</script>
<template>
  <span class="programme-badge" :style="{ '--programme-color': color }"
    ><i aria-hidden="true" />{{ programmeLabel(name, i18n.language) }}</span
  >
</template>
