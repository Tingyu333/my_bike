<script setup>
import { computed, ref } from 'vue';
import SheetDialog from '../components/SheetDialog.vue';
import { remove, save, store } from '../lib/store.js';
import { addMonths } from '../lib/calc.js';
import { INSPECTION_ITEM } from '../lib/defaults.js';
import { shortDate } from '../lib/format.js';

const props = defineProps({ today: { type: String, required: true } });
const emit = defineEmits(['close', 'done']);

const record = store.service.find((s) => s.items.includes(INSPECTION_ITEM));
const date = ref(record?.date ?? '');
const tried = ref(false);
const next = computed(() => record && addMonths(record.date, 12));

function put(due, text) {
  // 固定用同一個 id，永遠只有一筆
  save('service', { id: 'inspection', odo: null, cost: 0, shop: '', note: '', ...record, date: due, items: [INSPECTION_ITEM] });
  emit('done', { text });
}

function submit() {
  tried.value = true;
  if (date.value) put(date.value, '定檢日已更新');
}

function destroy() {
  remove('service', record);
  emit('done', { text: '已刪除', undo: () => save('service', record) });
}
</script>

<template>
  <SheetDialog label="排氣定檢" compact @close="$emit('close')">
    <form novalidate @submit.prevent="submit">
      <h2>排氣定檢</h2>
      <button v-if="record" type="button" class="btn" @click="put(next, `下次定檢 ${shortDate(next, props.today)}`)">
        已檢驗，順延到 {{ shortDate(next, today) }}
      </button>
      <label class="field">
        <span>到期日</span>
        <input v-model="date" type="date" class="input" :class="{ bad: tried && !date }" />
        <p class="hint" :class="{ bad: tried && !date }">{{ tried && !date ? '請選到期日' : '到期前 30 天，首頁會標示「快到了」' }}</p>
      </label>
      <div class="actions">
        <button type="button" class="btn plain" @click="$emit('close')">取消</button>
        <button type="submit" class="btn" :class="{ plain: record }">儲存</button>
      </div>
      <button v-if="record" type="button" class="btn danger" @click="destroy">不再追蹤</button>
    </form>
  </SheetDialog>
</template>

<style scoped>
form { display: grid; gap: 18px; padding: 20px 16px 16px; }
.actions { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
input { display: block; text-align: left; }
</style>
