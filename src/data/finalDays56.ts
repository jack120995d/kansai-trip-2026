import type { DayPlan, GeoPoint } from '@/types';
import { CITIES, STAYS } from './trip';

const hotel = STAYS.find((stay) => stay.id === 'stay-osaka')!;
const search = (name: string, nameJa: string): GeoPoint => ({
  name, nameJa, lat: CITIES.osaka.lat, lng: CITIES.osaka.lng, approx: true,
});
const kix = { ...CITIES.kix, name: '關西機場 T1', nameJa: '関西国際空港 第1ターミナル' };

export const FINAL_DAYS_56: DayPlan[] = [
  {
    id: 'd5', date: '2026-12-12', dayNumber: 5, city: 'osaka', stayId: hotel.id,
    title: '黑門市場・魚豊與日本橋鶴屋',
    summary: '上午吃現烤鰻魚與壽喜燒，下午及傍晚與媽媽確認後再選。',
    walkLevel: 'easy',
    items: [
      {
        id: 'final-d5-uotoyo', time: '09:00', title: '鮮魚 魚豊｜現烤鰻魚早餐', kind: 'food',
        location: search('鮮魚 魚豊', '鮮魚 魚豊 大阪市中央区日本橋2-11-21'),
        transport: { mode: 'walk' },
        description: '步行到黑門市場旁領號碼牌買現烤鰻魚。依規劃週日公休，安排週六吃，號碼牌與休息日以現場為準。',
      },
      {
        id: 'final-d5-tsuruya', time: '10:30', title: '日本橋鶴屋｜排隊吃壽喜燒', kind: 'food',
        location: search('日本橋鶴屋', '鶴屋 TSURUYA 大阪市中央区日本橋2-5-4 日本橋HOSOIビル'),
        transport: { mode: 'walk' },
        description: '步行到黑門市場對面排隊，11:00 開門。規劃搶前 20 名國產和牛個人鍋 ¥1,980（含稅 ¥2,200）。優惠與名額待核對，官網一般午餐壽喜燒列 ¥2,970。',
        alerts: ['媽媽不吃生雞蛋，點餐時請告知。'],
      },
      {
        id: 'final-d5-afternoon', time: '12:30', endTime: '15:30', title: '下午行程｜待定', kind: 'sight',
        description: '與媽媽確認後選擇。',
        tips: [
          '優先候選：大阪城公園（搭園內電動小火車省腳力）、難波八阪神社＋難波 Parks 慢活。',
          '其他備案：住吉大社、新世界通天閣、北濱中之島、海遊館。',
        ],
      },
      {
        id: 'final-d5-evening', time: '15:30', endTime: '18:30', title: '傍晚行程｜待定', kind: 'sight',
        tips: [
          '阿倍野 HARUKAS 300 展望台：規劃 16:00 上樓看夕陽與夜景，可在室內取暖。',
          '道頓堀水上觀光船＋法善寺橫丁：坐船看點燈夜景，再逛老街。',
          '大丸心齋橋／難波高島屋：室內買伴手禮、咖啡廳歇腳。',
          '飯店周邊日式指壓按摩 60 分鐘。',
          '男用後背包：master-piece 南堀江旗艦店／QUARTZ 心齋橋、難波 Parks AS2OV、心齋橋 PARCO PORTER。',
        ],
      },
      { id: 'final-d5-dinner', time: '18:30', title: '晚餐', kind: 'food' },
      { id: 'final-d5-pack', time: '20:00', title: '回飯店整理行李', kind: 'hotel', location: hotel },
    ],
  },
  {
    id: 'd6', date: '2026-12-13', dayNumber: 6, city: 'osaka',
    title: '大阪最後補貨・關西機場返台',
    summary: '退房寄放行李，心齋橋／難波補貨，約 19:15 抵達關西機場 T1。',
    notes: '接機備妥台幣 1,200 元現金。12/14 01:30 抵達桃園機場 T1（台灣時間）。',
    walkLevel: 'easy',
    items: [
      {
        id: 'final-d6-checkout', time: '10:30', title: '退房並寄放大行李', kind: 'hotel', location: hotel,
        description: '將大行李寄放飯店櫃檯，最晚 11:00 前退房。',
      },
      {
        id: 'final-d6-shopping', time: '10:30', endTime: '16:00', title: '心齋橋／難波最後補貨', kind: 'shopping',
        location: search('心齋橋筋商店街', '心斎橋筋商店街 大阪'),
        tips: ['若 12/12 沒去難波八阪神社，可趁今天步行約 8 分鐘補拍。', '中間安排咖啡廳歇腳。'],
      },
      { id: 'final-d6-dinner', time: '16:00', title: '提早吃晚餐', kind: 'food' },
      { id: 'final-d6-luggage', time: '17:30', title: '回飯店領行李、最後整理', kind: 'hotel', location: hotel },
      {
        id: 'final-d6-nankai', time: '18:15', endTime: '18:30', title: '飯店出發前往南海難波站', kind: 'transport',
        description: '從飯店叫計程車（約 5 分鐘），也可步行。',
        location: search('南海難波站', '南海電鉄 なんば駅'),
        transport: { mode: 'taxi', minutes: 5, note: '也可步行' },
      },
      {
        id: 'final-d6-rapit', time: '18:30', endTime: '19:15', title: '南海特急 Rapi:t 前往關西機場', kind: 'transport',
        description: '車程約 38 分鐘，規劃約 19:15 抵達，搭乘班次依當日車票。',
        location: kix,
        transport: { mode: 'train', line: '南海特急 Rapi:t', from: '南海難波站', to: '關西機場', minutes: 38 },
      },
      {
        id: 'final-d6-airport', time: '19:15', endTime: '23:10', title: '關西機場 T1｜免稅查驗與托運', kind: 'transport',
        location: kix,
        description: '先辦海關免稅查驗，再到捷星櫃檯托運，接著安檢與出境。',
      },
      {
        id: 'final-d6-flight', time: '23:10', title: '捷星 GK57 返台', kind: 'flight', location: kix,
        description: '關西 T1 23:10 起飛，12/14 01:30 抵桃園 T1（台灣時間）。接機備台幣 1,200 元現金。',
      },
    ],
  },
];
