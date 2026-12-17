<script setup>
defineProps({ name: { type: String, required: true } });
const paths = {
  home: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  stats: 'M5 20v-7M12 20V5M19 20v-10',
  plus: 'M12 5v14M5 12h14',
  gear: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
  fuel: 'M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3.5 20h12M8 8h3M14 11h2a1.5 1.5 0 0 1 1.500 1.500V16a1.500 1.500 0 0 0 3 0V9l-3-3',
  service: 'M14.500 6.500a4 4 0 0 1 5-1l-2.600 2.600 1 2 2 1 2-2a4 4 0 0 1-5.400 4.700L9 21.300a2.100 2.100 0 0 1-3-3l7.600-7.500a4 4 0 0 1 .9-4.300z',
  odo: 'M4.500 18a9 9 0 1 1 15 0M12 14l4-5',
  close: 'M6 6l12 12M18 6 6 18',
};
</script>

<template>
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="paths[name]" /></svg>
</template>
