<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import SheetDialog from '../components/SheetDialog.vue';
import { newId, remove, save, store } from '../lib/store.js';
import { fuelEconomy } from '../lib/calc.js';
import { EXTRA_ITEMS, GRADES } from '../lib/defaults.js';
import { num, shortDate } from '../lib/format.js';

const props = defineProps({
  kind: { type: String, required: true },
  record: { type: Object, default: null }, // 有值就是編輯
  preset: { type: Object, default: null },
  today: { type: String, required: true },
});
const emit = defineEmits(['close', 'done']);

const kind = ref(props.kind);
const editing = !!props.record;
const id = props.record?.id ?? newId();
const tried = ref(false);
const odoInput = ref(null);

const form = reactive({
  date: props.today, odo: '', note: '',
  amount: '', liters: '', grade: store.bike.grade || '95', full: true,
  items: [], cost: '', shop: '',
  ...props.preset,
  ...JSON.parse(JSON.stringify(props.record ?? {})),
});

// 輸入框清空時是空字串；允許手打的千分位逗號
const toNum = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  return s === '' || !Number.isFinite(Number(s)) || Number(s) < 0 ? null : Number(s);
};

const others = computed(() =>
  [...store.fuel, ...store.service].filter((r) => r.id !== id && r.odo !== null));
const lastOdo = computed(() => {
  const list = others.value.filter((r) => r.date <= form.date).map((r) => r.odo);
  return list.length ? Math.max(...list) : null;
});

/* 公升：沒有自己輸入過的話，用金額和牌價估算 */
const litersTouched = ref(editing);
const price = computed(() => store.prices?.[form.grade] ?? null);
watch(() => [form.amount, form.grade, price.value], () => {
  if (litersTouched.value) return;
  const amount = toNum(form.amount);
  form.liters = amount && price.value ? (amount / price.value).toFixed(2) : '';
});
function onLiters() {
  litersTouched.value = form.liters !== '';
}
const litersHint = computed(() => {
  if (litersTouched.value) return '';
  if (!price.value) return store.conn ? '目前抓不到中油牌價，請輸入加油機上的公升數' : '輸入加油機上的公升數';
  return `${form.grade} 牌價 ${num(price.value, 1)} 元（${shortDate(store.prices.date, props.today)} 起）。用金額估算，可改成加油機上的數字`;
});

const fuelRecord = () => ({
  id, date: form.date, odo: toNum(form.odo), amount: toNum(form.amount), liters: toNum(form.liters),
  grade: form.grade, full: form.full, note: form.note.trim(),
});
const serviceRecord = () => ({
  id, date: form.date, odo: toNum(form.odo), items: [...form.items], cost: toNum(form.cost) ?? 0,
  shop: form.shop.trim(), note: form.note.trim(),
});

const segment = computed(() => {
  if (kind.value !== 'fuel') return null;
  const list = store.fuel.filter((f) => f.id !== id).concat(fuelRecord());
  return fuelEconomy(list).segments.find((s) => s.id === id) ?? null;
});

/* 里程提示：邊打邊看得出有沒有打錯，但不擋存檔 */
const odoHint = computed(() => {
  const odo = toNum(form.odo);
  if (lastOdo.value === null) return { text: '儀表板上的總里程' };
  if (odo === null) return { text: `上次 ${num(lastOdo.value)} km` };
  const diff = odo - lastOdo.value;
  if (diff < 0) return { text: `比上次的 ${num(lastOdo.value)} km 還少，請確認`, bad: true };
  if (diff > 1000) return { text: `比上次多了 ${num(diff)} km，請確認`, bad: true };
  return { text: `比上次多 ${num(diff)} km` };
});

