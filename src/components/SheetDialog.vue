<script setup>
import { onMounted, ref } from 'vue';

defineProps({ label: { type: String, required: true } });
const emit = defineEmits(['close']);
const el = ref(null);
onMounted(() => el.value.showModal());
</script>

<template>
  <dialog ref="el" :aria-label="label" @cancel.prevent="emit('close')">
    <slot />
  </dialog>
</template>

<style scoped>
dialog {
  width: 100%; height: 100%; max-width: 560px; max-height: none; margin: 0 auto; padding: 0;
  border: 0; background: var(--card); color: var(--ink); overflow-y: auto; overscroll-behavior: contain;
}
dialog::backdrop { background: rgb(0 0 0 / .5); }
</style>
