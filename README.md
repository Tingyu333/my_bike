# 機車紀錄

記錄一台機車的加油和保養，給手機用的網頁 app。前端放在 GitHub Pages，資料存在自己的 Google 試算表。

- 記加油：輸入里程和金額，公升數依中油當日牌價估算，也可以改成加油機上的數字
- 油耗：用兩次加滿之間的里程計算；沒加滿的那次會併到下一次
- 保養提醒：依里程或時間，先到的為準，週期可以自己調整
- 沒訊號也能記，連上網路後自動上傳

後端設定請看 [gas/README.md](gas/README.md)。

## 開發

```bash
npm install
npm run dev       # 前端
npm run backend   # 本機測試後端，執行真正的 gas/Code.gs，資料只在記憶體裡
npm test
```

推送到 `main` 會自動部署到 GitHub Pages。
