// 領域模型：所有 feature 共用。新增欄位時記得同步 store/schema.ts 的匯入驗證。

export type TravelerId = 'me' | 'wife' | 'mom';

export interface Traveler {
  id: TravelerId;
  name: string;
  /** 顯示用色票 token 名稱（對應 tokens.css 的 --traveler-*） */
  color: string;
  dietary?: string[];
}

export type CityId = 'kyoto' | 'uji' | 'amanohashidate' | 'nara' | 'osaka' | 'kobe' | 'kix';

export interface City {
  id: CityId;
  name: string;
  nameJa: string;
  lat: number;
  lng: number;
}

export interface Flight {
  id: string;
  airline: string;
  direction: 'outbound' | 'return';
  from: { code: string; name: string };
  to: { code: string; name: string };
  /** ISO 8601 含時區，例：2026-12-08T02:30:00+08:00 */
  departAt: string;
  arriveAt: string;
  note?: string;
}

export interface Stay {
  id: string;
  name: string;
  nameJa: string;
  city: CityId;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  lat: number;
  lng: number;
  access: string;
}

export interface GeoPoint {
  /** 顯示名（中文） */
  name: string;
  /** 日文名：用於 Google 地圖搜尋，比座標精準 */
  nameJa?: string;
  lat: number;
  lng: number;
  /** 座標只是概略（例如手動新增時用城市中心代替）：地圖不畫標記，導航改用名稱搜尋 */
  approx?: boolean;
}

export type ItemKind =
  | 'flight'
  | 'transport'
  | 'sight'
  | 'food'
  | 'shopping'
  | 'tour'
  | 'hotel'
  | 'rest'
  | 'experience';

export type TransportMode =
  | 'train'
  | 'subway'
  | 'walk'
  | 'taxi'
  | 'bus'
  | 'tour'
  | 'ropeway'
  | 'boat'
  | 'flight';

/** 抵達這個項目的交通方式（從上一個項目過來） */
export interface TransportLeg {
  mode: TransportMode;
  /** 路線名，例：JR 奈良線、近鐵奈良線（快速急行） */
  line?: string;
  from?: string;
  to?: string;
  minutes?: number;
  /** 每人票價（日圓）；計程車為每車 */
  fareJPY?: number;
  note?: string;
}

export type CostBasis = 'person' | 'group';

export interface ItineraryItem {
  id: string;
  /** HH:mm，日本時間 */
  time?: string;
  endTime?: string;
  title: string;
  kind: ItemKind;
  description?: string;
  location?: GeoPoint;
  transport?: TransportLeg;
  /** 費用估算（日圓），依 costBasis 計算 */
  costJPY?: number;
  /** person=每人（乘以參加人數）；group=整團一筆（例：計程車） */
  costBasis?: CostBasis;
  costNote?: string;
  /** 未設定=全員參加；Day 2 兵分兩路用 */
  participants?: TravelerId[];
  /** 對應 DayPlan.variants 的 id；未設定=所有方案共用 */
  variant?: string;
  tips?: string[];
  /** 需要特別注意的事，例：媽媽不吃生食 */
  alerts?: string[];
  tags?: string[];
  /** 日文維基百科條目名，用來抓景點照片 */
  wiki?: string;
  /** 可被動線優化調整順序 */
  flexible?: boolean;
  booking?: { provider: string; status: 'booked' | 'todo' | 'check'; note?: string };
  done?: boolean;
  /** 來自探索資料庫時記錄來源 */
  placeId?: string;
}

export interface DayVariant {
  id: string;
  label: string;
  description?: string;
}

export interface DayPlan {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  dayNumber: number;
  title: string;
  summary: string;
  /** 主要所在城市（決定天氣卡顯示哪裡） */
  city: CityId;
  stayId?: string;
  /** 步行強度：讓長輩有心理準備 */
  walkLevel: 'easy' | 'moderate' | 'hard';
  variants?: DayVariant[];
  items: ItineraryItem[];
  notes?: string;
}

export type Currency = 'JPY' | 'TWD';

export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'lodging'
  | 'tickets'
  | 'shopping'
  | 'flight'
  | 'other';

export interface Expense {
  id: string;
  amount: number;
  currency: Currency;
  category: ExpenseCategory;
  payer: TravelerId;
  /** 分攤者；未設定=三人均分 */
  splitAmong?: TravelerId[];
  /** YYYY-MM-DD */
  date: string;
  note?: string;
  dayId?: string;
  createdAt: number;
  updatedAt: number;
  /** 墓碑：刪除後保留，讓匯入合併時能把刪除同步到另一支手機 */
  deleted?: boolean;
  /** 哪支手機建立的（匯出合併時辨識用） */
  device?: string;
}

export type ReminderCategory = 'booking' | 'document' | 'packing' | 'money' | 'health' | 'onsite';

export interface Reminder {
  id: string;
  title: string;
  detail?: string;
  category: ReminderCategory;
  priority: 'high' | 'normal';
  /** YYYY-MM-DD；有值代表在那天要特別提醒 */
  due?: string;
  done: boolean;
}

export type PlaceCategory = 'sight' | 'food' | 'shopping' | 'experience';

export interface Place {
  id: string;
  name: string;
  nameJa: string;
  city: CityId;
  category: PlaceCategory;
  /** 一句話介紹 */
  summary: string;
  description?: string;
  tags: string[];
  lat: number;
  lng: number;
  /** 參考價格（日圓／每人）；0=免費 */
  priceJPY?: number;
  priceNote?: string;
  hours?: string;
  /** 長輩步行負擔 */
  walkLevel: 'easy' | 'moderate' | 'hard';
  /** 食物類：是否以生食為主（媽媽不能吃） */
  rawFood?: boolean;
  /** 季節亮點，例：12 月聖誕燈飾 */
  seasonal?: string;
  wiki?: string;
  url?: string;
}

export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  theme: ThemePref;
  /** 這支手機是誰在用（新增支出預設付款人） */
  deviceOwner: TravelerId;
  /** 每人預算（台幣） */
  budgetPerPersonTWD: number;
  /** 手動匯率：1 JPY = ? TWD；null=用即時匯率 */
  manualRate: number | null;
  travelerNames: Record<TravelerId, string>;
}

export interface RateCache {
  /** 1 JPY = value TWD */
  value: number;
  fetchedAt: number;
  source: string;
}

export type TabId = 'home' | 'plan' | 'map' | 'explore' | 'money';
