// 依使用者提供的保養表；表上是範圍的取較早的里程，可在設定頁修改。
// 項目名稱不能有頓號或逗號，試算表用它們分隔多個項目。
// 要跟後端 gas/Code.gs 的 seed 一致。
export const DEFAULT_PLAN = [
  { id: 'oil', item: '機油', km: 1000, months: null },
  { id: 'gear', item: '齒輪油', km: 2000, months: null },
  { id: 'injector', item: '噴油嘴清洗劑', km: 2000, months: null },
  { id: 'airclean', item: '清潔空氣濾芯', km: 3000, months: null },
  { id: 'airfilter', item: '空氣濾芯', km: 5000, months: 6 },
  { id: 'drivetrain', item: '檢查傳動系統', km: 5000, months: null },
  { id: 'plug', item: '火星塞', km: 10000, months: null },
  { id: 'belt', item: '傳動皮帶', km: 15000, months: null },
  { id: 'clutch', item: '離合器', km: 20000, months: null },
  { id: 'pulley', item: '普利盤', km: 20000, months: null },
  { id: 'throttlecable', item: '油門線', km: 40000, months: null },
  { id: 'brakecable', item: '煞車線', km: 40000, months: null },
  { id: 'camchain', item: '內鏈條', km: 40000, months: null },
  { id: 'brakefluid', item: '煞車油', km: null, months: 24 },
];

// 看狀況更換、沒有固定週期的項目，只用來當表單的快速選項
export const EXTRA_ITEMS = ['來令片', '前輪胎', '後輪胎', '電瓶'];

// 只更改里程時，存成一筆這個項目的紀錄，試算表裡也看得懂
export const ODO_ITEM = '更新里程';

// 排氣定檢的到期日也存在「保養」分頁，日期欄就是到期日，不是做過的保養
export const INSPECTION_ITEM = '排氣定檢到期日';

export const DEFAULT_BIKE = { id: 'bike', name: '我的機車', grade: '95' };

export const GRADES = ['92', '95', '98'];
