// 一般白牌速克達常見的保養間隔，可在設定頁修改。
// 要跟後端 gas/Code.gs 的 seed 一致。
export const DEFAULT_PLAN = [
  { id: 'oil', item: '機油', km: 1000, months: 3 },
  { id: 'gear', item: '齒輪油', km: 2000, months: 6 },
  { id: 'airfilter', item: '空氣濾芯', km: 5000, months: null },
  { id: 'plug', item: '火星塞', km: 10000, months: null },
  { id: 'belt', item: '傳動皮帶', km: 20000, months: null },
  { id: 'brakefluid', item: '煞車油', km: null, months: 24 },
  { id: 'battery', item: '電瓶', km: null, months: 24 },
];

// 沒有固定週期、但常做的項目，只用來當表單的快速選項
export const EXTRA_ITEMS = ['來令片', '前輪胎', '後輪胎'];

export const DEFAULT_BIKE = { id: 'bike', name: '我的機車', grade: '95' };

export const GRADES = ['92', '95', '98'];
