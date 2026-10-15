import type { City, CityId, Flight, Settings, Stay, Traveler, TravelerId } from '@/types';

export const TRIP = {
  id: 'kansai-2026-12',
  title: '關西冬旅',
  subtitle: '京都・宇治・奈良・大阪・神戶',
  startDate: '2026-12-08',
  endDate: '2026-12-14',
  /** 倒數目標：去程起飛時刻（台灣時間） */
  countdownTarget: '2026-12-08T02:30:00+08:00',
  timezone: 'Asia/Tokyo',
} as const;

export const TRAVELERS: Traveler[] = [
  { id: 'me', name: '我', color: 'traveler-me' },
  { id: 'wife', name: '太太', color: 'traveler-wife' },
  { id: 'mom', name: '媽媽', color: 'traveler-mom', dietary: ['不吃生食（生魚片、生雞蛋）'] },
];

export const TRAVELER_IDS: TravelerId[] = ['me', 'wife', 'mom'];

export const CITIES: Record<CityId, City> = {
  kyoto: { id: 'kyoto', name: '京都', nameJa: '京都', lat: 35.0116, lng: 135.7681 },
  uji: { id: 'uji', name: '宇治', nameJa: '宇治', lat: 34.8844, lng: 135.7997 },
  amanohashidate: { id: 'amanohashidate', name: '天橋立', nameJa: '天橋立', lat: 35.57, lng: 135.19 },
  nara: { id: 'nara', name: '奈良', nameJa: '奈良', lat: 34.6851, lng: 135.8048 },
  osaka: { id: 'osaka', name: '大阪', nameJa: '大阪', lat: 34.6937, lng: 135.5023 },
  kobe: { id: 'kobe', name: '神戶', nameJa: '神戸', lat: 34.6901, lng: 135.1955 },
  kix: { id: 'kix', name: '關西機場', nameJa: '関西国際空港', lat: 34.432, lng: 135.2304 },
};

export const FLIGHTS: Flight[] = [
  {
    id: 'fl-out',
    airline: '捷星航空',
    direction: 'outbound',
    from: { code: 'TPE', name: '桃園' },
    to: { code: 'KIX', name: '關西' },
    departAt: '2026-12-08T02:30:00+08:00',
    arriveAt: '2026-12-08T06:00:00+09:00',
    note: '紅眼班機，12/7 晚上 23:30 前抵達桃園機場',
  },
  {
    id: 'fl-ret',
    airline: '捷星航空',
    direction: 'return',
    from: { code: 'KIX', name: '關西' },
    to: { code: 'TPE', name: '桃園' },
    departAt: '2026-12-14T23:10:00+09:00',
    arriveAt: '2026-12-15T01:30:00+08:00',
    note: '20:30 前抵達關西機場辦理登機',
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
    access: '京都站八條口步行約 4–5 分鐘，有地下連通道',
  },
  {
    id: 'stay-osaka',
    name: '大阪難波站前相鐵 FRESA INN',
    nameJa: '相鉄フレッサイン 大阪なんば駅前',
    city: 'osaka',
    checkIn: '2026-12-11',
    checkOut: '2026-12-14',
    lat: 34.6636,
    lng: 135.5022,
    access: '南海難波站、地鐵御堂筋線難波站旁',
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
