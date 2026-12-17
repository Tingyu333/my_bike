<script setup>
import { computed } from 'vue';

const props = defineProps({ value: { type: Number, default: 0 } });

// 像機械式里程表一樣補零到五位數，補上的零顏色較淡
const digits = computed(() => {
  const text = String(Math.floor(props.value));
  return text.padStart(5, '0').split('').map((d, i, all) => ({ d, pad: i < all.length - text.length }));
});
</script>

<template>
  <div class="odo" role="img" :aria-label="`目前里程 ${value} 公里`">
    <span v-for="(x, i) in digits" :key="i" class="drum num" :class="{ pad: x.pad }">{{ x.d }}</span>
    <span class="unit">km</span>
  </div>
</template>

<style scoped>
.odo { display: flex; align-items: flex-end; gap: 4px; }
.drum {
  flex: 0 1 54px; height: 74px; display: grid; place-items: center;
  border-radius: 6px; color: #fff; font-size: 54px; line-height: 1;
  background: linear-gradient(#0b0d0e, #343c40 28%, #343c40 72%, #0b0d0e);
}
.pad { color: #7d888d; }
.unit { color: #a9b3b7; font-size: 16px; padding: 0 0 4px 6px; }
</style>
