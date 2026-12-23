import { INSPECTION_ITEM } from './defaults.js';

const DAY = 24 * 60 * 60 * 1000;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** 輸入框的文字轉數字；允許千分位逗號，空白、負數或不是數字都回傳 null */
export function toNum(v) {
  const s = String(v ?? '').replace(/,/g, '').trim();
  return s === '' || !Number.isFinite(Number(s)) || Number(s) < 0 ? null : Number(s);
}

/** 手機當地的日期。不能用 toISOString()，台灣早上 8 點前會變成前一天 */
export function localDate(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const toUTC = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

export const daysBetween = (from, to) => Math.round((toUTC(to) - toUTC(from)) / DAY);

/** 加幾個月；遇到 1/31 加一個月這種情況，取當月最後一天 */
export function addMonths(date, months) {
  const [y, m, d] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

/** 新到舊 */
export const byNewest = (a, b) => b.date.localeCompare(a.date) || (b.odo ?? 0) - (a.odo ?? 0);

/** 目前里程：所有紀錄中最大的里程，以及是哪一天記的 */
export function currentOdo(fuel, service) {
  let best = null;
  for (const r of [...fuel, ...service]) {
    if (isNum(r.odo) && (!best || r.odo > best.odo)) best = { odo: r.odo, date: r.date };
  }
  return best;
}

/**
 * 加滿到加滿的油耗。中間沒加滿的那幾次，公升數會累計到下一次加滿才結算。
 * 回傳 { segments: [{ id, date, km, liters, kmpl }], average }，依里程由小到大。
 */
export function fuelEconomy(fuel) {
  const logs = fuel
    .filter((f) => isNum(f.odo) && isNum(f.liters) && f.liters > 0)
    .sort((a, b) => a.odo - b.odo || a.date.localeCompare(b.date));

  const segments = [];
  let start = null;
  let liters = 0;
  for (const f of logs) {
    if (start !== null) liters += f.liters;
    if (!f.full) continue;
    if (start !== null && f.odo > start) {
      const km = f.odo - start;
      segments.push({ id: f.id, date: f.date, km, liters, kmpl: km / liters });
    }
    start = f.odo;
    liters = 0;
  }

  const km = segments.reduce((s, x) => s + x.km, 0);
  const used = segments.reduce((s, x) => s + x.liters, 0);
  return { segments, average: used ? km / used : null };
}

/**
 * 每個保養項目離下次還有多遠。里程和時間以先到的為準。
 * state: over（該做了）/ soon（快到了）/ ok / none（還沒有紀錄）
 */
export function serviceStatus(plan, service, odo, today) {
  return plan
    .filter((p) => p.item && (p.km || p.months))
    .map((p) => {
      const last = service.filter((s) => s.items.includes(p.item)).sort(byNewest)[0];
      if (!last) return { ...p, last: null, state: 'none', progress: 0, kmLeft: null, daysLeft: null, dueOdo: null, dueDate: null };

      let kmLeft = null;
      let daysLeft = null;
      let dueOdo = null;
      let dueDate = null;
      let progress = 0;
      let soon = false;
      if (p.km && isNum(last.odo) && isNum(odo)) {
        dueOdo = last.odo + p.km;
        kmLeft = dueOdo - odo;
        progress = Math.max(progress, 1 - kmLeft / p.km);
        soon ||= kmLeft <= Math.min(500, p.km * 0.2);
      }
      if (p.months) {
        dueDate = addMonths(last.date, p.months);
        daysLeft = daysBetween(today, dueDate);
        progress = Math.max(progress, 1 - daysLeft / daysBetween(last.date, dueDate));
        soon ||= daysLeft <= 14;
      }
      const over = (kmLeft !== null && kmLeft <= 0) || (daysLeft !== null && daysLeft <= 0);
      return {
        ...p, last, kmLeft, daysLeft, dueOdo, dueDate,
        progress: Math.min(1, Math.max(0, progress)),
        state: over ? 'over' : soon ? 'soon' : 'ok',
      };
    })
    .sort(byUrgency);
}

const ORDER = { over: 0, soon: 1, ok: 2, none: 3 };
export const byUrgency = (a, b) => ORDER[a.state] - ORDER[b.state] || b.progress - a.progress;

/** 排氣定檢：每年固定一天到期。沒設定時回傳 null */
export function inspectionStatus(service, today) {
  const dueDate = service.find((s) => s.items.includes(INSPECTION_ITEM))?.date;
  if (!dueDate) return null;
  const daysLeft = daysBetween(today, dueDate);
  return {
    id: 'inspection', item: '排氣定檢', last: null, kmLeft: null, dueOdo: null, daysLeft, dueDate,
    progress: Math.min(1, Math.max(0, 1 - daysLeft / 365)),
    state: daysLeft <= 0 ? 'over' : daysLeft <= 30 ? 'soon' : 'ok',
  };
}

/** 最近 n 個月的花費，舊到新 */
export function monthlySpend(fuel, service, today, n = 6) {
  const months = [];
  for (let i = n - 1; i >= 0; i--) {
    const key = addMonths(`${today.slice(0, 7)}-01`, -i).slice(0, 7);
    const sum = (list, field) =>
      list.filter((r) => r.date.startsWith(key)).reduce((s, r) => s + (r[field] || 0), 0);
    months.push({ key, fuel: sum(fuel, 'amount'), service: sum(service, 'cost') });
  }
  return months;
}

/** 每公里花費：所有花費除以紀錄涵蓋的里程 */
export function costPerKm(fuel, service) {
  const all = [...fuel, ...service].filter((r) => isNum(r.odo));
  if (all.length < 2) return null;
  const odos = all.map((r) => r.odo);
  const km = Math.max(...odos) - Math.min(...odos);
  if (km <= 0) return null;
  // 起點那一筆的花費屬於更早的里程，不算進來
  const first = all.reduce((a, b) => (b.odo < a.odo ? b : a));
  const total = all.filter((r) => r !== first).reduce((s, r) => s + (r.amount || r.cost || 0), 0);
  return total / km;
}
