<script setup>
import { computed } from 'vue';
import Icon from '../components/Icon.vue';
import Odometer from '../components/Odometer.vue';
import PlanRow from '../components/PlanRow.vue';
import { store } from '../lib/store.js';
import { currentOdo, fuelEconomy, monthlySpend, serviceStatus } from '../lib/calc.js';
import { money, num, shortDate } from '../lib/format.js';

const props = defineProps({ today: { type: String, required: true } });
defineEmits(['add', 'settings']);

const odo = computed(() => currentOdo(store.fuel, store.service));
const economy = computed(() => fuelEconomy(store.fuel));
const last = computed(() => economy.value.segments.at(-1));
const month = computed(() => monthlySpend(store.fuel, store.service, props.today, 1)[0]);
const rows = computed(() => serviceStatus(store.plan, store.service, odo.value?.odo ?? null, props.today));
const tracked = computed(() => rows.value.filter((r) => r.state !== 'none'));
const untracked = computed(() => rows.value.filter((r) => r.state === 'none'));

const syncText = computed(() => {
  const n = store.outbox.length;
  if (!store.conn) return '尚未連接試算表，資料只存在這支手機';
  if (store.syncing) return '同步中…';
  if (store.error?.code === 'network') return n ? `離線中，${n} 筆等待上傳` : '離線中';
  if (store.error) return `無法同步：${store.error.message}`;
  return '已同步到試算表';
});
const syncBad = computed(() => !store.conn || (store.error && store.error.code !== 'network'));
</script>

<template>
  <div class="page">
    <header>
      <div>
        <h1>{{ store.bike.name }}</h1>
        <component :is="syncBad ? 'button' : 'p'" class="sync" :class="{ bad: syncBad }"
          @click="syncBad && $emit('settings')">{{ syncText }}</component>
      </div>
      <button class="gear" aria-label="設定" @click="$emit('settings')"><Icon name="gear" /></button>
    </header>

    <section class="panel">
      <Odometer :value="odo?.odo ?? 0" />
      <p class="when">{{ odo ? `${shortDate(odo.date, today)} 記錄` : '記下第一筆加油或保養後，這裡會顯示里程' }}</p>
      <dl>
        <div>
          <dt>上次油耗</dt>
          <dd v-if="last"><span class="num big">{{ num(last.kmpl, 1) }}</span> km/L</dd>
          <dd v-else class="wait">加滿兩次後開始計算</dd>
        </div>
        <div>
          <dt>這個月花費</dt>
          <dd><span class="num big">{{ money(month.fuel + month.service) }}</span></dd>
        </div>
      </dl>
    </section>

    <section v-if="tracked.length" class="block">
      <h2>下次保養</h2>
      <ul class="card">
        <li v-for="row in tracked" :key="row.id">
          <PlanRow :row="row" :aria-label="`記錄${row.item}保養`" @click="$emit('add', 'service', { items: [row.item] })" />
        </li>
      </ul>
    </section>

    <section v-if="untracked.length" class="block">
      <h2>還沒開始追蹤</h2>
      <p class="sub">點一下，補上最近一次做的日期和里程，就會開始提醒。</p>
      <div class="chips">
        <button v-for="row in untracked" :key="row.id" class="chip start"
          @click="$emit('add', 'service', { items: [row.item] })">{{ row.item }}</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 4px 0 14px; }
h1 { font-size: 24px; font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
.sync { font-size: 14px; color: var(--ink-2); text-align: left; }
.sync.bad { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
.gear { flex: none; width: 48px; height: 48px; margin: -6px -10px 0 0; display: grid; place-items: center; color: var(--ink-2); }

.panel { background: var(--panel); color: #fff; border-radius: 18px; padding: 20px 18px 18px; }
.when { color: #a9b3b7; font-size: 14px; margin-top: 10px; }
dl { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; padding-top: 14px; border-top: 1px solid #343c40; }
dt { color: #a9b3b7; font-size: 14px; }
dd { color: #a9b3b7; }
.big { color: #fff; font-size: 30px; line-height: 1.25; }
.wait { font-size: 15px; padding-top: 6px; }

.block { margin-top: 26px; }
.block h2 { margin-bottom: 10px; }
.block .sub { margin: -6px 0 12px; }
li + li { border-top: 1px solid var(--line); }
.chip.start { background: var(--card); }
</style>
