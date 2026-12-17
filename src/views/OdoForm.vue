<script setup>
import { computed, onMounted, ref } from 'vue';
import SheetDialog from '../components/SheetDialog.vue';
import { newId, remove, save, store } from '../lib/store.js';
import { currentOdo, toNum } from '../lib/calc.js';
import { ODO_ITEM } from '../lib/defaults.js';
import { num } from '../lib/format.js';

const props = defineProps({
  record: { type: Object, default: null },
  today: { type: String, required: true },
});
const emit = defineEmits(['close', 'done']);

// 同一天重複更改時，改同一筆就好
const target = props.record
  ?? store.service.find((s) => s.date === props.today && s.items.length === 1 && s.items[0] === ODO_ITEM);

const odo = ref(props.record ? String(props.record.odo) : '');
const tried = ref(false);
const input = ref(null);

const current = computed(() =>
  currentOdo(store.fuel, store.service.filter((s) => s.id !== props.record?.id))?.odo ?? null);

const problem = computed(() => {
  const value = toNum(odo.value);
  if (value === null) return '請輸入里程';
  // 目前里程取所有紀錄的最大值，填比較小的數字不會有作用
  if (!props.record && current.value !== null && value < current.value) {
    return `比目前的 ${num(current.value)} km 少。如果是之前打錯，請到「紀錄」修改那一筆`;
  }
  return '';
});

function submit() {
  tried.value = true;
  if (problem.value) return;
  save('service', {
    cost: 0, shop: '', note: '', ...target,
    id: target?.id ?? newId(), date: target?.date ?? props.today, odo: toNum(odo.value), items: [ODO_ITEM],
  });
  emit('done', { text: '里程已更新' });
}

function destroy() {
  const { record } = props;
  remove('service', record);
  emit('done', { text: '已刪除', undo: () => save('service', record) });
}

onMounted(() => input.value.focus());
</script>

<template>
  <SheetDialog label="更改里程" compact @close="$emit('close')">
    <form novalidate @submit.prevent="submit">
      <label class="field">
        <span>目前總里程</span>
        <span class="box">
          <input ref="input" v-model="odo" class="input num" :class="{ bad: tried && problem }" inputmode="decimal"
            autocomplete="off" :placeholder="current === null ? '' : String(current)" />
          <i>km</i>
        </span>
        <p v-if="tried && problem" class="hint bad">{{ problem }}</p>
      </label>
      <div class="actions">
        <button type="button" class="btn plain" @click="$emit('close')">取消</button>
        <button type="submit" class="btn">儲存</button>
      </div>
      <button v-if="record" type="button" class="btn danger" @click="destroy">刪除這筆紀錄</button>
    </form>
  </SheetDialog>
</template>

<style scoped>
form { display: grid; gap: 18px; padding: 20px 16px 16px; }
.box { position: relative; display: block; }
.box .input { font-size: 34px; min-height: 64px; padding-right: 52px; }
.box i { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); font-style: normal; color: var(--ink-2); }
.actions { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
</style>
