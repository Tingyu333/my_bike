<script setup>
import { computed, ref } from 'vue';
import { store } from '../lib/store.js';
import { costPerKm, fuelEconomy, monthlySpend } from '../lib/calc.js';
import { money, num, shortDate } from '../lib/format.js';

const props = defineProps({ today: { type: String, required: true } });

const W = 328;
const economy = computed(() => fuelEconomy(store.fuel));
const perKm = computed(() => costPerKm(store.fuel, store.service));

function niceStep(span) {
  const raw = span / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
}

/* 油耗趨勢：最近 12 次加滿 */
const LINE = { top: 14, bottom: 128, left: 30, right: W - 12 };
const line = computed(() => {
  const points = economy.value.segments.slice(-12);
  if (points.length < 2) return null;
  const values = points.map((p) => p.kmpl);
  const step = Math.max(1, niceStep(Math.max(...values) - Math.min(...values) || 1));
  const min = Math.floor(Math.min(...values) / step) * step;
  const max = Math.max(min + step, Math.ceil(Math.max(...values) / step) * step);
  const y = (v) => LINE.bottom - ((v - min) / (max - min)) * (LINE.bottom - LINE.top);
  const gap = (LINE.right - LINE.left - 12) / (points.length - 1);
  const ticks = [];
  for (let v = min; v <= max + 1e-9; v += step) ticks.push({ v, y: y(v) });
  return { gap, ticks, points: points.map((p, i) => ({ ...p, x: LINE.left + 12 + i * gap, y: y(p.kmpl) })) };
});
const pickedFill = ref(null);
const fillIndex = computed(() => {
  const n = line.value?.points.length ?? 0;
  return pickedFill.value !== null && pickedFill.value < n ? pickedFill.value : n - 1;
});
const fill = computed(() => line.value?.points[fillIndex.value]);

/* 每月花費 */
const BAR = { top: 10, bottom: 128, left: 40 };
const months = computed(() => monthlySpend(store.fuel, store.service, props.today, 6));
const bars = computed(() => {
  const peak = Math.max(...months.value.map((m) => m.fuel + m.service));
  if (!peak) return null;
  const step = niceStep(peak);
  const max = Math.ceil(peak / step) * step;
  const h = (v) => (v / max) * (BAR.bottom - BAR.top);
  const slot = (W - BAR.left) / months.value.length;
  const ticks = [];
  for (let v = 0; v <= max + 1e-9; v += step) ticks.push({ v, y: BAR.bottom - h(v) });
  return {
    slot, ticks,
    cols: months.value.map((m, i) => {
      const x = BAR.left + i * slot + slot / 2 - 11;
      const lower = h(m.fuel);
      const gap = m.fuel && m.service ? 2 : 0;
      const upper = Math.max(0, h(m.service) - gap);
      return {
        ...m, x, slotX: BAR.left + i * slot,
        fuelPath: column(x, BAR.bottom, lower, !m.service),
        servicePath: column(x, BAR.bottom - lower - gap, upper, true),
      };
    }),
  };
});
// 22px 寬的柱子，只有最上端是圓角
function column(x, base, height, rounded) {
  if (height <= 0) return '';
  const r = rounded ? Math.min(4, height) : 0;
  const top = base - height;
  return `M${x} ${base}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + 22 - r}Q${x + 22} ${top} ${x + 22} ${top + r}V${base}Z`;
}
const picked = ref(5);
const month = computed(() => months.value[picked.value]);
const monthLabel = (key) => `${Number(key.slice(5))}月`;
</script>

