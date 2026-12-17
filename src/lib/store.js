import { reactive } from 'vue';
import { call, checkUrl } from './api.js';
import { DEFAULT_BIKE, DEFAULT_PLAN } from './defaults.js';

/*
 * 所有異動先寫進手機，畫面立刻更新，再放進 outbox 等待上傳。
 * 沒網路時 outbox 會留著，下次開 app 或恢復連線時補送。
 */
const KEY = 'mybike.v1';
const SAVED = ['fuel', 'service', 'plan', 'bike', 'outbox', 'conn', 'prices', 'lastSync'];

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export const store = reactive({
  fuel: [],
  service: [],
  plan: structuredClone(DEFAULT_PLAN),
  bike: { ...DEFAULT_BIKE },
  outbox: [], // [{ uid, table, type: 'put' | 'delete', record }]
  conn: null, // { url, token }
  prices: null, // { 92, 95, 98, date, fetchedAt }
  lastSync: null,
  ...load(),
  syncing: false,
  error: null, // { code, message }
});

function persist() {
  localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(SAVED.map((k) => [k, store[k]]))));
}

export const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function apply({ table, type, record }) {
  if (table === 'bike') {
    store.bike = { ...record };
    return;
  }
  const list = store[table];
  const i = list.findIndex((r) => r.id === record.id);
  if (type === 'delete') {
    if (i !== -1) list.splice(i, 1);
  } else if (i === -1) {
    list.push({ ...record });
  } else {
    list[i] = { ...record };
  }
}

function enqueue(op) {
  // 同一筆只需要留最後一次的異動
  store.outbox = store.outbox.filter((o) => !(o.table === op.table && o.record.id === op.record.id));
  store.outbox.push({ ...op, uid: newId() });
}

function commit(op) {
  op = JSON.parse(JSON.stringify(op));
  apply(op);
  enqueue(op);
  persist();
  sync();
}

export const save = (table, record) => commit({ table, type: 'put', record });
export const remove = (table, record) => commit({ table, type: 'delete', record });

let again = false;

export async function sync() {
  if (!store.conn) return;
  if (store.syncing) {
    again = true;
    return;
  }
  store.syncing = true;
  const conn = store.conn;
  const sent = store.outbox.map((o) => o.uid);
  try {
    const ops = store.outbox.map(({ table, type, record }) => ({ table, type, record }));
    const data = await call(conn, { action: 'sync', ops });
    if (store.conn === conn) receive(data, sent);
    store.error = null;
  } catch (e) {
    store.error = { code: e.code || 'error', message: e.message };
  } finally {
    store.syncing = false;
  }
  if (again) {
    again = false;
    sync();
  }
}

function receive(data, sent) {
  store.outbox = store.outbox.filter((o) => !sent.includes(o.uid));
  store.fuel = data.fuel.filter((r) => r.date);
  store.service = data.service.filter((r) => r.date);
  store.plan = data.plan;
  if (data.bike[0]) store.bike = { ...DEFAULT_BIKE, ...data.bike[0], id: data.bike[0].id };
  // 同步途中又新增的異動還沒到後端，要疊回去
  store.outbox.forEach(apply);
  store.lastSync = Date.now();
  persist();
}

/** 先確認連得上才存起來；失敗會丟出錯誤，原本的連線不受影響 */
export async function connect(url, token) {
  const problem = checkUrl(url);
  if (problem) throw new Error(problem);
  await call({ url, token }, { action: 'sync', ops: [] });

  if (store.conn && store.conn.url !== url) {
    // 換到另一份試算表時，把手機上的資料整份帶過去
    for (const table of ['fuel', 'service', 'plan']) {
      store[table].forEach((record) => enqueue({ table, type: 'put', record: { ...record } }));
    }
    enqueue({ table: 'bike', type: 'put', record: { ...store.bike } });
  }
  store.conn = { url, token };
  persist();
  await sync();
  refreshPrices();
}

/** 中油每週調價，半天抓一次就夠。失敗時沿用上次的牌價，畫面會標示生效日 */
export async function refreshPrices() {
  if (!store.conn) return;
  if (store.prices && Date.now() - store.prices.fetchedAt < 12 * 60 * 60 * 1000) return;
  try {
    store.prices = { ...(await call(store.conn, { action: 'prices' })), fetchedAt: Date.now() };
    persist();
  } catch {
    // 表單會請使用者自己輸入公升數
  }
}

export function startSync() {
  const run = () => {
    sync();
    refreshPrices();
  };
  run();
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') run();
  });
}
