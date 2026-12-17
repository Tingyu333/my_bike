// 用最小的假 Google 服務，在 Node 裡執行真正的 gas/Code.gs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  getLastRow() { return this.rows.length; }
  getLastColumn() { return Math.max(0, ...this.rows.map((r) => r.length)); }
  getMaxRows() { return 1000; }
  setFrozenRows() {}
  deleteRow(n) { this.rows.splice(n - 1, 1); }
  getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); }
  getRange(row, col, h = 1, w = 1) {
    const { rows } = this;
    let format = '';
    const range = {
      getValues: () => Array.from({ length: h }, (_, y) =>
        Array.from({ length: w }, (_, x) => rows[row - 1 + y]?.[col - 1 + x] ?? '')),
      setValues: (values) => {
        values.forEach((line, y) => line.forEach((v, x) => {
          while (rows.length < row + y) rows.push([]);
          const target = rows[row - 1 + y];
          while (target.length < col + x) target.push('');
          // 試算表會把日期字串自動轉成日期，文字格式的儲存格不會
          if (format !== '@' && typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)) v = new Date(`${v}T00:00:00+08:00`);
          if (typeof v === 'string' && v.startsWith("'")) v = v.slice(1);
          target[col - 1 + x] = v;
        }));
        return range;
      },
      setValue: (v) => range.setValues([[v]]),
      setNumberFormat: (f) => { format = f; return range; },
      setFontWeight: () => range,
    };
    return range;
  }
}

export function createBackend({ fetchText = () => { throw new Error('offline'); } } = {}) {
  const sheets = [];
  const props = {};
  const cache = {};
  const context = vm.createContext({
    Date,
    Logger: { log() {} },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: (n) => sheets.find((s) => s.name === n) || null,
        insertSheet: (n) => { const s = new Sheet(n); sheets.push(s); return s; },
        getSpreadsheetTimeZone: () => 'Asia/Taipei',
      }),
      flush() {},
    },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => props[k] ?? null,
      setProperty: (k, v) => { props[k] = v; },
    }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      formatDate: (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' }).format(d),
    },
    UrlFetchApp: { fetch: () => { const t = fetchText(); return { getResponseCode: () => 200, getContentText: () => t }; } },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (text) => ({ text, setMimeType() { return this; } }),
    },
  });
  vm.runInContext(readFileSync(new URL('../gas/Code.gs', import.meta.url), 'utf8'), context);
  return {
    gas: context,
    props,
    sheet: (n) => sheets.find((s) => s.name === n),
    postRaw: (contents) => context.doPost({ postData: { contents } }).text,
    post(body) { return JSON.parse(this.postRaw(JSON.stringify({ token: props.TOKEN, ...body }))); },
  };
}
