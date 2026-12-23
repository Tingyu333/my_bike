<script setup>
import { computed, ref } from 'vue';
import Icon from '../components/Icon.vue';
import { store } from '../lib/store.js';
import { INSPECTION_ITEM, ODO_ITEM } from '../lib/defaults.js';
import { byNewest, fuelEconomy } from '../lib/calc.js';
import { money, num } from '../lib/format.js';

defineEmits(['edit']);

const filter = ref('all');
const filters = [['all', '全部'], ['fuel', '加油'], ['service', '保養']];

const kmpl = computed(() => new Map(fuelEconomy(store.fuel).segments.map((s) => [s.id, s.kmpl])));

const months = computed(() => {
  const rows = [
    ...store.fuel.map((r) => ({ ...r, kind: 'fuel', spent: r.amount || 0, raw: r })),
    ...store.service.filter((r) => !r.items.includes(INSPECTION_ITEM)).map((r) => ({
      ...r, kind: 'service', spent: r.cost || 0, raw: r,
      odoOnly: r.items.length === 1 && r.items[0] === ODO_ITEM,
    })),
  ].filter((r) => filter.value === 'all' || (r.kind === filter.value && !r.odoOnly)).sort(byNewest);

  const groups = new Map();
  for (const r of rows) {
    const key = r.date.slice(0, 7);
    if (!groups.has(key)) groups.set(key, { key, rows: [], total: 0 });
    const g = groups.get(key);
    g.rows.push(r);
    g.total += r.spent;
  }
  return [...groups.values()];
});

const monthName = (key) => `${key.slice(0, 4)} 年 ${Number(key.slice(5))} 月`;

function detail(r) {
  if (r.kind === 'service') return [r.shop, r.note].filter(Boolean).join('，');
  return [!r.full && '沒加滿', r.note].filter(Boolean).join('，');
}
</script>

<template>
  <div class="page">
    <h1 class="page-title">紀錄</h1>
    <div class="chips" role="radiogroup" aria-label="篩選紀錄">
      <button v-for="[key, label] in filters" :key="key" class="chip" role="radio"
        :aria-checked="filter === key" @click="filter = key">{{ label }}</button>
    </div>

    <p v-if="!months.length" class="empty sub">還沒有紀錄。按下方的「記一筆」開始。</p>

    <section v-for="g in months" :key="g.key">
      <header><h2>{{ monthName(g.key) }}</h2><span class="num">{{ money(g.total) }}</span></header>
      <ul class="card">
        <li v-for="r in g.rows" :key="r.id">
          <button class="rec" @click="$emit('edit', r.kind, r.raw)">
            <span class="day num">{{ Number(r.date.slice(8)) }}</span>
            <Icon :name="r.odoOnly ? 'odo' : r.kind" :class="r.odoOnly ? 'odo' : r.kind" />
            <span class="main">
              <span class="title">{{ r.kind === 'fuel' ? '加油' : r.items.join('、') }}</span>
              <span class="sub">{{ num(r.odo) }} km{{ r.kind === 'fuel' ? `，${num(r.liters, 2)} L` : '' }}</span>
              <span v-if="detail(r)" class="sub">{{ detail(r) }}</span>
            </span>
            <span class="side">
              <span v-if="!r.odoOnly" class="num cost">{{ money(r.spent) }}</span>
              <span v-if="kmpl.has(r.id)" class="sub">{{ num(kmpl.get(r.id), 1) }} km/L</span>
            </span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.chip:not([aria-checked='true']) { background: var(--card); }
.empty { padding: 40px 0; text-align: center; }
section { margin-top: 24px; }
header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; padding-right: 16px; }
header .num { color: var(--ink-2); font-size: 17px; }
li + li { border-top: 1px solid var(--line); }
.rec { display: flex; align-items: flex-start; gap: 12px; width: 100%; padding: 13px 16px; text-align: left; }
.day { width: 24px; font-size: 20px; line-height: 24px; text-align: right; }
.rec svg { flex: none; }
svg.fuel { color: var(--accent); }
svg.odo { color: var(--ink-2); }
svg.service { color: var(--service); }
.main { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.main > span, .side > span { display: block; }
.title { font-weight: 600; }
.side { text-align: right; white-space: nowrap; }
.cost { font-size: 19px; line-height: 24px; }
</style>
