import type { DayPlan, ItineraryItem, Place } from '@/types';

// 全域搜尋的純函式（不依賴 React / store / PLACES，方便單元測試）。
// 正規化：NFKC（全形↔半形、半形假名濾音符號合併）＋小寫，所以「ＵＳＪ」「usj」「ﾗｰﾒﾝ」「ラーメン」都互相搜得到。

/* ───────── 正規化與命中範圍 ───────── */

/** 「基底字元＋組合記號」視為一個單位：NFKC 的合併（ﾊ+ﾟ → パ）只會發生在這個單位內 */
const COMBINING = /[\p{M}ﾞﾟ]/u;

function chunksOf(text: string): string[] {
  const out: string[] = [];
  for (const ch of Array.from(text)) {
    if (out.length > 0 && COMBINING.test(ch)) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}

interface Folded {
  text: string;
  /** folded 字串每個 UTF-16 單位對應到原字串的 [start, end)，用來把命中範圍映回原文 */
  spans: Array<[number, number]>;
}

function fold(text: string): Folded {
  let folded = '';
  const spans: Array<[number, number]> = [];
  let pos = 0;
  for (const chunk of chunksOf(text)) {
    const norm = chunk.normalize('NFKC').toLowerCase();
    folded += norm;
    for (let i = 0; i < norm.length; i++) spans.push([pos, pos + chunk.length]);
    pos += chunk.length;
  }
  return { text: folded, spans };
}

/** 搜尋用正規化：NFKC ＋ 小寫 */
export function normalize(s: string): string {
  return fold(s).text;
}

/** 把輸入拆成關鍵字（空白、全形空白都算分隔）；全部關鍵字都要命中才算符合 */
export function parseTerms(query: string): string[] {
  return normalize(query)
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

/** 在原文中找出所有關鍵字的命中範圍（原文座標，已合併重疊） */
function matchRanges(text: string, terms: string[]): Array<[number, number]> {
  if (!text || terms.length === 0) return [];
  const f = fold(text);
  const raw: Array<[number, number]> = [];
  for (const term of terms) {
    let from = 0;
    for (;;) {
      const at = f.text.indexOf(term, from);
      if (at < 0) break;
      raw.push([f.spans[at][0], f.spans[at + term.length - 1][1]]);
      from = at + Math.max(term.length, 1);
    }
  }
  raw.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const r of raw) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

export interface Segment {
  text: string;
  hit: boolean;
}

/** 把文字切成「命中／未命中」片段，供畫面標示命中文字 */
export function highlight(text: string, terms: string[]): Segment[] {
  if (!text) return [];
  const ranges = matchRanges(text, terms);
  if (ranges.length === 0) return [{ text, hit: false }];
  const out: Segment[] = [];
  let cursor = 0;
  for (const [a, b] of ranges) {
    if (a > cursor) out.push({ text: text.slice(cursor, a), hit: false });
    out.push({ text: text.slice(a, b), hit: true });
    cursor = b;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), hit: false });
  return out;
}

/** 長文字只留命中處附近的一段（前後加 …），短文字原樣回傳 */
export function makeSnippet(text: string, terms: string[], maxLen = 40): string {
  if (text.length <= maxLen) return text;
  const first = matchRanges(text, terms)[0];
  let start = first ? Math.max(0, first[0] - 8) : 0;
  let end = Math.min(text.length, start + maxLen);
  if (end - start < maxLen) start = Math.max(0, end - maxLen);
  // 不切斷代理對（surrogate pair）
  if (start > 0 && /[\uDC00-\uDFFF]/.test(text[start])) start++;
  if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end--;
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
}

/* ───────── 搜尋 ───────── */

export interface FieldMatch {
  /** 命中欄位的中文名稱，例：說明、標籤、注意 */
  label: string;
  /** 命中欄位的文字（多值欄位只放命中的那一筆） */
  text: string;
}

export interface ItemHit {
  kind: 'item';
  dayId: string;
  dayNumber: number;
  date: string;
  dayTitle: string;
  item: ItineraryItem;
  /** 這個項目屬於哪個方案（Day 7 方案 A/B）；共用項目為 undefined */
  variantLabel?: string;
  /** 標題以外、第一個命中的欄位；標題已足以說明命中原因時為 null */
  matched: FieldMatch | null;
  score: number;
}

export interface PlaceHit {
  kind: 'place';
  place: Place;
  matched: FieldMatch | null;
  score: number;
}

export interface SearchResult {
  terms: string[];
  items: ItemHit[];
  places: PlaceHit[];
  /** 超過顯示上限而被截掉的筆數 */
  moreItems: number;
  morePlaces: number;
}

export interface SearchLimits {
  items?: number;
  places?: number;
}

interface Field {
  label: string;
  text: string;
  weight: number;
  isTitle?: boolean;
}

function nonEmpty(s: string | undefined): s is string {
  return typeof s === 'string' && s.trim().length > 0;
}

