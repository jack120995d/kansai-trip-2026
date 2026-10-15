// 資料同步的檔案處理：檔名、貼上文字解析、分享／下載／複製。
// 純函式（exportFilename、parseImportText）有單元測試；其餘依賴瀏覽器 API，呼叫時才會用到。

function p2(n: number): string {
  return String(n).padStart(2, '0');
}

/** kansai-trip-<owner>-<YYYYMMDD-HHmm>.json（裝置本地時間） */
export function exportFilename(owner: string, now: Date = new Date()): string {
  const stamp = `${now.getFullYear()}${p2(now.getMonth() + 1)}${p2(now.getDate())}-${p2(now.getHours())}${p2(now.getMinutes())}`;
  return `kansai-trip-${owner}-${stamp}.json`;
}

export type ParseResult = { ok: true; value: unknown } | { ok: false; error: string };

/**
 * 把使用者貼上或讀進來的文字轉成 JSON。
 * 從 LINE 之類複製時前後常夾帶說明文字，所以先照原樣解析，失敗再抓第一個 { 到最後一個 } 之間試一次。
 */
export function parseImportText(text: string): ParseResult {
  const trimmed = text.trim().replace(/^﻿/, '');
  if (!trimmed) return { ok: false, error: '沒有內容可以匯入，請先選擇檔案或貼上資料文字' };
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch (first) {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return { ok: true, value: JSON.parse(trimmed.slice(start, end + 1)) };
      } catch {
        /* 落到下面的錯誤訊息 */
      }
    }
    const reason = first instanceof Error ? first.message : '未知錯誤';
    return {
      ok: false,
      error: `這不是有效的資料檔（${reason}）。請確認內容是從另一支手機「匯出資料」得到的完整文字，沒有被截斷。`,
    };
  }
}

export type DeliverOutcome = 'shared' | 'cancelled' | 'downloaded' | 'failed';

/**
 * 交付匯出檔：能分享檔案就開系統分享（手機可直接傳 LINE），不行就下載。
 * 注意：navigator.share 需要使用者手勢，所以呼叫端要在點擊事件裡直接呼叫，中間不要有 await。
 */
export async function deliverFile(filename: string, json: string): Promise<DeliverOutcome> {
  let file: File | null = null;
  try {
    file = new File([json], filename, { type: 'application/json' });
  } catch {
    file = null;
  }

  if (file && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (e) {
      // 使用者自己關掉分享面板：不要再自動下載
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      /* 其他失敗（權限、不支援）改走下載 */
    }
  }

  try {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

/** 複製文字到剪貼簿；失敗時退回選取 textarea 內容 + execCommand，再失敗回傳 false 讓使用者手動複製 */
export async function copyText(text: string, fallbackEl?: HTMLTextAreaElement | null): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 沙盒或權限被擋，試下一招 */
  }
  if (fallbackEl) {
    try {
      fallbackEl.focus();
      fallbackEl.select();
      fallbackEl.setSelectionRange(0, text.length);
      if (document.execCommand('copy')) return true;
    } catch {
      /* 交給使用者手動複製 */
    }
  }
  return false;
}

/** 讀取使用者選的檔案內容；file.text() 不存在的舊瀏覽器改用 FileReader */
export function readFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsText(file);
  });
}

/** 匯入檔大小上限：記帳資料加行程通常不到 1MB，太大幾乎一定選錯檔 */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
