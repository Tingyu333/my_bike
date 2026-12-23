import test from 'node:test';
import assert from 'node:assert/strict';
import * as calc from '../src/lib/calc.js';

const fill = (id, odo, liters, full = true, date = '2026-01-01') => ({ id, odo, liters, full, date, amount: 100 });

test('油耗用兩次加滿之間的里程除以公升', () => {
  const { segments, average } = calc.fuelEconomy([fill('b', 1200, 5), fill('a', 1000, 4), fill('c', 1360, 4)]);
  assert.deepEqual(segments.map((s) => [s.id, s.kmpl]), [['b', 40], ['c', 40]]);
  assert.equal(average, 40);
});

test('沒加滿的那次不結算，公升數併到下一次加滿', () => {
  const { segments } = calc.fuelEconomy([fill('a', 1000, 4), fill('b', 1100, 2, false), fill('c', 1200, 3)]);
  assert.equal(segments.length, 1);
  assert.equal(segments[0].kmpl, 40);
});

test('第一次加滿之前的部分加油不算', () => {
  const { segments } = calc.fuelEconomy([fill('a', 900, 2, false), fill('b', 1000, 4), fill('c', 1200, 5)]);
  assert.deepEqual(segments.map((s) => s.kmpl), [40]);
});

test('只有一筆時沒有油耗', () => {
  assert.equal(calc.fuelEconomy([fill('a', 1000, 4)]).average, null);
});

test('加月份會處理月底與跨年', () => {
  assert.equal(calc.addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(calc.addMonths('2026-11-15', 3), '2027-02-15');
  assert.equal(calc.addMonths('2026-01-01', -1), '2025-12-01');
});

test('日期用當地時間，早上不會變成前一天', () => {
  assert.equal(calc.localDate(new Date(2026, 11, 17, 6, 30)), '2026-12-17');
});

const oil = { id: 'oil', item: '機油', km: 1000, months: 3 };
const did = (date, odo, items = ['機油']) => ({ id: date, date, odo, items, cost: 300 });

test('保養狀態：里程和時間以先到的為準', () => {
  const state = (odo, today) => calc.serviceStatus([oil], [did('2026-01-01', 5000)], odo, today)[0];
  assert.equal(state(5200, '2026-01-20').state, 'ok');
  assert.equal(state(5200, '2026-01-20').kmLeft, 800);
  assert.equal(state(5850, '2026-01-20').state, 'soon');
  assert.equal(state(6000, '2026-01-20').state, 'over');
  assert.equal(state(5200, '2026-03-25').state, 'soon');
  assert.equal(state(5200, '2026-04-01').state, 'over');
});

test('一次保養多個項目，各自重新起算；沒做過的排最後', () => {
  const plan = [{ id: 'plug', item: '火星塞', km: 10000, months: null }, oil, { id: 'gear', item: '齒輪油', km: 2000, months: null }];
  const rows = calc.serviceStatus(plan, [did('2026-01-01', 5000, ['機油', '齒輪油'])], 6100, '2026-01-20');
  assert.deepEqual(rows.map((r) => [r.item, r.state]), [['機油', 'over'], ['齒輪油', 'ok'], ['火星塞', 'none']]);
});

test('每月花費涵蓋跨年', () => {
  const months = calc.monthlySpend([fill('a', 1, 1, true, '2025-12-30')], [did('2026-01-02', 2)], '2026-01-31', 2);
  assert.deepEqual(months, [{ key: '2025-12', fuel: 100, service: 0 }, { key: '2026-01', fuel: 0, service: 300 }]);
});

test('保養狀態帶有到期里程和日期', () => {
  const row = calc.serviceStatus([oil], [did('2026-12-01', 65000)], 65300, '2026-12-17')[0];
  assert.deepEqual([row.dueOdo, row.dueDate, row.kmLeft], [66000, '2027-03-01', 700]);
});

test('輸入的里程可以有逗號，負數和文字不算', () => {
  assert.deepEqual(['65,300', ' 12.5 ', '', '-1', 'abc'].map(calc.toNum), [65300, 12.5, null, null, null]);
});

test('排氣定檢依到期日倒數，不影響里程和花費', () => {
  const rec = { id: 'inspection', date: '2027-01-31', odo: null, items: ['排氣定檢到期日'], cost: 0 };
  const at = (today) => calc.inspectionStatus([rec], today);
  assert.deepEqual([at('2026-12-17').daysLeft, at('2026-12-17').state], [45, 'ok']);
  assert.equal(at('2027-01-01').state, 'soon');
  assert.equal(at('2027-02-01').state, 'over');
  assert.equal(calc.inspectionStatus([], '2026-12-17'), null);
  assert.equal(calc.currentOdo([], [rec]), null);
});
