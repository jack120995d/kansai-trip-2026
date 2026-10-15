import type { Reminder } from '@/types';

// 出發前待辦與旅途中的重要提醒；done 狀態由 store 保存
export const SEED_REMINDERS: Reminder[] = [
  {
    id: 'r-flight-checkin', category: 'document', priority: 'high', due: '2026-12-07', done: false,
    title: '12/7 晚上 23:30 前抵達桃園機場',
    detail: '去程 02:30 起飛的紅眼班機，日期是 12/8 凌晨。捷星櫃檯通常起飛前 1 小時關櫃。',
  },
  {
    id: 'r-vjw', category: 'document', priority: 'high', done: false,
    title: '三人都完成 Visit Japan Web 登錄',
    detail: '入境審查與海關申報的 QR Code，截圖存在手機裡。媽媽的也要幫忙做。',
  },
  {
    id: 'r-nintendo', category: 'booking', priority: 'high', due: '2026-12-09', done: false,
    title: '確認任天堂博物館 12/9 門票',
    detail: '門票採官網抽選制，確認已抽中與入場時段（行程排 10:30）。',
  },
  {
    id: 'r-klook', category: 'booking', priority: 'high', due: '2026-12-09', done: false,
    title: '確認 Klook 天橋立＆伊根一日遊憑證',
    detail: '12/9 07:30–08:00 八條口集合。截圖憑證、記下導遊聯絡方式給媽媽。',
  },
  {
    id: 'r-kkday', category: 'booking', priority: 'high', due: '2026-12-10', done: false,
    title: '確認 KKday 嵐山半日遊憑證與集合點',
  },
  {
    id: 'r-kobe-beef', category: 'booking', priority: 'normal', due: '2026-12-13', done: false,
    title: '預約 12/13 神戶牛鐵板燒午間套餐',
    detail: '訂位時備註「一位要全熟（ウェルダン）」。',
  },
  {
    id: 'r-baggage', category: 'booking', priority: 'normal', done: false,
    title: '確認捷星托運行李額度（回程伴手禮）',
    detail: '廉航托運要另購，回程比去程重，可以先加購回程額度。',
  },
  {
    id: 'r-insurance', category: 'health', priority: 'high', done: false,
    title: '三人投保旅平險＋海外突發疾病',
    detail: '媽媽同行，建議含海外醫療與班機延誤。',
  },
  {
    id: 'r-medicine', category: 'health', priority: 'normal', done: false,
    title: '準備常備藥與媽媽的慢性病用藥',
    detail: '用藥放隨身行李，多帶 2–3 天份。',
  },
  {
    id: 'r-esim', category: 'document', priority: 'normal', done: false,
    title: '三人網卡／eSIM 或漫遊',
    detail: '兵分兩路那天媽媽一定要能上網聯絡。',
  },
  {
    id: 'r-yen', category: 'money', priority: 'normal', done: false,
    title: '換日圓現金、準備 ICOCA',
    detail: '寺廟、市場、小店常只收現金。ICOCA 可在關西機場購買或用手機 Suica/ICOCA。',
  },
  {
    id: 'r-tax-free', category: 'money', priority: 'normal', done: false,
    title: '了解 2026/11 起的日本免稅新制',
    detail: '改為購物時先付消費稅、出境時經海關確認後退稅。保留收據、免稅商品出境前不要拆封。出發前查最新規定。',
  },
  {
    id: 'r-socks', category: 'packing', priority: 'normal', due: '2026-12-11', done: false,
    title: '厚毛襪（二條城二之丸御殿木地板）',
  },
  {
    id: 'r-towel', category: 'packing', priority: 'normal', due: '2026-12-13', done: false,
    title: '擦腳小毛巾（布引香草園足浴）',
  },
  {
    id: 'r-layers', category: 'packing', priority: 'normal', done: false,
    title: '洋蔥式穿搭：發熱衣、羽絨外套、手套、毛帽',
    detail: '12 月關西白天約 10–12°C、早晚 2–5°C；天橋立與保津川河面更冷。',
  },
  {
    id: 'r-prepaid', category: 'money', priority: 'normal', done: false,
    title: '把已付的機票、住宿、一日遊金額記進記帳',
    detail: '預算統計才會完整。',
  },
  {
    id: 'r-raw', category: 'onsite', priority: 'high', done: false,
    title: '媽媽不吃生食：點餐前先確認',
    detail: '黑門市場、壽司店、海鮮丼、親子丼、壽喜燒沾生蛋都要注意。日文：「生ものは食べられません」。',
  },
  {
    id: 'r-kix-return', category: 'onsite', priority: 'high', due: '2026-12-14', done: false,
    title: '12/14 20:30 前抵達關西機場報到',
    detail: '確認航廈；退稅商品要在出境前讓海關確認。',
  },
];