function itemFields(item: ItineraryItem): Field[] {
  const f: Field[] = [{ label: '標題', text: item.title, weight: 5, isTitle: true }];
  if (nonEmpty(item.location?.name)) f.push({ label: '地點', text: item.location.name, weight: 4 });
  if (nonEmpty(item.location?.nameJa)) f.push({ label: '日文名', text: item.location.nameJa, weight: 4 });
  for (const t of item.tags ?? []) if (nonEmpty(t)) f.push({ label: '標籤', text: t, weight: 3 });
  if (nonEmpty(item.transport?.line)) f.push({ label: '路線', text: item.transport.line, weight: 2 });
  if (nonEmpty(item.description)) f.push({ label: '說明', text: item.description, weight: 2 });
  for (const t of item.tips ?? []) if (nonEmpty(t)) f.push({ label: '提醒', text: t, weight: 1 });
  // alerts（例如媽媽不吃生食）也納入，搜「生食」才找得到所有要留意的餐點
  for (const t of item.alerts ?? []) if (nonEmpty(t)) f.push({ label: '注意', text: t, weight: 1 });
  return f;
}

function placeFields(place: Place): Field[] {
  const f: Field[] = [{ label: '名稱', text: place.name, weight: 5, isTitle: true }];
  if (nonEmpty(place.nameJa)) f.push({ label: '日文名', text: place.nameJa, weight: 4 });
  if (nonEmpty(place.summary)) f.push({ label: '簡介', text: place.summary, weight: 2 });
  for (const t of place.tags ?? []) if (nonEmpty(t)) f.push({ label: '標籤', text: t, weight: 3 });
  return f;
}

interface Scored {
  score: number;
  matched: FieldMatch | null;
}

/** 所有關鍵字都要在某個欄位命中（AND）；回傳 null 代表不符合 */
function scoreFields(fields: Field[], terms: string[]): Scored | null {
  const folded = fields.map((f) => fold(f.text).text);
  let score = 0;
  for (const term of terms) {
    let best = 0;
    for (let i = 0; i < folded.length; i++) {
      if (folded[i].includes(term)) best = Math.max(best, fields[i].weight);
    }
    if (best === 0) return null;
    score += best;
  }
  // 標題以外命中最多關鍵字的欄位（同分取欄位順序較前者），標題已含全部關鍵字就不用補充說明
  let matched: FieldMatch | null = null;
  const titleIdx = fields.findIndex((f) => f.isTitle);
  const titleHitsAll = titleIdx >= 0 && terms.every((t) => folded[titleIdx].includes(t));
  if (!titleHitsAll) {
    let bestCount = 0;
    for (let i = 0; i < folded.length; i++) {
      if (fields[i].isTitle) continue;
      const count = terms.filter((t) => folded[i].includes(t)).length;
      if (count > bestCount) {
        bestCount = count;
        matched = { label: fields[i].label, text: fields[i].text };
      }
    }
  }
  return { score, matched };
}

/**
 * 搜尋全部日子的行程項目與景點資料庫。
 * 行程依日期、項目順序排列（旅行手帳習慣）；景點依相關度（標題命中優先）。
 */
export function searchAll(query: string, days: DayPlan[], places: Place[], limits: SearchLimits = {}): SearchResult {
  const terms = parseTerms(query);
  const result: SearchResult = { terms, items: [], places: [], moreItems: 0, morePlaces: 0 };
  if (terms.length === 0) return result;
  const maxItems = limits.items ?? 60;
  const maxPlaces = limits.places ?? 30;

  const itemHits: ItemHit[] = [];
  for (const day of days) {
    for (const item of day.items) {
      const scored = scoreFields(itemFields(item), terms);
      if (!scored) continue;
      itemHits.push({
        kind: 'item',
        dayId: day.id,
        dayNumber: day.dayNumber,
        date: day.date,
        dayTitle: day.title,
        item,
        variantLabel: item.variant ? day.variants?.find((v) => v.id === item.variant)?.label : undefined,
        matched: scored.matched,
        score: scored.score,
      });
    }
  }

  const placeHits: PlaceHit[] = [];
  for (const place of places) {
    const scored = scoreFields(placeFields(place), terms);
    if (scored) placeHits.push({ kind: 'place', place, matched: scored.matched, score: scored.score });
  }
  // Array.prototype.sort 是穩定排序：同分維持資料庫原本順序
  placeHits.sort((a, b) => b.score - a.score);

  result.items = itemHits.slice(0, maxItems);
  result.moreItems = Math.max(0, itemHits.length - maxItems);
  result.places = placeHits.slice(0, maxPlaces);
  result.morePlaces = Math.max(0, placeHits.length - maxPlaces);
  return result;
}

/* ───────── 空字串時的快捷建議 ───────── */

/** 有 alerts 的項目（例如媽媽不吃生食），依日期順序 */
export function itemsWithAlerts(days: DayPlan[], limit = 8): Array<{ day: DayPlan; item: ItineraryItem }> {
  const out: Array<{ day: DayPlan; item: ItineraryItem }> = [];
  for (const day of days) {
    for (const item of day.items) {
      if (item.alerts && item.alerts.some(nonEmpty)) out.push({ day, item });
      if (out.length >= limit) return out;
    }
  }
  return out;
}

export function dayForDate(days: DayPlan[], date: string): DayPlan | undefined {
  return days.find((d) => d.date === date);
}
