# 架構與開發規範

## 技術棧
- React 19 + TypeScript 5.9（strict）+ Vite 7
- 狀態：Zustand 5（`persist` 存 localStorage，版本化 migrate/merge）
- 驗證：Zod 4（匯入資料）
- 地圖：Leaflet 1.9（OpenStreetMap 圖磚，深色模式用 CSS 濾鏡）＋ Google 地圖導航連結
- 圖示：lucide-react（不要用 emoji 當圖示）
- 測試：Vitest（純邏輯單元測試，`src/**/*.test.ts`）
- PWA：vite-plugin-pwa（正式建置才啟用）

## 目錄
```
src/
  types.ts              領域模型（所有 feature 共用，改欄位要同步 store/schema.ts）
  data/                 種子資料：trip、itinerary、reminders、places、climate
  lib/                  純函式與網路：date、money、geo、maps、net、storage、rates、wiki、sync、hooks
  store/
    useTripStore.ts     持久化狀態＋所有 actions（行程、支出、待辦、收藏、設定、匯出入）
    selectors.ts        衍生資料 hooks：useEffectiveRate、useExpenses、useActiveItems…
    useUI.ts            非持久化介面狀態：分頁、selectedDayId、跨分頁 focus、Sheet 開關、toast
    schema.ts           匯入檔 zod schema
  ui/                   設計系統元件（從 '@/ui' 匯入）
  app/                  App 外框、全域 effects、PWA 註冊
  features/<name>/      各功能頁，自己的 *.module.css
```

## 規範
1. **只用 design tokens**（`src/styles/tokens.css`）：顏色一律 `var(--*)`，不寫死色碼；深色模式靠 token 自動切換。
2. **每個 feature 用自己的 CSS Module**（`Foo.module.css`），不要改 `ui/` 與 `styles/`；需要新共用元件時先在 feature 內做。
3. **元件優先用 `@/ui`**：Button、IconButton、ConfirmButton、Card、CardButton、Chip、Badge、Segmented、Field+TextInput/SelectInput/TextArea、Sheet、EmptyState、ProgressBar、SectionHeader、PlaceImage、TravelerDots、KIND_META/MODE_META 等。
4. **數字**（時刻、金額、距離）加 `className="num"`（等寬＋tabular-nums）；標題可用 `display` class（霞鶩文楷）。
5. **手機優先**：設計寬度 360–430px，觸控目標 ≥ 44px；≥720px 再加寬版排版。頁面本身不可水平捲動。
6. **不能用 `window.confirm/alert/prompt`**（沙盒部署會被擋）：危險操作用 `ConfirmButton`。
7. **錯誤處理**：網路一律走 `lib/net.ts` 的 `fetchJson`/`cachedFetch`（逾時＋快取退路）；外部服務失敗時畫面要有退路，不可空白。
8. **跨分頁跳轉**：`useUI.getState().go('map', { dayId, itemId })`；目標頁讀 `focus` 後呼叫 `clearFocus()`。
9. **文案**：繁體中文、口語、具體；按鈕寫動作（「加入行程」），錯誤要說怎麼修。日文地名保留在 `nameJa`。
10. **所有 `console`／`$display` 類 log 用英文**。

## 驗證
- `npm run typecheck` 0 error
- `npm test` 全部通過
- `npm run build` 成功
