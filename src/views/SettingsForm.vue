<script setup>
import { computed, reactive, ref } from 'vue';
import Icon from '../components/Icon.vue';
import SheetDialog from '../components/SheetDialog.vue';
import { connect, newId, remove, save, store } from '../lib/store.js';
import { GRADES } from '../lib/defaults.js';

defineEmits(['close']);

const conn = reactive({ url: store.conn?.url ?? '', token: store.conn?.token ?? '' });
const busy = ref(false);
const result = ref(null);
const changed = computed(() => conn.url.trim() !== store.conn?.url || conn.token.trim() !== store.conn?.token);

async function submit() {
  busy.value = true;
  result.value = null;
  try {
    await connect(conn.url.trim(), conn.token.trim());
    result.value = { text: '連線成功，資料已同步' };
  } catch (e) {
    result.value = { text: e.message, bad: true };
  } finally {
    busy.value = false;
  }
}

const saveBike = (patch) => save('bike', { ...store.bike, ...patch });

function savePlan(row, key, value) {
  // 頓號和逗號是項目之間的分隔符號，名稱裡不能有
  const text = value.trim().replace(/\s*[、,，]\s*/g, '／');
  if (key === 'item') {
    if (!text || text === row.item) return;
    save('plan', { ...row, item: text });
    return;
  }
  const n = Math.round(Number(text));
  save('plan', { ...row, [key]: n > 0 ? n : null });
}
function addPlan() {
  save('plan', { id: newId(), item: '新項目', km: 1000, months: null });
}
</script>

<template>
  <SheetDialog label="設定" @close="$emit('close')">
    <header>
      <h1>設定</h1>
      <button class="x" aria-label="關閉設定" @click="$emit('close')"><Icon name="close" /></button>
    </header>

    <div class="body">
      <section>
        <h2>我的機車</h2>
        <label class="field">
          <span>名稱</span>
          <input class="input" :value="store.bike.name" autocomplete="off"
            @change="saveBike({ name: $event.target.value.trim() || '我的機車' })" />
        </label>
        <div class="field">
          <span>常用油種</span>
          <div class="chips" role="radiogroup" aria-label="常用油種">
            <button v-for="g in GRADES" :key="g" class="chip num" role="radio" :aria-checked="store.bike.grade === g"
              @click="saveBike({ grade: g })">{{ g }}</button>
          </div>
        </div>
      </section>

      <section>
        <h2>Google 試算表</h2>
        <p v-if="!store.conn" class="sub">
          還沒連接。現在記的資料只存在這支手機，連接後會自動上傳。
          <a href="https://github.com/Tingyu333/my_bike/blob/main/gas/README.md" target="_blank" rel="noopener">看設定步驟</a>
        </p>
        <form @submit.prevent="submit">
          <label class="field">
            <span>網頁應用程式網址</span>
            <input v-model="conn.url" class="input" type="url" inputmode="url" autocomplete="off" autocapitalize="off"
              spellcheck="false" placeholder="https://script.google.com/…/exec" required />
          </label>
          <label class="field">
            <span>連線密碼</span>
            <input v-model="conn.token" class="input" type="text" autocomplete="off" autocapitalize="off"
              autocorrect="off" spellcheck="false" required />
          </label>
          <button class="btn" :disabled="busy || (!changed && !store.error)">{{ busy ? '連線中…' : store.conn ? '重新連線' : '連接' }}</button>
          <p v-if="result" class="hint" :class="{ bad: result.bad }" role="status">{{ result.text }}</p>
          <p v-else-if="store.error" class="hint bad" role="status">{{ store.error.message }}</p>
          <p v-else-if="store.conn" class="hint">已連接</p>
        </form>
      </section>

      <section>
        <h2>保養週期</h2>
        <p class="sub">里程和時間以先到的為準，用不到的留空。</p>
        <ul>
          <li v-for="row in store.plan" :key="row.id">
            <input class="input name" :value="row.item" aria-label="項目名稱" autocomplete="off"
              @change="savePlan(row, 'item', $event.target.value); $event.target.value = row.item" />
            <button class="x" :aria-label="`刪除${row.item}`" @click="remove('plan', row)"><Icon name="close" /></button>
            <label><input class="input num" :value="row.km" inputmode="numeric" @change="savePlan(row, 'km', $event.target.value)" /> km</label>
            <label><input class="input num" :value="row.months" inputmode="numeric" @change="savePlan(row, 'months', $event.target.value)" /> 個月</label>
          </li>
        </ul>
        <button class="btn plain" @click="addPlan">新增項目</button>
      </section>
    </div>
  </SheetDialog>
</template>

<style scoped>
header {
  position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between;
  padding: calc(var(--top) + 8px) 8px 8px 16px; background: var(--card); border-bottom: 1px solid var(--line);
}
h1 { font-size: 20px; }
.x { width: 44px; height: 44px; display: grid; place-items: center; color: var(--ink-2); }
.body { padding: 20px 16px calc(var(--bottom) + 32px); display: grid; gap: 36px; }
section, form { display: grid; gap: 16px; }
section > .btn, form > .btn { width: 100%; }
form .hint { margin-top: -4px; }
li { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 14px 0; border-top: 1px solid var(--line); }
li .name { font-weight: 600; grid-column: 1; }
li .x { justify-self: end; align-self: center; }
li label { display: flex; align-items: center; gap: 8px; color: var(--ink-2); white-space: nowrap; }
li .input { min-height: 46px; min-width: 0; color: var(--ink); }
</style>
