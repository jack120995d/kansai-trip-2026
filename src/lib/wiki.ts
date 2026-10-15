import { fetchJson } from './net';
import { readCache, writeCache } from './storage';

// 景點照片：日文維基百科條目摘要的縮圖（CC 授權，畫面上標註來源）

interface WikiSummary {
  title?: string;
  thumbnail?: { source: string; width: number; height: number };
  originalimage?: { source: string; width: number; height: number };
  content_urls?: { desktop?: { page?: string }; mobile?: { page?: string } };
}

export interface WikiPhoto {
  /** 依需求寬度挑選的標準尺寸縮圖 */
  src: string;
  /** API 原本給的縮圖（src 載入失敗時的退路） */
  fallbackSrc: string;
  pageUrl: string;
}

interface CachedPhoto {
  thumb: string;
  originalWidth: number;
  pageUrl: string;
}

/**
 * Wikimedia 只接受固定幾種縮圖寬度（2026-10 實測：640、800 會被拒絕），
 * 其他寬度一律回傳錯誤，所以只能從這張表挑。
 */
export const STANDARD_WIDTHS = [120, 250, 330, 500, 960, 1280] as const;

/** 挑不小於需求的最小標準寬度；不超過原圖寬度（不能放大） */
export function pickWidth(requested: number, originalWidth = Infinity): number | null {
  const usable = STANDARD_WIDTHS.filter((w) => w <= originalWidth);
  if (!usable.length) return null;
  return usable.find((w) => w >= requested) ?? usable[usable.length - 1];
}

/** 把縮圖網址換成指定寬度（Wikimedia 縮圖網址含 /NNNpx-）；不是縮圖網址就原樣回傳 */
export function resizeThumb(src: string, width: number | null): string {
  if (width == null || !/\/\d+px-/.test(src)) return src;
  return src.replace(/\/(\d+)px-/, `/${width}px-`);
}

const OK_TTL = 30 * 24 * 60 * 60 * 1000;
const MISS_TTL = 24 * 60 * 60 * 1000;
const inflight = new Map<string, Promise<CachedPhoto | null>>();

function toPhoto(c: CachedPhoto, width: number): WikiPhoto {
  return { src: resizeThumb(c.thumb, pickWidth(width, c.originalWidth)), fallbackSrc: c.thumb, pageUrl: c.pageUrl };
}

/** width：畫面上需要的實際像素寬（已乘裝置像素比） */
export async function getWikiPhoto(title: string, width = 500): Promise<WikiPhoto | null> {
  const key = `wiki2:${title}`;
  const cached = readCache<CachedPhoto | null>(key, OK_TTL);
  if (cached) {
    if (cached.value) return toPhoto(cached.value, width);
    // 之前查無照片：一天內不再重查
    if (Date.now() - cached.at < MISS_TTL) return null;
  }

  let running = inflight.get(key);
  if (!running) {
    running = fetchJson<WikiSummary>(`https://ja.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, { timeoutMs: 8000 })
      .then((s) => {
        const thumb = s.thumbnail?.source;
        const pageUrl = s.content_urls?.mobile?.page ?? s.content_urls?.desktop?.page ?? `https://ja.wikipedia.org/wiki/${encodeURIComponent(title)}`;
        const value: CachedPhoto | null = thumb ? { thumb, originalWidth: s.originalimage?.width ?? s.thumbnail?.width ?? 330, pageUrl } : null;
        writeCache(key, value);
        return value;
      })
      // 網路失敗：有舊快取就用舊的，否則當作沒有照片（不寫入快取，下次再試）
      .catch(() => cached?.value ?? null)
      .finally(() => inflight.delete(key));
    inflight.set(key, running);
  }
  const value = await running;
  return value ? toPhoto(value, width) : null;
}