/* 保養項目 */
const itemChoices = computed(() => {
  const used = store.service.flatMap((s) => s.items);
  return [...new Set([...store.plan.map((p) => p.item).filter(Boolean), ...EXTRA_ITEMS, ...used, ...form.items])];
});
const custom = ref('');
function toggle(item) {
  form.items = form.items.includes(item) ? form.items.filter((i) => i !== item) : [...form.items, item];
}
function addCustom() {
  // 試算表裡用頓號分隔項目，所以打「燈泡、喇叭」就當成兩項
  for (const name of custom.value.split(/[、,，]/).map((s) => s.trim())) {
    if (name && !form.items.includes(name)) form.items = [...form.items, name];
  }
  custom.value = '';
}
const shops = computed(() => [...new Set(store.service.map((s) => s.shop).filter(Boolean))]);

const errors = computed(() => {
  const e = {};
  if (!form.date) e.date = '請選日期';
  if (toNum(form.odo) === null) e.odo = '請輸入里程';
  if (kind.value === 'fuel') {
    if (!toNum(form.amount)) e.amount = '請輸入金額';
    if (!toNum(form.liters)) e.liters = '請輸入公升數';
  } else if (!form.items.length) e.items = '請選至少一個項目';
  return e;
});
const err = (key) => (tried.value ? errors.value[key] : '');

async function submit() {
  if (kind.value === 'service') addCustom();
  tried.value = true;
  if (Object.keys(errors.value).length) {
    await nextTick();
    document.querySelector('dialog .bad')?.scrollIntoView({ block: 'center' });
    return;
  }
  const result = segment.value;
  save(kind.value, kind.value === 'fuel' ? fuelRecord() : serviceRecord());
  emit('done', { text: result ? `已記下，油耗 ${num(result.kmpl, 1)} km/L` : editing ? '已更新' : '已記下' });
}

function destroy() {
  const { kind: table, record } = props;
  remove(table, record);
  emit('done', { text: '已刪除', undo: () => save(table, record) });
}

onMounted(() => {
  if (!editing) odoInput.value.focus();
});
</script>

