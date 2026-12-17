/**
 * 機車紀錄 - Google Apps Script 後端
 *
 * 部署步驟請看同資料夾的 README.md。
 *
 * 前端只用一個動作「sync」：把手機上還沒上傳的異動一次送來，
 * 寫進試算表後，再把整份資料回傳。每筆資料的 id 由前端產生，
 * 所以同一筆異動重送幾次，結果都一樣，不會出現重複紀錄。
 */

// 欄位：[程式用的名稱, 試算表標題, 型別]
var TABLES = {
  fuel: {
    sheet: '加油',
    columns: [
      ['id', 'id', 'text'],
      ['date', '日期', 'date'],
      ['odo', '里程', 'number'],
      ['amount', '金額', 'number'],
      ['liters', '公升', 'number'],
      ['grade', '油種', 'text'],
      ['full', '加滿', 'bool'],
      ['note', '備註', 'text']
    ]
  },
  service: {
    sheet: '保養',
    columns: [
      ['id', 'id', 'text'],
      ['date', '日期', 'date'],
      ['odo', '里程', 'number'],
      ['items', '項目', 'list'],
      ['cost', '金額', 'number'],
      ['shop', '店家', 'text'],
      ['note', '備註', 'text']
    ]
  },
  plan: {
    sheet: '保養週期',
    columns: [
      ['id', 'id', 'text'],
      ['item', '項目', 'text'],
      ['km', '每幾公里', 'number'],
      ['months', '每幾個月', 'number']
    ],
    // 要跟前端 src/lib/defaults.js 的 DEFAULT_PLAN 一致
    seed: [
      ['oil', '機油', 1000, ''],
      ['gear', '齒輪油', 2000, ''],
      ['injector', '噴油嘴清洗劑', 2000, ''],
      ['airclean', '清潔空氣濾芯', 3000, ''],
      ['airfilter', '空氣濾芯', 5000, 6],
      ['drivetrain', '檢查傳動系統', 5000, ''],
      ['plug', '火星塞', 10000, ''],
      ['belt', '傳動皮帶', 15000, ''],
      ['clutch', '離合器', 20000, ''],
      ['pulley', '普利盤', 20000, ''],
      ['throttlecable', '油門線', 40000, ''],
      ['brakecable', '煞車線', 40000, ''],
      ['camchain', '內鏈條', 40000, ''],
      ['brakefluid', '煞車油', '', 24]
    ]
  },
  bike: {
    sheet: '車輛',
    columns: [
      ['id', 'id', 'text'],
      ['name', '名稱', 'text'],
      ['grade', '常用油種', 'text']
    ]
  }
};

var CPC_URL = 'https://vipmbr.cpc.com.tw/CPCSTN/ListPriceWebService.asmx/getCPCMainProdListPrice_XML';

/* ---------- 試算表選單 ---------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('機車紀錄')
    .addItem('顯示連線密碼', 'showToken')
    .addItem('換一組新密碼', 'resetToken')
    .addToUi();
}

/** 第一次使用時執行：建立分頁，並產生連線密碼 */
function setup() {
  Object.keys(TABLES).forEach(function (name) { getSheet_(name); });
  var token = getToken_() || createToken_();
  Logger.log('連線密碼：' + token);
}

function showToken() {
  var token = getToken_() || createToken_();
  SpreadsheetApp.getUi().alert('連線密碼', token, SpreadsheetApp.getUi().ButtonSet.OK);
}

function resetToken() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.alert('換一組新密碼？', '手機上的 app 要重新輸入新密碼才能同步。', ui.ButtonSet.OK_CANCEL);
  if (answer !== ui.Button.OK) return;
  createToken_();
  showToken();
}

function getToken_() {
  return PropertiesService.getScriptProperties().getProperty('TOKEN');
}

function createToken_() {
  var token = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
  PropertiesService.getScriptProperties().setProperty('TOKEN', token);
  return token;
}

/* ---------- Web App 入口 ---------- */

