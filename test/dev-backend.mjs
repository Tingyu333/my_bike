// 本機測試用後端：執行真正的 gas/Code.gs，資料只存在記憶體裡。
// 用法：npm run backend，然後在 app 設定頁填入印出來的網址和密碼。
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { createBackend } from './gas-mock.mjs';

const backend = createBackend({
  fetchText: () => execFileSync('curl', ['-sS', '-m', '20', backend.gas.CPC_URL], { encoding: 'utf8' }),
});
backend.gas.setup();
backend.props.TOKEN = 'local-test';

createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(req.method === 'POST' ? backend.postRaw(body) : backend.gas.doGet().text);
  });
}).listen(8787, () => console.log('網址 http://localhost:8787/  密碼 local-test'));
