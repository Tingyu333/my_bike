import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackend } from './gas-mock.mjs';
import { DEFAULT_PLAN } from '../src/lib/defaults.js';

// 物件來自 vm 的另一個環境，先轉成 JSON 再比較
const plain = (v) => JSON.parse(JSON.stringify(v));
const ready = (options) => { const b = createBackend(options); b.gas.setup(); return b; };
const fuel = { id: 'f1', date: '2026-12-17', odo: 12340, amount: 150, liters: 4.59, grade: '95', full: true, note: '' };
const put = (table, record) => ({ table, type: 'put', record });

test('沒有密碼或密碼錯誤時，讀取也會被拒絕', () => {
  const b = ready();
  for (const token of [undefined, '', 'wrong']) {
    const res = JSON.parse(b.postRaw(JSON.stringify({ action: 'sync', token })));
    assert.equal(res.code, 'unauthorized');
    assert.equal(res.data, undefined);
  }
});

test('還沒執行 setup 時不接受任何密碼', () => {
  const res = JSON.parse(createBackend().postRaw(JSON.stringify({ action: 'sync' })));
  assert.equal(res.code, 'not_ready');
});

test('寫入後讀回來內容一樣，重送不會重複', () => {
  const b = ready();
  b.post({ action: 'sync', ops: [put('fuel', fuel)] });
  const res = b.post({ action: 'sync', ops: [put('fuel', fuel)] });
  assert.deepEqual(res.data.fuel, [fuel]);
});

test('保養項目存成一格文字，讀回來是清單', () => {
  const b = ready();
  const rec = { id: 's1', date: '2026-12-01', odo: 12000, items: ['機油', '齒輪油'], cost: 450, shop: '1-2', note: '=1+1' };
  const res = b.post({ action: 'sync', ops: [put('service', rec)] });
  assert.equal(b.sheet('保養').rows[1][3], '機油、齒輪油');
  assert.deepEqual(res.data.service, [rec]);
});

test('修改與刪除；刪除不存在的紀錄不會出錯', () => {
  const b = ready();
  b.post({ action: 'sync', ops: [put('fuel', fuel), put('fuel', { ...fuel, id: 'f2' })] });
  b.post({ action: 'sync', ops: [put('fuel', { ...fuel, amount: 99 }), { table: 'fuel', type: 'delete', record: { id: 'f2' } }] });
  const res = b.post({ action: 'sync', ops: [{ table: 'fuel', type: 'delete', record: { id: 'f2' } }] });
  assert.deepEqual(res.data.fuel.map((f) => [f.id, f.amount]), [['f1', 99]]);
});

test('直接在試算表加的列會補上 id，且之後不變', () => {
  const b = ready();
  b.sheet('加油').rows.push(['', new Date('2026-12-10T00:00:00+08:00'), 100, 150, 4, 95, true, '']);
  const first = b.post({ action: 'sync' }).data.fuel[0];
  assert.ok(first.id);
  assert.equal(first.date, '2026-12-10');
  assert.equal(b.post({ action: 'sync' }).data.fuel[0].id, first.id);
});

test('前後端的預設保養週期一致', () => {
  assert.deepEqual(ready().post({ action: 'sync' }).data.plan, DEFAULT_PLAN);
});

test('中油牌價：解析正確，看不懂就報錯而不是給假價格', () => {
  const row = (g, p) => `<Table><產品名稱>${g}無鉛汽油</產品名稱><參考牌價_金額>${p}</參考牌價_金額><牌價生效日期>1151214</牌價生效日期></Table>`;
  const ok = ready({ fetchText: () => row(98, '34.7000') + row(95, '32.7000') + row(92, '31.2000') });
  assert.deepEqual(plain(ok.post({ action: 'prices' }).data), { 92: 31.2, 95: 32.7, 98: 34.7, date: '2026-12-14' });
  const bad = ready({ fetchText: () => '<html>維護中</html>' });
  assert.equal(bad.post({ action: 'prices' }).ok, false);
});

test('預設保養項目的名稱不含分隔符號，存取後不會被拆開', () => {
  const items = DEFAULT_PLAN.map((p) => p.item);
  const rec = { id: 's1', date: '2026-12-01', odo: 12000, items, cost: 0, shop: '', note: '' };
  assert.deepEqual(ready().post({ action: 'sync', ops: [put('service', rec)] }).data.service[0].items, items);
});

test('沒有里程的定檢紀錄存取後不變', () => {
  const rec = { id: 'inspection', date: '2027-01-31', odo: null, items: ['排氣定檢到期日'], cost: 0, shop: '', note: '' };
  assert.deepEqual(ready().post({ action: 'sync', ops: [put('service', rec)] }).data.service, [rec]);
});
