<script setup>
import { nextTick, onMounted, ref, watch } from 'vue';
import Icon from './components/Icon.vue';
import HomeView from './views/HomeView.vue';
import RecordsView from './views/RecordsView.vue';
import StatsView from './views/StatsView.vue';
import EntryForm from './views/EntryForm.vue';
import OdoForm from './views/OdoForm.vue';
import InspectionForm from './views/InspectionForm.vue';
import SettingsForm from './views/SettingsForm.vue';
import { startSync } from './lib/store.js';
import { localDate } from './lib/calc.js';
import { ODO_ITEM } from './lib/defaults.js';

const tabs = [['home', '首頁'], ['list', '紀錄'], ['stats', '統計']];
const tab = ref('home');
const entry = ref(null); // { kind, record?, preset? }
const odo = ref(null); // { record? }
const inspection = ref(false);
const settings = ref(false);
const toast = ref(null);
const today = ref(localDate());
let timer;

watch(tab, () => nextTick(() => window.scrollTo(0, 0)));

function add(kind = 'fuel', preset = null) {
  today.value = localDate();
  entry.value = { kind, preset };
}

function edit(kind, record) {
  today.value = localDate();
  if (kind === 'service' && record.items.length === 1 && record.items[0] === ODO_ITEM) odo.value = { record };
  else entry.value = { kind, record };
}

function changeOdo() {
  today.value = localDate();
  odo.value = {};
}

function done(message) {
  entry.value = null;
  odo.value = null;
  inspection.value = false;
  toast.value = message;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.value = null; }, message.undo ? 6000 : 3000);
}

function undo() {
  toast.value.undo();
  toast.value = null;
}

onMounted(() => {
  startSync();
  document.addEventListener('visibilitychange', () => { today.value = localDate(); });
});
</script>

<template>
  <main>
    <HomeView v-if="tab === 'home'" :today="today" @add="add" @odo="changeOdo" @inspection="inspection = true" @settings="settings = true" />
    <RecordsView v-else-if="tab === 'list'" @edit="edit" />
    <StatsView v-else :today="today" />
  </main>

  <Transition name="toast">
    <div v-if="toast" class="toast" role="status">
      {{ toast.text }}
      <button v-if="toast.undo" @click="undo">復原</button>
    </div>
  </Transition>

  <nav>
    <div>
      <button v-for="[key, label] in tabs" :key="key" class="tab" :aria-current="tab === key ? 'page' : undefined"
        @click="tab = key"><Icon :name="key" />{{ label }}</button>
      <button class="btn add" @click="add()"><Icon name="plus" />記一筆</button>
    </div>
  </nav>

  <EntryForm v-if="entry" v-bind="entry" :today="today" @close="entry = null" @done="done" />
  <OdoForm v-if="odo" v-bind="odo" :today="today" @close="odo = null" @done="done" />
  <InspectionForm v-if="inspection" :today="today" @close="inspection = false" @done="done" />
  <SettingsForm v-if="settings" @close="settings = false" />
</template>

<style scoped>
nav { position: fixed; inset: auto 0 0; background: var(--card); border-top: 1px solid var(--line); padding-bottom: var(--bottom); }
nav > div { display: flex; align-items: center; max-width: 560px; height: var(--bar); margin: 0 auto; padding: 0 16px 0 8px; }
.tab { flex: 1; height: 100%; display: grid; place-content: center; justify-items: center; gap: 2px; font-size: 13px; color: var(--ink-2); }
.tab[aria-current] { color: var(--accent); font-weight: 600; }
.add { flex: none; margin-left: 8px; padding: 0 20px 0 14px; }
.toast {
  position: fixed; left: 16px; right: 16px; bottom: calc(var(--bottom) + var(--bar) + 12px); max-width: 528px; margin: 0 auto;
  display: flex; align-items: center; justify-content: space-between; min-height: 52px; padding: 0 16px; border-radius: 12px;
  background: #14181a; color: #fff; box-shadow: 0 6px 20px rgb(0 0 0 / .25), 0 0 0 1px rgb(255 255 255 / .12);
}
.toast button { min-height: 44px; padding: 0 4px 0 16px; color: #8db8ff; font-weight: 600; }
</style>
