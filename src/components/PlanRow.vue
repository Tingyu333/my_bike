<script setup>
import { remaining } from '../lib/format.js';

defineProps({ row: { type: Object, required: true } });
const label = { over: '該做了', soon: '快到了' };
</script>

<template>
  <button class="row" :class="row.state">
    <span class="top">
      <span class="name">{{ row.item }}</span>
      <span v-if="label[row.state]" class="tag">{{ label[row.state] }}</span>
      <span class="left">{{ remaining(row) }}</span>
    </span>
    <!-- 一段路：從上次保養開到下次保養，圓點是現在的位置 -->
    <span v-if="row.state !== 'none'" class="road">
      <span class="driven" :style="{ width: `${row.progress * 100}%` }"></span>
      <span class="here" :style="{ left: `${row.progress * 100}%` }"></span>
    </span>
  </button>
</template>

<style scoped>
.row { display: block; width: 100%; padding: 14px 16px; text-align: left; }
.top { display: flex; align-items: center; gap: 8px; }
.name { font-weight: 600; }
.left { margin-left: auto; font-size: 15px; color: var(--ink-2); text-align: right; }
.tag { font-size: 13px; font-weight: 600; line-height: 1; padding: 5px 8px; border-radius: 6px; white-space: nowrap; }
.soon .tag { background: var(--soon); color: #14181a; }
.over .tag { background: var(--over); color: #fff; }
.over .left { color: var(--over-ink); font-weight: 600; }
.none { padding-block: 11px; }
.none .name { font-weight: 400; }

.road {
  position: relative; display: block; height: 12px; margin: 10px 6px 2px; border-radius: 6px;
  background:
    repeating-linear-gradient(90deg, #fff 0 8px, transparent 8px 18px) 4px 50% / calc(100% - 8px) 2px no-repeat,
    var(--asphalt);
  box-shadow: 0 0 0 0 transparent;
}
.driven { position: absolute; inset: 0 auto 0 0; min-width: 12px; border-radius: 6px; background: var(--accent); }
.soon .driven { background: var(--soon); }
.over .driven { background: var(--over); }
.here {
  position: absolute; top: 50%; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%;
  background: #fff; border: 4px solid #14181a;
}
</style>