<template>
  <SheetDialog :label="editing ? '編輯紀錄' : '記一筆'" @close="$emit('close')">
    <form novalidate @submit.prevent="submit">
      <header>
        <button type="button" class="act" @click="$emit('close')">取消</button>
        <div v-if="!editing" class="seg" role="radiogroup" aria-label="紀錄類型">
          <button v-for="[k, t] in [['fuel', '加油'], ['service', '保養']]" :key="k" type="button" role="radio"
            :aria-checked="kind === k" @click="kind = k; tried = false">{{ t }}</button>
        </div>
        <h2 v-else>{{ kind === 'fuel' ? '編輯加油' : '編輯保養' }}</h2>
        <button type="submit" class="act strong">儲存</button>
      </header>

      <div class="body">
        <label class="field">
          <span>里程</span>
          <span class="with-unit">
            <input ref="odoInput" v-model="form.odo" class="input num odo" :class="{ bad: err('odo') }"
              inputmode="decimal" autocomplete="off" enterkeyhint="next" />
            <i>km</i>
          </span>
          <p class="hint" :class="{ bad: err('odo') || odoHint.bad }">{{ err('odo') || odoHint.text }}</p>
        </label>

        <template v-if="kind === 'fuel'">
          <div class="two">
            <label class="field">
              <span>金額</span>
              <span class="with-unit"><input v-model="form.amount" class="input num" :class="{ bad: err('amount') }"
                inputmode="decimal" autocomplete="off" /><i>元</i></span>
              <p v-if="err('amount')" class="hint bad">{{ err('amount') }}</p>
            </label>
            <label class="field">
              <span>公升</span>
              <span class="with-unit"><input v-model="form.liters" class="input num" :class="{ bad: err('liters'), est: !litersTouched }"
                inputmode="decimal" autocomplete="off" @input="onLiters" /><i>L</i></span>
              <p v-if="err('liters')" class="hint bad">{{ err('liters') }}</p>
            </label>
          </div>
          <p v-if="litersHint" class="hint under">{{ litersHint }}</p>
          <p v-if="segment" class="result">
            這次油耗 <b class="num">{{ num(segment.kmpl, 1) }}</b> km/L
          </p>

          <div class="field">
            <span>油種</span>
            <div class="chips" role="radiogroup" aria-label="油種">
              <button v-for="g in GRADES" :key="g" type="button" class="chip num" role="radio"
                :aria-checked="form.grade === g" @click="form.grade = g">{{ g }}</button>
            </div>
          </div>
          <label class="check">
            <input v-model="form.full" type="checkbox" :true-value="false" :false-value="true" />
            <span>這次沒加滿<small>油耗會等下次加滿再一起算</small></span>
          </label>
        </template>

        <template v-else>
          <div class="field">
            <span>做了什麼（可複選）</span>
            <div class="chips">
              <button v-for="item in itemChoices" :key="item" type="button" class="chip"
                :aria-pressed="form.items.includes(item)" @click="toggle(item)">{{ item }}</button>
            </div>
            <div class="custom">
              <input v-model="custom" class="input" :class="{ bad: err('items') }" placeholder="其他項目" aria-label="其他項目"
                autocomplete="off" @keydown.enter.prevent="addCustom" />
              <button type="button" class="btn plain" :disabled="!custom.trim()" @click="addCustom">加入</button>
            </div>
            <p v-if="err('items')" class="hint bad">{{ err('items') }}</p>
          </div>
          <div class="two">
            <label class="field">
              <span>金額</span>
              <span class="with-unit"><input v-model="form.cost" class="input num" inputmode="decimal" autocomplete="off" /><i>元</i></span>
            </label>
            <label class="field">
              <span>店家</span>
              <input v-model="form.shop" class="input" list="shops" autocomplete="off" />
              <datalist id="shops"><option v-for="s in shops" :key="s" :value="s" /></datalist>
            </label>
          </div>
        </template>

        <label class="field">
          <span>日期</span>
          <input v-model="form.date" type="date" class="input" :class="{ bad: err('date') }" :max="today" />
          <p v-if="err('date')" class="hint bad">{{ err('date') }}</p>
        </label>
        <label class="field">
          <span>備註</span>
          <input v-model="form.note" class="input" autocomplete="off" />
        </label>

        <button v-if="editing" type="button" class="btn danger" @click="destroy">刪除這筆紀錄</button>
      </div>
    </form>
  </SheetDialog>
</template>

<style scoped>
header {
  position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between;
  padding: calc(var(--top) + 8px) 8px 8px; background: var(--card); border-bottom: 1px solid var(--line);
}
.act { min-width: 64px; min-height: 44px; padding: 0 8px; color: var(--accent); }
.strong { font-weight: 700; }
.seg { display: flex; padding: 3px; border-radius: 12px; background: var(--field); }
.seg button { min-width: 76px; min-height: 40px; border-radius: 9px; color: var(--ink-2); }
.seg [aria-checked='true'] { background: var(--accent); color: var(--on-accent); font-weight: 600; }

.body { display: grid; gap: 20px; padding: 20px 16px calc(var(--bottom) + 32px); }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }
.two > * { min-width: 0; }
.two .input { height: 54px; }
.with-unit { position: relative; display: block; }
.with-unit i { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); font-style: normal; color: var(--ink-2); }
.with-unit .input { padding-right: 42px; font-size: 22px; }
.with-unit .odo { font-size: 34px; min-height: 64px; padding-right: 52px; }
.est { color: var(--ink-2); }
.under { margin-top: -14px; }
.result { padding: 12px 14px; border-radius: 12px; background: var(--panel); color: #cfd6d8; }
.result b { color: #fff; font-size: 24px; margin: 0 2px; }
input[type='date'] { display: block; text-align: left; }

.check { display: flex; gap: 12px; align-items: flex-start; min-height: 44px; }
.check input { flex: none; width: 24px; height: 24px; margin: 1px 0 0; accent-color: var(--accent); }
.check small { display: block; font-size: 14px; color: var(--ink-2); }
.custom { display: flex; gap: 8px; margin-top: 10px; }
.custom .btn { flex: none; }
</style>
