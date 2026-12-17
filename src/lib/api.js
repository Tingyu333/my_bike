export class ApiError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export async function call(conn, body) {
  let res;
  try {
    res = await fetch(conn.url, {
      method: 'POST',
      // text/plain 才不會觸發 CORS 預檢，Apps Script 不支援預檢
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, token: conn.token }),
      signal: AbortSignal.timeout(40000),
    });
  } catch {
    throw new ApiError('network', '連不上 Google，請確認網路');
  }
  let json;
  try {
    json = await res.json();
  } catch {
    // 權限沒設成「所有人」時，Google 會回登入頁而不是 JSON
    throw new ApiError('bad_response', '網址有回應，但不是機車紀錄的後端。請確認部署時「誰可以存取」選了「所有人」');
  }
  if (!json.ok) throw new ApiError(json.code, json.error);
  return json.data;
}

/** 回傳錯誤訊息；沒問題就回傳空字串 */
export function checkUrl(url) {
  if (/^http:\/\/localhost(:\d+)?\//.test(url)) return '';
  if (!url.startsWith('https://script.google.com/')) return '網址要以 https://script.google.com/ 開頭';
  if (url.endsWith('/dev')) return '這是測試網址（/dev），請用部署畫面上 /exec 結尾的網址';
  if (!url.endsWith('/exec')) return '網址要以 /exec 結尾';
  return '';
}
