<script setup>
import { computed } from 'vue';
import { num, remaining, shortDate } from '../lib/format.js';

const props = defineProps({
  row: { type: Object, required: true },
  today: { type: String, required: true },
});
const label = { over: '該做了', soon: '快到了' };
const from = computed(() => {
  const { last, dueOdo } = props.row;
  if (!last) return '每年一次';
  return `上次 ${dueOdo !== null ? `${num(last.odo)} km` : shortDate(last.date, props.today)}`;
});
const to = computed(() => [
  props.row.dueOdo !== null && `${num(props.row.dueOdo)} km`,
  props.row.dueDate && shortDate(props.row.dueDate, props.today),
].filter(Boolean).join(' 或 '));
</script>

<template>
  <button class="row" :class="row.state">
    <span class="line">
      <span class="name">{{ row.item }}</span>
      <span v-if="label[row.state]" class="tag">{{ label[row.state] }}</span>
      <span class="left">{{ remaining(row) }}</span>
    </span>
    <!-- 一段路：左端是上次保養，右端是下次到期，圓點是現在的位置 -->
    <span class="road">
      <span class="driven" :style="{ width: `${row.progress * 100}%` }"></span>
      <span class="here" :style="{ left: `${row.progress * 100}%` }"></span>
    </span>
    <span class="line ends"><span>{{ from }}</span><span>{{ to }}</span></span>
  </button>
</template>

<style scoped>
.row { display: block; width: 100%; padding: 14px 16px 12px; text-align: left; }
.line { display: flex; align-items: center; gap: 8px; }
.name { font-weight: 600; }
.left { margin-left: auto; font-weight: 600; text-align: right; }
.ends { justify-content: space-between; margin-top: 6px; font-size: 14px; color: var(--ink-2); }
.tag { font-size: 13px; font-weight: 600; line-height: 1; padding: 5px 8px; border-radius: 6px; white-space: nowrap; }
.soon .tag { background: var(--soon); color: #14181a; }
.over .tag { background: var(--over); color: #fff; }
.over .left { color: var(--over-ink); }

.road {
  position: relative; display: block; height: 12px; margin: 10px 6px 2px; border-radius: 6px;
  background:
    repeating-linear-gradient(90deg, #fff 0 8px, transparent 8px 18px) 4px 50% / calc(100% - 8px) 2px no-repeat,
    var(--asphalt);
}
.driven { position: absolute; inset: 0 auto 0 0; min-width: 12px; border-radius: 6px; background: var(--accent); }
.soon .driven { background: var(--soon); }
.over .driven { background: var(--over); }
.here {
  position: absolute; top: 50%; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%;
  background: #fff; border: 4px solid #14181a;
}
</style>