<template>
  <div class="page">
    <h1 class="page-title">統計</h1>

    <div class="tiles">
      <div class="card tile">
        <span class="sub">平均油耗</span>
        <span><span class="num fig">{{ economy.average ? num(economy.average, 1) : '–' }}</span> km/L</span>
      </div>
      <div class="card tile">
        <span class="sub">每公里花費</span>
        <span><span class="num fig">{{ perKm ? `$${num(perKm, 2)}` : '–' }}</span></span>
      </div>
    </div>

    <section class="card">
      <h2>油耗趨勢</h2>
      <template v-if="line">
        <p class="read" aria-live="polite">
          {{ shortDate(fill.date, today) }} 加滿：<b class="num">{{ num(fill.kmpl, 1) }}</b> km/L，跑了 {{ num(fill.km) }} km
        </p>
        <svg :viewBox="`0 0 ${W} 150`" role="group" aria-label="最近幾次加滿的油耗，單位 km/L">
          <g v-for="t in line.ticks" :key="t.v">
            <line :x1="LINE.left" :x2="W" :y1="t.y" :y2="t.y" class="grid" />
            <text :x="LINE.left - 6" :y="t.y + 4" text-anchor="end">{{ num(t.v) }}</text>
          </g>
          <line :x1="fill.x" :x2="fill.x" :y1="LINE.top" :y2="LINE.bottom" class="cross" />
          <polyline :points="line.points.map((p) => `${p.x},${p.y}`).join(' ')" class="trend" />
          <circle :cx="fill.x" :cy="fill.y" r="6" class="dot" />
          <text :x="line.points[0].x" y="146" text-anchor="start">{{ shortDate(line.points[0].date, today) }}</text>
          <text :x="line.points.at(-1).x + 8" y="146" text-anchor="end">{{ shortDate(line.points.at(-1).date, today) }}</text>
          <rect v-for="(p, i) in line.points" :key="p.id" :x="p.x - line.gap / 2" y="0" :width="line.gap" height="150"
            class="hit" role="button" tabindex="0" :aria-label="`${p.date}，${num(p.kmpl, 1)} km/L`"
            @click="pickedFill = i" @pointerenter="pickedFill = i" @focus="pickedFill = i" />
        </svg>
      </template>
      <p v-else class="sub wait">加滿三次後，就能看到油耗的變化。</p>
    </section>

    <section class="card">
      <h2>每月花費</h2>
      <template v-if="bars">
        <p class="read" aria-live="polite">{{ monthLabel(month.key) }}：<b class="num">{{ money(month.fuel + month.service) }}</b></p>
        <p class="legend">
          <span><i class="k-fuel"></i>加油 {{ money(month.fuel) }}</span>
          <span><i class="k-service"></i>保養 {{ money(month.service) }}</span>
        </p>
        <svg :viewBox="`0 0 ${W} 150`" role="group" aria-label="最近六個月的花費">
          <rect :x="bars.cols[picked].slotX + 2" y="0" :width="bars.slot - 4" height="150" rx="8" class="sel" />
          <g v-for="t in bars.ticks" :key="t.v">
            <line :x1="BAR.left" :x2="W" :y1="t.y" :y2="t.y" class="grid" />
            <text :x="BAR.left - 6" :y="t.y + 4" text-anchor="end">{{ num(t.v) }}</text>
          </g>
          <g v-for="(c, i) in bars.cols" :key="c.key">
            <path :d="c.fuelPath" class="b-fuel" />
            <path :d="c.servicePath" class="b-service" />
            <text :x="c.x + 11" y="145" text-anchor="middle" :class="{ on: i === picked }">{{ monthLabel(c.key) }}</text>
            <rect :x="c.slotX" y="0" :width="bars.slot" height="150" class="hit" role="button" tabindex="0"
              :aria-label="`${monthLabel(c.key)}，加油 ${money(c.fuel)}，保養 ${money(c.service)}`"
              @click="picked = i" @pointerenter="picked = i" @focus="picked = i" />
          </g>
        </svg>
      </template>
      <p v-else class="sub wait">最近六個月還沒有花費。</p>
    </section>
  </div>
</template>

<style scoped>
.tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.tile { padding: 14px 16px; color: var(--ink-2); }
.tile > span { display: block; }
.fig { font-size: 34px; line-height: 1.2; color: var(--ink); }
section { margin-top: 12px; padding: 16px; }
.read { margin-top: 2px; color: var(--ink-2); font-size: 15px; }
.read b { color: var(--ink); font-size: 18px; }
.wait { padding: 10px 0 4px; }
svg { display: block; width: 100%; margin-top: 12px; }
text { font: 500 12px var(--num); fill: var(--ink-2); font-variant-numeric: tabular-nums; }
text.on { fill: var(--ink); font-weight: 600; }
.grid { stroke: var(--line); stroke-width: 1; }
.cross { stroke: var(--ink-2); stroke-width: 1; }
.trend { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.dot { fill: var(--accent); stroke: var(--card); stroke-width: 2; }
.b-fuel { fill: var(--accent); }
.b-service { fill: var(--service); }
.sel { fill: var(--field); }
.hit { fill: transparent; cursor: pointer; }
.hit:focus { outline: none; }
.hit:focus-visible { stroke: var(--accent); stroke-width: 2; }
.legend { display: flex; gap: 18px; margin-top: 4px; font-size: 14px; color: var(--ink-2); }
.legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; }
.k-fuel { background: var(--accent); }
.k-service { background: var(--service); }
</style>