// 直接用瀏覽器打開網址時，只回報狀態，不透露任何資料
function doGet() {
  return json_({ ok: true, message: '機車紀錄後端運作中' });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var token = getToken_();
    if (!token) return fail_('not_ready', '後端還沒初始化，請先在 Apps Script 執行 setup');
    if (body.token !== token) return fail_('unauthorized', '連線密碼不正確');

    if (body.action === 'sync') return json_({ ok: true, data: sync_(body.ops || []) });
    if (body.action === 'prices') return json_({ ok: true, data: getPrices_() });
    return fail_('bad_request', '不認得的動作：' + body.action);
  } catch (err) {
    return fail_('error', String(err && err.message || err));
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function fail_(code, message) {
  return json_({ ok: false, code: code, error: message });
}

/* ---------- 同步 ---------- */

/** ops: [{ table, type: 'put' | 'delete', record }] */
function sync_(ops) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ops.forEach(function (op) {
      if (!Object.prototype.hasOwnProperty.call(TABLES, op.table)) throw new Error('不認得的資料表：' + op.table);
      if (!op.record || !op.record.id) throw new Error('紀錄缺少 id');
      if (op.type === 'put') putRecord_(op.table, op.record);
      else if (op.type === 'delete') deleteRecord_(op.table, op.record.id);
      else throw new Error('不認得的異動：' + op.type);
    });
    var data = {};
    Object.keys(TABLES).forEach(function (name) { data[name] = readTable_(name); });
    return data;
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function getSheet_(name) {
  var table = TABLES[name];
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(table.sheet);
  if (sheet) return sheet;

  sheet = ss.insertSheet(table.sheet);
  var titles = table.columns.map(function (c) { return c[1]; });
  sheet.getRange(1, 1, 1, titles.length).setValues([titles]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  (table.seed || []).forEach(function (row) {
    var record = {};
    table.columns.forEach(function (c, i) { record[c[0]] = row[i]; });
    writeRow_(sheet, name, sheet.getLastRow() + 1, record);
  });
  return sheet;
}

/** 用標題找欄位，所以在試算表裡調換欄位順序、或自己多加欄位都沒關係 */
function columnMap_(sheet, name) {
  var titles = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  return TABLES[name].columns.map(function (c) {
    var index = titles.indexOf(c[1]);
    if (index === -1) throw new Error('「' + TABLES[name].sheet + '」分頁找不到「' + c[1] + '」欄位');
    return { key: c[0], type: c[2], index: index };
  });
}

function readTable_(name) {
  var sheet = getSheet_(name);
  var columns = columnMap_(sheet, name);
  var zone = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  var idColumn = columns[0].index;
  var records = [];

  sheet.getDataRange().getValues().forEach(function (row, i) {
    if (i === 0) return;
    var hasData = columns.some(function (c) { return c.key !== 'id' && row[c.index] !== ''; });
    if (!hasData) return;
    // 直接在試算表手動新增的列沒有 id，這裡補上
    if (row[idColumn] === '') {
      row[idColumn] = Utilities.getUuid();
      sheet.getRange(i + 1, idColumn + 1).setValue(row[idColumn]);
    }
    var record = {};
    columns.forEach(function (c) { record[c.key] = fromCell_(row[c.index], c.type, zone); });
    records.push(record);
  });
  return records;
}

function findRow_(sheet, name, id) {
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var idColumn = columnMap_(sheet, name)[0].index + 1;
  var ids = sheet.getRange(2, idColumn, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}

function putRecord_(name, record) {
  var sheet = getSheet_(name);
  var row = findRow_(sheet, name, record.id);
  writeRow_(sheet, name, row === -1 ? sheet.getLastRow() + 1 : row, record);
}

function deleteRecord_(name, id) {
  var sheet = getSheet_(name);
  var row = findRow_(sheet, name, id);
  if (row !== -1) sheet.deleteRow(row);
}

function writeRow_(sheet, name, row, record) {
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 50);
  columnMap_(sheet, name).forEach(function (c) {
    var cell = sheet.getRange(row, c.index + 1);
    // 文字欄位固定成純文字，避免「1-2」這類備註被試算表轉成日期
    if (c.type === 'text' || c.type === 'list') cell.setNumberFormat('@');
    if (c.type === 'date') cell.setNumberFormat('yyyy-mm-dd');
    cell.setValue(toCell_(record[c.key], c.type));
  });
}

function toCell_(value, type) {
  if (value === undefined || value === null || value === '') return type === 'bool' ? false : '';
  if (type === 'number') return Number(value);
  if (type === 'bool') return value === true;
  var text = type === 'list' ? [].concat(value).join('、') : String(value);
  // 「=」開頭會被當成公式，前面加單引號變成一般文字
  return text.charAt(0) === '=' ? "'" + text : text;
}

function fromCell_(value, type, zone) {
  if (type === 'date') {
    return value instanceof Date
      ? Utilities.formatDate(value, zone, 'yyyy-MM-dd')
      : String(value).replace(/\//g, '-');
  }
  if (type === 'number') return value === '' || isNaN(Number(value)) ? null : Number(value);
  if (type === 'bool') return value === true || String(value).toUpperCase() === 'TRUE';
  if (type === 'list') {
    return String(value).split(/[、,，]/).map(function (s) { return s.trim(); }).filter(String);
  }
  return String(value);
}

/* ---------- 中油牌價 ---------- */

function getPrices_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('prices');
  if (cached) return JSON.parse(cached);

  var response = UrlFetchApp.fetch(CPC_URL, { muteHttpExceptions: true });
  if (response.getResponseCode() !== 200) throw new Error('中油網站回應 ' + response.getResponseCode());
  var prices = parsePrices_(response.getContentText('UTF-8'));
  cache.put('prices', JSON.stringify(prices), 3 * 60 * 60);
  return prices;
}

/** 回傳 { '92': 31.2, '95': 32.7, '98': 34.7, date: '2026-12-14' }；解析不到就報錯，不給假的價格 */
function parsePrices_(xml) {
  var prices = {};
  xml.split('<Table>').forEach(function (block) {
    var grade = block.match(/<產品名稱>\s*(92|95|98)無鉛汽油\s*<\/產品名稱>/);
    var price = block.match(/<參考牌價_金額>\s*([\d.]+)\s*</);
    var date = block.match(/<牌價生效日期>\s*(\d{3})(\d{2})(\d{2})\s*</);
    if (!grade || !price) return;
    prices[grade[1]] = Number(price[1]);
    if (date) prices.date = (Number(date[1]) + 1911) + '-' + date[2] + '-' + date[3];
  });
  if (!prices['92'] || !prices['95'] || !prices['98']) throw new Error('看不懂中油回傳的牌價');
  return prices;
}
