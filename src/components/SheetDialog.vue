<script setup>
import { onMounted, ref } from 'vue';

defineProps({ label: { type: String, required: true }, compact: Boolean });
const emit = defineEmits(['close']);
const el = ref(null);
onMounted(() => el.value.showModal());
</script>

<template>
  <dialog ref="el" :aria-label="label" :class="{ compact }" @cancel.prevent="emit('close')">
    <slot />
  </dialog>
</template>

<style scoped>
dialog {
  width: 100%; height: 100%; max-width: 560px; max-height: none; margin: 0 auto; padding: 0;
  border: 0; background: var(--card); color: var(--ink); overflow-y: auto; overscroll-behavior: contain;
}
/* 靠上放，鍵盤彈出來也不會被遮住 */
.compact { width: calc(100% - 24px); height: fit-content; max-width: 420px; margin-top: calc(var(--top) + 72px); border-radius: 18px; }
dialog::backdrop { background: rgb(0 0 0 / .5); }
</style>
