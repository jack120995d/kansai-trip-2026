// 紅葉查詢的資料型別：只有型別，不放邏輯（資料檔與邏輯檔都會匯入，避免循環相依）。

/** 關西五個府縣 */
export type KoyoPref = 'kyoto' | 'osaka' | 'nara' | 'hyogo' | 'shiga';

/** 樹種：紅葉（楓）、銀杏，或混合（公園、林蔭道等） */
export type KoyoLeaf = 'momiji' | 'ginkgo' | 'mixed';

/** 'MM-DD'（不含年份）：例年值套用到查詢日期的年份 */
export type MonthDay = string;

export interface KoyoSpot {
  /** 'ky-<英文 slug>'，全資料唯一 */
  id: string;
  /** 繁中顯示名 */
  name: string;
  /** 日文正式名：Google 地圖搜尋用 */
  nameJa: string;
  pref: KoyoPref;
  /** 地區，例：京都・東山 */
  area: string;
  lat: number;
  lng: number;
  /**
   * 例年的四個時間點（保守的「例年」值，不是今年預測），必須嚴格遞增：
   * colorStart（開始轉色）→ peakStart（見頃開始）→ peakEnd（見頃結束）→ fallEnd（落葉殆盡）
   */
  colorStart: MonthDay;
  peakStart: MonthDay;
  peakEnd: MonthDay;
  fallEnd: MonthDay;
  leaf: KoyoLeaf;
  tags: string[];
  /** 長輩步行負擔 */
  walkLevel: 'easy' | 'moderate' | 'hard';
  /** 夜間點燈的例年期間（文字，日期以官網為準）；沒有點燈就不填 */
  lightUp?: string;
  priceJPY?: number;
  priceNote?: string;
  /** 一句話介紹 */
  summary: string;
  /** 與 src/data/places.ts 是同一地點時，填那邊的 id */
  placeId?: string;
}

/** 某一天的賞楓狀態 */
export type KoyoPhase = 'none' | 'early' | 'peak' | 'late';

export interface KoyoDay {
  /** YYYY-MM-DD */
  date: string;
  phase: KoyoPhase;
}
