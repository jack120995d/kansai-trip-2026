import type { DayPlan, GeoPoint } from '@/types';
import { STAYS } from './trip';

const hachijo: GeoPoint = { name: '京都站八條口貸切巴士乘降場', nameJa: '京都駅八条口貸切バス乗降場 京都アバンティ前', lat: 34.9846, lng: 135.7586, approx: true };
const kyoto: GeoPoint = { name: 'JR 京都站', nameJa: 'JR 京都駅', lat: 34.9858, lng: 135.7588 };
const kinkaku: GeoPoint = { name: '金閣寺', nameJa: '金閣寺 鹿苑寺', lat: 35.0394, lng: 135.7292 };
const shimogamo: GeoPoint = { name: '下鴨神社・糺之森', nameJa: '下鴨神社 糺の森', lat: 35.0389, lng: 135.7731 };
const hiyoshi: GeoPoint = { name: '日吉大社', nameJa: '日吉大社 西本宮 大津市坂本', lat: 35.0704, lng: 135.8639 };
const chikurin: GeoPoint = { name: '舊竹林院', nameJa: '旧竹林院 大津市坂本', lat: 35.0700, lng: 135.8670 };
const sakamoto: GeoPoint = { name: 'JR 比叡山坂本站', nameJa: 'JR 比叡山坂本駅', lat: 35.0706, lng: 135.8785 };
const saga: GeoPoint = { name: '小火車嵯峨站', nameJa: 'トロッコ嵯峨駅', lat: 35.0188, lng: 135.6812 };
const kameoka: GeoPoint = { name: '小火車龜岡站', nameJa: 'トロッコ亀岡駅', lat: 35.0123, lng: 135.5866 };
const boat: GeoPoint = { name: '保津川遊船乘船處', nameJa: '保津川下り 乗船場 亀岡', lat: 35.019, lng: 135.586, approx: true };
const bridge: GeoPoint = { name: '渡月橋北岸', nameJa: '渡月橋 北詰 嵐山', lat: 35.0123, lng: 135.6784 };
const bamboo: GeoPoint = { name: '竹林小徑', nameJa: '嵐山 竹林の小径', lat: 35.017, lng: 135.6714 };
const nonomiya: GeoPoint = { name: '野宮神社', nameJa: '野宮神社 京都 嵐山', lat: 35.0171, lng: 135.6741 };
const dotonboriEast: GeoPoint = { name: '蟹道樂 道頓堀東店', nameJa: 'かに道楽 道頓堀東店 大阪市中央区道頓堀1-1-3', lat: 34.6686, lng: 135.5056, approx: true };
const lunchAlert = ['媽媽不吃生魚片、生雞蛋，點餐選全熟。'];

