export const num = (v, digits = 0) =>
  v === null || v === undefined ? '–' : v.toLocaleString('zh-TW', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const money = (v) => `$${num(Math.round(v || 0))}`;

/** 2026-12-17 → 12/17；不是今年的會帶年份 */
export function shortDate(date, today) {
  const [y, m, d] = date.split('-');
  const md = `${Number(m)}/${Number(d)}`;
  return today && y !== today.slice(0, 4) ? `${y}/${md}` : md;
}

/** 「還有 320 km 或 45 天」、「超過 80 km」 */
export function remaining(row) {
  if (row.state === 'none') return '還沒有紀錄';
  const { kmLeft, daysLeft } = row;
  const over = [];
  const left = [];
  if (kmLeft !== null) (kmLeft <= 0 ? over : left).push(`${num(Math.abs(kmLeft))} km`);
  if (daysLeft !== null) (daysLeft <= 0 ? over : left).push(`${num(Math.abs(daysLeft))} 天`);
  if (over.length) return over.every((t) => /^0 /.test(t)) ? '今天該做了' : `超過 ${over.filter((t) => !/^0 /.test(t)).join('、')}`;
  return `還有 ${left.join(' 或 ')}`;
}
