import type { Reminder } from '@/types';

// 出發前待辦與旅途中的重要提醒；done 狀態由 store 保存
export const SEED_REMINDERS: Reminder[] = [
  {
    id: 'r-flight-checkin', category: 'document', priority: 'high', due: '2026-12-07', done: false,
    title: '12/7 晚上 23:00 出門前往桃園機場 T1',
    detail: '去程 02:30 起飛的紅眼班機，日期是 12/8 凌晨。報到資訊以訂位通知為準。備送機現金 NT$1,000、回程接機現金 NT$1,200。',
  },
  {
    id: 'r-vjw', category: 'document', priority: 'high', done: false,
    title: '兩人都完成 Visit Japan Web 登錄',
    detail: '入境審查與海關申報的 QR Code，截圖存在手機裡。媽媽的也要幫忙做。',
  },
  {
    id: 'r-nintendo', category: 'booking', priority: 'high', due: '2026-12-09', done: false,
    title: '下載任天堂博物館 12/9 入場憑證',
    detail: '已確定 10:30 入場。出門前確認電子票與入場證件。',
  },
  {
    id: 'r-arashiyama-klook', category: 'booking', priority: 'high', due: '2026-12-11', done: false,
    title: '確認 Klook 嵐山一日遊憑證',
    detail: '京都站八條口 09:00 報到，找 Easy Go 人員，09:30 出發。帶兩件大行李，預計 19:30 於蟹道樂道頓堀東店下車。',
  },
  {
    id: 'r-baggage', category: 'booking', priority: 'normal', done: false,
    title: '確認捷星托運行李額度（回程伴手禮）',
    detail: '廉航托運要另購，回程比去程重，可以先加購回程額度。',
  },
  {
    id: 'r-insurance', category: 'health', priority: 'high', done: false,
    title: '兩人投保旅平險＋海外突發疾病',
    detail: '媽媽同行，建議含海外醫療與班機延誤。',
  },
  {
    id: 'r-medicine', category: 'health', priority: 'normal', done: false,
    title: '準備常備藥與媽媽的慢性病用藥',
    detail: '用藥放隨身行李，多帶 2–3 天份。',
  },
  {
    id: 'r-esim', category: 'document', priority: 'normal', done: false,
    title: '兩人網卡／eSIM 或漫遊',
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
    detail: '改為購物時先付消費稅、出境時經海關確認後退稅。備妥護照、購物紀錄及免稅商品，先完成出境海關確認，再托運行李。',
  },
  {
    id: 'r-layers', category: 'packing', priority: 'normal', done: false,
    title: '洋蔥式穿搭：發熱衣、羽絨外套、手套、毛帽',
    detail: '12 月關西白天約 10–12°C、早晚 2–5°C；保津川河面更冷。',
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
    id: 'r-kix-return', category: 'onsite', priority: 'high', due: '2026-12-13', done: false,
    title: '12/13 約 19:15 抵達關西機場 T1',
    detail: 'GK57 23:10 起飛。先完成免稅品海關確認，再辦理托運、安檢與出境。備接機現金 NT$1,200。',
  },
];