export const FINAL_DAYS_34: DayPlan[] = [
  {
    id: 'd3', date: '2026-12-10', dayNumber: 3, city: 'kyoto', stayId: 'stay-kyoto',
    title: '金閣寺合照・下鴨神社晚楓',
    summary: '上午金閣寺與糺之森，下午回京都站休息，或依楓況加碼大津坂本。',
    walkLevel: 'moderate',
    variants: [
      { id: 'A', label: '原計畫｜悠閒回市區' },
      { id: 'B', label: '加碼｜大津坂本', description: '12/9 晚間看實拍楓況，紅葉或紅地毯仍美且媽媽體力充裕時採用。' },
    ],
    items: [
      { id: 'final-d3-taxi-kinkaku', time: '08:30', title: '飯店搭計程車往金閣寺', kind: 'transport', location: kinkaku, transport: { mode: 'taxi' }, description: '車程約 25–30 分鐘。' },
      { id: 'final-d3-kinkaku', time: '09:00', endTime: '10:15', title: '金閣寺', kind: 'sight', location: kinkaku, description: '開門第一批入場，優先拍倒影與母子合照。' },
      { id: 'final-d3-taxi-shimogamo', time: '10:15', endTime: '10:40', title: '搭計程車直達下鴨神社', kind: 'transport', location: shimogamo, transport: { mode: 'taxi' }, description: '約 15–20 分鐘。', costJPY: 2000, costBasis: 'group', costNote: '約 ¥2,000／車' },
      { id: 'final-d3-shimogamo', time: '10:45', endTime: '12:00', title: '下鴨神社・糺之森', kind: 'sight', location: shimogamo, description: '平地林蔭步道、晚楓與水占卜。' },
      { id: 'final-d3-lunch', time: '12:00', endTime: '13:00', title: '出町柳／下鴨周邊午餐', kind: 'food', alerts: lunchAlert },
      { id: 'final-d3-kyoto', variant: 'A', time: '13:00', title: '回京都站休息、買伴手禮', kind: 'rest', location: kyoto, transport: { mode: 'taxi' }, description: '回飯店整理大行李。雨天可改走建仁寺室內迴廊。' },
      { id: 'final-d3-kenninji', variant: 'A', time: '13:00', title: '雨天備案｜建仁寺', kind: 'sight', flexible: true, location: { name: '建仁寺', nameJa: '建仁寺 京都', lat: 35.0004, lng: 135.7732 }, description: '選走室內迴廊賞晚楓。' },
      { id: 'final-d3-taxi-sakamoto', variant: 'B', time: '13:00', endTime: '13:30', title: '搭計程車經山中越前往大津坂本', kind: 'transport', location: hiyoshi, transport: { mode: 'taxi' }, description: '約 25–30 分鐘。', costJPY: 5500, costBasis: 'group', costNote: '約 ¥4,500–5,500／車，合計採上限' },
      { id: 'final-d3-hiyoshi', variant: 'B', time: '13:30', title: '日吉大社', kind: 'sight', location: hiyoshi, description: '與舊竹林院共用 13:30–15:30；先走前段主參道及西本宮。草案參拜至 16:00，依現場公告。' },
      { id: 'final-d3-chikurin', variant: 'B', endTime: '15:30', title: '舊竹林院', kind: 'sight', location: chikurin, transport: { mode: 'walk', minutes: 3 }, description: '13:30–15:30 內接續參觀。草案 16:30 最後入館，依現場公告。脫鞋上木造二樓拍桌面倒影，帶厚毛襪。' },
      { id: 'final-d3-sakamoto-station', variant: 'B', time: '15:40', title: '搭計程車前往 JR 比叡山坂本站', kind: 'transport', location: sakamoto, transport: { mode: 'taxi', minutes: 5 } },
      { id: 'final-d3-lake-west', variant: 'B', time: '15:45', endTime: '16:15', title: 'JR 湖西線回京都站', kind: 'transport', location: kyoto, transport: { mode: 'train', line: 'JR 湖西線', from: '比叡山坂本', to: '京都', minutes: 15 }, description: '15:45 為預估轉乘時間，含等車緩衝，依當天班次。' },
    ],
  },
  {
    id: 'd4', date: '2026-12-11', dayNumber: 4, city: 'kyoto', stayId: 'stay-osaka',
    title: 'Klook 嵐山一日遊・移宿大阪',
    summary: '帶兩件大行李搭團，小火車、保津川遊船與嵐山自由活動，晚間大阪下車。',
    walkLevel: 'moderate',
    variants: [
      { id: 'A', label: '主方案｜經典天龍寺' },
      { id: 'B', label: '晚楓替換｜寶筐院', description: '12/10 晚上確認寶筐院紅葉或紅地毯狀況極佳時，以寶筐院取代天龍寺。' },
    ],
    notes: '報到點、班次、遊船安排、16:30 回集合點及大阪下車時間依 Klook 憑證與導遊通知。',
    items: [
      { id: 'final-d4-checkout', time: '08:30', title: '京都飯店退房', kind: 'hotel', location: STAYS[0], description: '帶兩件大行李出發。' },
      { id: 'final-d4-report', time: '09:00', title: '京都站八條口報到', kind: 'tour', location: hachijo, booking: { provider: 'Klook', status: 'booked', note: '找 Easy Go 背心或標誌；查憑證的集合圖釘。' }, description: '行李依工作人員指示放大巴下層。原集合連結 https://maps.app.goo.gl/26CfUjRdie4QhndT9' },
      { id: 'final-d4-depart', time: '09:30', title: '遊覽車出發往嵐山', kind: 'tour', location: hachijo, transport: { mode: 'tour' }, tips: ['幫媽媽帶麵包或點心在船上墊胃。'] },
      { id: 'final-d4-train', time: '11:02', endTime: '11:25', title: '嵯峨野小火車', kind: 'tour', location: saga, transport: { mode: 'train', from: 'トロッコ嵯峨駅', to: 'トロッコ亀岡駅', minutes: 23 }, costNote: '團內安排，費用依憑證' },
      { id: 'final-d4-shuttle', time: '11:25', endTime: '12:00', title: '龜岡轉乘接駁巴士', kind: 'transport', location: boat, transport: { mode: 'bus', from: kameoka.nameJa, to: boat.nameJa, minutes: 35 }, costNote: '團內安排，費用依憑證' },
      { id: 'final-d4-boat', time: '12:00', endTime: '14:00', title: '保津川遊船', kind: 'tour', location: boat, transport: { mode: 'boat' }, description: '冬季防風罩與暖爐依當天船況安排。', costNote: '團內安排，費用依憑證' },
      { id: 'final-d4-a-bridge', variant: 'A', time: '14:00', endTime: '14:15', title: '渡月橋北岸拍全景', kind: 'sight', location: bridge },
      { id: 'final-d4-a-lunch', variant: 'A', time: '14:15', endTime: '14:50', title: '嵐山主街快速吃熱食午餐', kind: 'food', alerts: lunchAlert },
      { id: 'final-d4-a-tenryuji', variant: 'A', time: '14:50', endTime: '15:35', title: '天龍寺曹源池庭園', kind: 'sight', location: { name: '天龍寺庭園', nameJa: '天龍寺 曹源池庭園', lat: 35.0158, lng: 135.6736 }, description: '買庭園票，逛曹源池，由北門出。', costJPY: 500, costBasis: 'person' },
      { id: 'final-d4-a-bamboo', variant: 'A', time: '15:35', endTime: '16:05', title: '竹林小徑 → 野宮神社', kind: 'sight', location: bamboo, description: '由天龍寺北門接竹林小徑，再到野宮神社。' },
      { id: 'final-d4-a-nonomiya', variant: 'A', title: '野宮神社導航', kind: 'sight', location: nonomiya, description: '包含在 15:35–16:05 步行段。' },
      { id: 'final-d4-a-return', variant: 'A', time: '16:05', endTime: '16:30', title: '買伴手禮、上洗手間並走回集合點', kind: 'shopping' },
      { id: 'final-d4-b-bridge', variant: 'B', time: '14:00', endTime: '14:30', title: '渡月橋北岸拍照、買熱小吃', kind: 'food', location: bridge, alerts: lunchAlert },
      { id: 'final-d4-b-bamboo', variant: 'B', time: '14:30', endTime: '15:00', title: '竹林小徑往北走', kind: 'sight', location: bamboo, description: '往寶筐院方向，約 10 分鐘步行，保留拍照時間。' },
      { id: 'final-d4-b-hokyo', variant: 'B', time: '15:00', endTime: '15:30', title: '寶筐院', kind: 'sight', location: { name: '寶筐院', nameJa: '宝筐院 京都 嵯峨', lat: 35.0205, lng: 135.6674 }, description: '走平地賞晚楓與紅地毯。', costNote: '另購門票，以現場公告為準' },
      { id: 'final-d4-b-return', variant: 'B', time: '15:30', endTime: '16:30', title: '經野宮神社與主街折返集合', kind: 'sight', location: nonomiya },
      { id: 'final-d4-meet', time: '16:30', title: '嵐山集合上車', kind: 'tour', description: '集合地點與時間以導遊現場通知為準。' },
      { id: 'final-d4-osaka', time: '19:30', title: '預計在蟹道樂道頓堀東店下車', kind: 'tour', location: dotonboriEast, transport: { mode: 'tour' }, description: '大阪市中央區道頓堀 1-1-3，下車點依導遊通知。' },
      { id: 'final-d4-checkin', time: '19:33', title: '入住 KOKO HOTEL 大阪難波千日前', kind: 'hotel', location: STAYS[1], transport: { mode: 'walk', minutes: 3 }, description: '下車後步行約 260 公尺；入住館別依訂房憑證。' },
      { id: 'final-d4-dinner', time: '20:15', title: '道頓堀晚餐', kind: 'food', alerts: lunchAlert },
    ],
  },
];
