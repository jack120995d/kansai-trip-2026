# 關西冬旅 2026

京阪神 12/8–12/14 家族旅行 Web App（手機優先）：每日行程、地圖導航、目的地探索、記帳與預算、天氣與倒數。

- 需求規格：[docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)
- 架構與開發規範：[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## 本機執行

這台電腦的 Node.js 是免安裝版，不在 PATH 上，先在 Git Bash 設定：

```bash
export PATH="$LOCALAPPDATA/Programs/nodejs:$PATH"
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

`npm run build` 產出 `dist/`（相對路徑），可以直接放到 GitHub Pages 或任何靜態主機。

## 資料保存與兩支手機同步

- 資料存在瀏覽器的 localStorage，只在這支手機上。
- 兩人都記帳時：設定 → 資料同步 → 「匯出資料」傳給對方 → 對方「匯入資料」。以每筆的更新時間合併，重複匯入不會重複，刪除也會同步。

## 外部服務（全部可失敗退路）

| 用途 | 服務 | 失敗時 |
|---|---|---|
| 地圖圖磚 | OpenStreetMap（CARTO 目前需 API key，已保留切換設定） | 顯示清單＋Google 地圖導航連結 |
| 天氣 | Open-Meteo（預報＋往年同期） | 內建 12 月氣候概略值 |
| 匯率 | open.er-api.com、currency-api | 上次快取或手動匯率 |
| 景點照片 | 日文維基百科 | 主題插畫 |
