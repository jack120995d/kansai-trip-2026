import type { DayPlan, GeoPoint } from '@/types';
import { STAYS } from './trip';

const hotel = STAYS.find((stay) => stay.id === 'stay-kyoto');
const kyoto = { name: '京都站', nameJa: 'JR 京都駅', lat: 34.9858, lng: 135.7588 };
const uji = { name: 'JR 宇治站', nameJa: 'JR 宇治駅 南口', lat: 34.8904, lng: 135.8006 };
const tokichi: GeoPoint = { name: '中村藤吉本店', nameJa: '中村藤吉本店 宇治本店 宇治壱番10', lat: 34.89, lng: 135.801, approx: true };
const unawa: GeoPoint = { name: '京うな和本店 清水はなれ', nameJa: '京うな和 清水はなれ 京都市東山区五条橋東6丁目583-104', lat: 34.995, lng: 135.782, approx: true };

export const FINAL_DAYS_12: DayPlan[] = [
  {
    id: 'd1', date: '2026-12-08', dayNumber: 1, city: 'kyoto', stayId: 'stay-kyoto', walkLevel: 'moderate',
    title: '抵達京都・東西本願寺・鰻魚飯・清水寺',
    summary: '先寄放行李，逛東西本願寺。12:00 吃已預約的鰻魚飯，下午沿清水古街下坡到八坂神社。',
    items: [
      {
        id: 'final-d1-kix', time: '06:00', endTime: '07:45', kind: 'flight', title: 'GK50 抵達關西 T1、入境及換票',
        location: { name: '關西機場 T1', nameJa: '関西国際空港 第1ターミナル', lat: 34.434, lng: 135.231 },
        description: '12/7 23:00 出門，備送機現金 NT$1,000。GK50 02:30 桃園 T1 起飛。入境領行李後，上二樓過空橋至 JR 關西機場站。',
        tips: ['備護照及 Klook QR Code，依憑證到有護照標示的綠色售票機換實體票及劃位；若憑證是電子票，依其兌換說明操作。', '順手買早餐及熱飲。'],
      },
      {
        id: 'final-d1-haruka', time: '07:56', endTime: '09:34', kind: 'transport', title: 'HARUKA 直達京都',
        location: kyoto, transport: { mode: 'train', line: 'JR 特急はるか', from: '關西機場站', to: '京都站' },
        description: '車上吃早餐及補眠。錯過則改搭 08:41 班次，預計 10:04 抵達。確認憑證適用自由席後可直接搭乘，車廂依當班標示。',
      },
      {
        id: 'final-d1-luggage', time: '09:34', endTime: '09:55', kind: 'hotel', title: '京都站前飯店寄放行李',
        location: hotel, transport: { mode: 'walk', minutes: 3 }, description: '從京都站中央口步行約 190 公尺，寄放行李、上洗手間。',
      },
      {
        id: 'final-d1-higashi', time: '09:55', kind: 'sight', title: '東本願寺門前快拍', flexible: true,
        location: { name: '東本願寺', nameJa: '東本願寺 京都', lat: 34.991, lng: 135.7585 },
        transport: { mode: 'walk', minutes: 2 },
        description: '若改搭 08:41 HARUKA，跳過此站。若太累或大雨，兩座本願寺皆略過，可在京都站休息至 11:30，再前往餐廳。',
      },
      {
        id: 'final-d1-nishi', endTime: '11:15', kind: 'sight', title: '西本願寺・逆向銀杏', flexible: true,
        location: { name: '西本願寺', nameJa: '西本願寺 京都 堀川通', lat: 34.9914, lng: 135.7515 },
        transport: { mode: 'walk', minutes: 9 }, description: '從東本願寺平地步行。銀杏狀態以現場為準。',
      },
      {
        id: 'final-d1-taxi', time: '11:15', endTime: '11:45', kind: 'transport', title: '堀川通搭車去清水はなれ',
        location: unawa, transport: { mode: 'taxi', from: '西本願寺前堀川通', to: '京うな和 清水はなれ', minutes: 20 },
        description: '車程約 15–20 分鐘，每車約 ¥1,700–2,200，預留塞車緩衝。',
      },
      {
        id: 'final-d1-unawa', time: '12:00', endTime: '13:15', kind: 'food', title: '午餐・京うな和本店 清水はなれ',
        location: unawa, booking: { provider: '京うな和 清水はなれ', status: 'booked', note: '12:00 已預約' },
        description: '用餐休息，媽媽可問店員是否供應半尾小份鰻魚飯三吃。',
      },
      {
        id: 'final-d1-kiyomizu', time: '13:15', endTime: '14:30', kind: 'sight', title: '清水寺',
        location: { name: '清水寺', nameJa: '清水寺 京都', lat: 34.9949, lng: 135.785 },
        transport: { mode: 'walk' }, description: '仁王門 → 三重塔 → 本堂 → 奧之院 → 音羽瀑布，再順路下山。',
      },
      {
        id: 'final-d1-oldtown', time: '14:30', endTime: '16:00', kind: 'sight', title: '三年坂 → 二年坂 → 寧寧之道 → 八坂神社',
        location: { name: '三年坂', nameJa: '産寧坂 京都', lat: 34.9972, lng: 135.781 },
        transport: { mode: 'walk' }, description: '整體往下坡走，注意石階濕滑。媽媽走累時可到大馬路搭車。',
      },
      {
        id: 'final-d1-checkin', time: '16:00', endTime: '16:30', kind: 'hotel', title: '搭計程車回飯店入住、補眠',
        location: hotel, transport: { mode: 'taxi', from: '八坂神社周邊', to: '京都站前大和 Roynet 飯店 PREMIER' },
        description: '飯店 14:00 起可入住，12/11 最晚 11:00 退房。',
      },
      {
        id: 'final-d1-dinner', time: '18:30', kind: 'food', title: '京都站周邊晚餐或宵夜',
        location: { name: 'KYOTO TOWER SANDO', nameJa: 'KYOTO TOWER SANDO B1 フードホール', lat: 34.9875, lng: 135.7593 },
        description: '可選 KYOTO TOWER SANDO B1、炭火焼酒房 すいしん 京都駅前店，或超商關東煮與草莓。原規劃參考營業至 23:00、24:00，出門前確認當天營業與最後點餐。',
      },
    ],
  },
  {
    id: 'd2', date: '2026-12-09', dayNumber: 2, city: 'uji', stayId: 'stay-kyoto', walkLevel: 'moderate',
    title: '任天堂博物館・宇治茶鄉',
    summary: '你 10:30 入館，媽媽在宇治喝茶候位。午餐後逛平等院與茶店，伏見稻荷視天氣與時間加碼。',
    items: [
      {
        id: 'final-d2-jr-uji', time: '09:05', kind: 'transport', title: '京都站搭 JR 奈良線到 JR 宇治站',
        location: uji, transport: { mode: 'train', line: 'JR 奈良線', from: '京都站', to: 'JR 宇治站', minutes: 25 },
        description: '09:05 為預排出發時間，班次以當日看板為準。',
      },
      {
        id: 'final-d2-mom-tea', time: '10:00', kind: 'rest', title: '送媽媽到中村藤吉宇治本店喝茶',
        location: tokichi, participants: ['mom'], description: '開門後在站前本店喝茶、取暖，與你約在同一店會合。',
      },
      {
        id: 'final-d2-museum-transfer', time: '10:10', kind: 'transport', title: 'JR 宇治站搭普通車往 JR 小倉站（目標班次）',
        participants: ['me'], location: { name: 'JR 小倉站北口', nameJa: 'JR小倉駅 北出口', lat: 34.8892, lng: 135.786 },
        transport: { mode: 'train', line: 'JR 奈良線普通車', from: 'JR 宇治站', to: 'JR 小倉站' },
        description: '到 JR 小倉後由北口步行約 8 分鐘入館。以當日看板確認停靠 JR 小倉。若送媽媽進店會趕不上，先在 JR 宇治站分頭。',
      },
      {
        id: 'final-d2-museum', time: '10:30', endTime: '12:00', kind: 'sight', title: '任天堂博物館',
        participants: ['me'], booking: { provider: '任天堂博物館', status: 'booked', note: '10:30 入場，門票已抽中' },
        location: { name: '任天堂博物館', nameJa: 'ニンテンドーミュージアム 宇治市小倉町神楽田56', lat: 34.895, lng: 135.785, approx: true },
        transport: { mode: 'walk', from: 'JR 小倉站北口', to: '任天堂博物館', minutes: 8 },
        description: '館方禁止搭計程車到館。以 JR 普通車轉步行為主，64 路公車須先確認班次能趕上 10:30。',
        tips: ['備好入場 QR Code 與身分證件。'],
      },
      {
        id: 'final-d2-mom-queue', time: '11:15', kind: 'food', title: '媽媽領取兩人午餐候位號',
        participants: ['mom'], location: tokichi, description: '依當天店內規則抽兩位候位號，留意叫號，可逛店內賣場或附近伊藤久右衛門，並用 LINE 聯絡。',
      },
      {
        id: 'final-d2-lunch', time: '12:00', endTime: '13:30', kind: 'food', title: '回宇治會合・中村藤吉本店午餐',
        location: tokichi, description: '你離館後搭 JR 普通車或公車回 JR 宇治站，與媽媽在中村藤吉本店會合。用餐時間依現場候位。',
      },
      {
        id: 'final-d2-byodoin', time: '13:30', endTime: '15:00', kind: 'sight', title: '平等院・鳳凰堂',
        location: { name: '平等院', nameJa: '平等院 宇治', lat: 34.8893, lng: 135.8077 },
        transport: { mode: 'walk' }, description: '若要入內參觀鳳凰堂，入園後先確認現場場次及名額。',
      },
      {
        id: 'final-d2-tea', time: '15:00', endTime: '15:45', kind: 'experience', title: '對鳳庵抹茶體驗・表參道', flexible: true,
        location: { name: '宇治市營茶室 對鳳庵', nameJa: '宇治市営茶室 対鳳庵 宇治塔川2', lat: 34.888, lng: 135.809, approx: true },
        description: '官網提供預約，現場能否入席請到宇治市觀光中心確認。若無茶席，改逛表參道老茶行與 HOHO HOJICHA。',
      },
      {
        id: 'final-d2-hoho', kind: 'shopping', title: 'HOHO HOJICHA 焙茶專門店', flexible: true,
        location: { name: 'HOHO HOJICHA 宇治本店', nameJa: 'HOHO HOJICHA 焙茶専門店 宇治本店', lat: 34.89, lng: 135.804, approx: true },
        description: '留在宇治時順逛，可與抹茶體驗擇一，視當天時間與營業狀況調整。',
      },
      {
        id: 'final-d2-inari', time: '15:15', endTime: '15:30', kind: 'sight', title: '現場決定是否加碼伏見稻荷', flexible: true,
        location: { name: '伏見稻荷大社', nameJa: '伏見稲荷大社', lat: 34.9671, lng: 135.7727 },
        transport: { mode: 'train', line: 'JR 奈良線普通車', from: 'JR 宇治站', to: 'JR 稻荷站' },
        description: '這段是決策時間。若晴天且能在 15:30 前結束宇治行程，可縮短或略過茶席與茶店，搭普通車到 JR 稻荷站，快閃約 40 分鐘再回京都。過 15:30、天暗或下雨就直接回京都。',
      },
      {
        id: 'final-d2-kyoto-evening', kind: 'food', title: '回京都站晚餐・京都伊勢丹 B1',
        location: { name: 'JR 京都伊勢丹', nameJa: 'ジェイアール京都伊勢丹 地下1階 丸久小山園', lat: 34.9858, lng: 135.7577, approx: true },
        transport: { mode: 'train', line: 'JR 奈良線', to: '京都站' },
        description: '回京都站吃晚餐，順路到 JR 京都伊勢丹 B1 看丸久小山園抹茶粉，庫存以現場為準。',
      },
    ],
  },
];
