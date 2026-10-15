import type { CostBasis, ItemKind, ItineraryItem, TravelerId } from '@/types';
import { TRAVELER_IDS } from '@/data/trip';
import { hhmmToMinutes } from '@/lib/date';
import { parseAmount } from '@/lib/money';

// 新增／編輯項目表單的純邏輯：輸入正規化、驗證、組出要寫進 store 的項目

export interface ItemFormValues {
  title: string;
  kind: ItemKind;
  time: string;
  endTime: string;
  description: string;
  locationName: string;
  locationNameJa: string;
  /** 金額字串（日圓），空白＝沒有費用估算 */
  cost: string;
  costBasis: CostBasis;
  participants: TravelerId[];
  /** 方案 id；空字串＝所有方案共用 */
  variant: string;
  /** 一行一則 */
  tips: string;
}

export type ItemFormField = 'title' | 'time' | 'endTime' | 'cost' | 'participants';
export type ItemFormErrors = Partial<Record<ItemFormField, string>>;

export const TIME_ERROR = '請輸入 24 小時制時間，例如 09:30';

/**
 * 時間輸入正規化：接受 9:30、09:30、0930、930、全形數字與冒號。
 * 空白回傳 ''；格式或範圍不對回傳 null；其餘回傳 'HH:mm'。
 */
export function normalizeTime(raw: string): string | null {
  const s = raw.normalize('NFKC').trim().replace(/\s+/g, '');
  if (s === '') return '';
  let h: number;
  let m: number;
  let match = /^(\d{1,2})[:.](\d{2})$/.exec(s);
  if (match) {
    h = Number(match[1]);
    m = Number(match[2]);
  } else {
    match = /^(\d{1,2})(\d{2})$/.exec(s);
    if (!match) return null;
    h = Number(match[1]);
    m = Number(match[2]);
  }
  const hhmm = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return hhmmToMinutes(hhmm) == null ? null : hhmm;
}

/** 金額字串 → 日圓整數；空白回傳 undefined；格式錯誤回傳 null */
export function parseCost(raw: string): number | undefined | null {
  if (raw.normalize('NFKC').trim() === '') return undefined;
  const n = parseAmount(raw.normalize('NFKC'));
  return n == null ? null : Math.round(n);
}

export function validateItemForm(v: ItemFormValues): ItemFormErrors {
  const errors: ItemFormErrors = {};
  if (!v.title.trim()) errors.title = '請填標題，例如「清水寺參拜」';

  const start = normalizeTime(v.time);
  const end = normalizeTime(v.endTime);
  if (start === null) errors.time = TIME_ERROR;
  if (end === null) errors.endTime = TIME_ERROR;
  if (!errors.time && !errors.endTime && end) {
    if (!start) errors.endTime = '有結束時間時，請先填開始時間';
    else if ((hhmmToMinutes(end) ?? 0) <= (hhmmToMinutes(start) ?? 0)) errors.endTime = `結束時間要晚於開始時間（${start}）`;
  }

  if (parseCost(v.cost) === null) errors.cost = '費用請填數字，例如 2000 或 1,200';
  if (v.participants.length === 0) errors.participants = '至少選一位參加者';
  return errors;
}

export function emptyForm(opts: { variant?: string } = {}): ItemFormValues {
  return {
    title: '',
    kind: 'sight',
    time: '',
    endTime: '',
    description: '',
    locationName: '',
    locationNameJa: '',
    cost: '',
    costBasis: 'person',
    participants: [...TRAVELER_IDS],
    variant: opts.variant ?? '',
    tips: '',
  };
}

export function formFromItem(item: ItineraryItem): ItemFormValues {
  return {
    title: item.title,
    kind: item.kind,
    time: item.time ?? '',
    endTime: item.endTime ?? '',
    description: item.description ?? '',
    locationName: item.location?.name ?? '',
    locationNameJa: item.location?.nameJa ?? '',
    cost: item.costJPY != null ? String(item.costJPY) : '',
    costBasis: item.costBasis ?? 'person',
    participants: item.participants && item.participants.length ? [...item.participants] : [...TRAVELER_IDS],
    variant: item.variant ?? '',
    tips: (item.tips ?? []).join('\n'),
  };
}

export interface BuildContext {
  /** 當天是否有 variants（沒有的話不動 variant 欄位） */
  hasVariants: boolean;
  /** 項目本來沒有座標、卻填了地點名稱時使用的近似座標（所屬城市中心） */
  fallbackPoint: { lat: number; lng: number };
}

/**
 * 把表單值套到 base（編輯時為既有項目；新增時為 undefined）上，產生可寫入 store 的項目。
 * 表單沒有的欄位（alerts、booking、wiki、transport、tags、done…）原樣保留。
 */
export function buildItem(v: ItemFormValues, base: ItineraryItem | undefined, ctx: BuildContext): Omit<ItineraryItem, 'id'> {
  const rest: Partial<ItineraryItem> = base ? { ...base } : {};
  delete rest.id;

  const time = normalizeTime(v.time) || undefined;
  const endTime = time ? normalizeTime(v.endTime) || undefined : undefined;
  const description = v.description.trim() || undefined;
  const tips = v.tips
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter(Boolean);

  const cost = parseCost(v.cost);
  const costJPY = cost == null ? undefined : cost;

  // 全選＝不設定 participants（全員參加）
  const picked = TRAVELER_IDS.filter((id) => v.participants.includes(id));
  const participants = picked.length === TRAVELER_IDS.length ? undefined : picked;

  const name = v.locationName.trim();
  const nameJa = v.locationNameJa.trim();
  const prev = base?.location;
  let location: ItineraryItem['location'];
  if (!name && !nameJa) location = undefined;
  else if (prev) location = { ...prev, name: name || nameJa, nameJa: nameJa || undefined };
  else
    location = {
      name: name || nameJa,
      // 沒有座標時導航靠名稱搜尋，所以日文名欄位缺的話拿中文名頂著
      nameJa: nameJa || name,
      lat: ctx.fallbackPoint.lat,
      lng: ctx.fallbackPoint.lng,
      approx: true,
    };

  const out: Omit<ItineraryItem, 'id'> = {
    ...rest,
    title: v.title.trim(),
    kind: v.kind,
    time,
    endTime,
    description,
    location,
    costJPY,
    costBasis: costJPY == null ? undefined : v.costBasis,
    participants,
    tips: tips.length ? tips : undefined,
  };
  if (ctx.hasVariants) out.variant = v.variant || undefined;
  return out;
}

/**
 * 新項目有時間時，插在「第一個比它晚的項目」前面，沒有就接在最後。
 * allItems 是當天完整陣列（store 的順序），activeItems 是目前方案下會顯示的項目。
 * 回傳 allItems 的索引；undefined＝接在最後。
 */
export function insertIndexByTime(allItems: ItineraryItem[], activeItems: ItineraryItem[], time: string | undefined): number | undefined {
  const t = hhmmToMinutes(time);
  if (t == null) return undefined;
  for (const it of activeItems) {
    const m = hhmmToMinutes(it.time);
    if (m != null && m > t) {
      const idx = allItems.findIndex((x) => x.id === it.id);
      return idx >= 0 ? idx : undefined;
    }
  }
  return undefined;
}
