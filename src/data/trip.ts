import type { City, CityId, Flight, Settings, Stay, Traveler, TravelerId } from '@/types';

export const TRIP = {
  id: 'kansai-2026-12',
  title: '關西冬旅',
  subtitle: '京都・宇治・大阪',
  startDate: '2026-12-08',
  endDate: '2026-12-13',
  /** 倒數目標：去程起飛時刻（台灣時間） */
  countdownTarget: '2026-12-08T02:30:00+08:00',
  timezone: 'Asia/Tokyo',
} as const;

export const TRAVELERS: Traveler[] = [
  { id: 'me', name: '我', color: 'traveler-me' },
  { id: 'mom', name: '媽媽', color: 'traveler-mom', dietary: ['不吃生食（生魚片、生雞蛋）'] },
];

export const TRAVELER_IDS: TravelerId[] = ['me', 'mom'];
export const LEGACY_TRAVELER_IDS: TravelerId[] = ['me', 'wife', 'mom'];

export const CITIES: Record<CityId, City> = {
  kyoto: { id: 'kyoto', name: '京都', nameJa: '京都', lat: 35.0116, lng: 135.7681 },
  uji: { id: 'uji', name: '宇治', nameJa: '宇治', lat: 34.8844, lng: 135.7997 },
  amanohashidate: { id: 'amanohashidate', name: '天橋立', nameJa: '天橋立', lat: 35.57, lng: 135.19 },
  nara: { id: 'nara', name: '奈良', nameJa: '奈良', lat: 34.6851, lng: 135.8048 },
  osaka: { id: 'osaka', name: '大阪', nameJa: '大阪', lat: 34.6937, lng: 135.5023 },
  kobe: { id: 'kobe', name: '神戶', nameJa: '神戸', lat: 34.6901, lng: 135.1955 },
  kix: { id: 'kix', name: '關西機場', nameJa: '関西国際空港', lat: 34.434, lng: 135.231 },
};

export const FLIGHTS: Flight[] = [
  {
    id: 'fl-out',
    airline: '捷星航空 GK50',
    direction: 'outbound',
    from: { code: 'TPE', name: '桃園 T1' },
    to: { code: 'KIX', name: '關西 T1' },
    departAt: '2026-12-08T02:30:00+08:00',
    arriveAt: '2026-12-08T06:00:00+09:00',
    note: '紅眼班機，12/7 晚上 23:00 出門前往桃園機場 T1，備送機現金 NT$1,000',
  },
  {
    id: 'fl-ret',
    airline: '捷星航空 GK57',
    direction: 'return',
    from: { code: 'KIX', name: '關西 T1' },
    to: { code: 'TPE', name: '桃園 T1' },
    departAt: '2026-12-13T23:10:00+09:00',
    arriveAt: '2026-12-14T01:30:00+08:00',
    note: '規劃 19:15 抵達關西機場 T1，先完成免稅品海關確認，再托運。備接機現金 NT$1,200',
  },
];

// 座標為概略位置；導航一律用日文名搜尋，避免定位偏差
export const STAYS: Stay[] = [
  {
    id: 'stay-kyoto',
    name: '京都站前大和 Roynet 飯店 PREMIER',
    nameJa: 'ダイワロイネットホテル京都駅前PREMIER',
    city: 'kyoto',
    checkIn: '2026-12-08',
    checkOut: '2026-12-11',
    lat: 34.9887,
    lng: 135.7595,
    access: '14:00 起入住／11:00 前退房。京都站中央口（在來線側）步行約 4 分鐘，可走地下通道',
  },
  {
    id: 'stay-osaka',
    name: 'KOKO HOTEL 大阪難波千日前',
    nameJa: 'KOKO HOTEL 大阪なんば 千日前 メインタワー 大阪市中央区千日前1-3-7',
    city: 'osaka',
    checkIn: '2026-12-11',
    checkOut: '2026-12-13',
    lat: 34.66732381,
    lng: 135.5052568,
    access: '15:00 起入住／11:00 前退房。日本橋站 2 號出口附近。導航為主館，入住館別依訂房憑證。',
  },
];

/** 匯率完全取不到時的預設值（1 JPY = ? TWD），畫面上會標示為預設值 */
export const FALLBACK_RATE = 0.21;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  deviceOwner: 'me',
  budgetPerPersonTWD: 100000,
  manualRate: null,
  travelerNames: { me: '我', wife: '太太', mom: '媽媽' },
};
