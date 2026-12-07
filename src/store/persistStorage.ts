import type { StateStorage } from 'zustand/middleware';

// zustand persist 用的儲存層：寫入失敗（容量滿、私密模式）不讓 App 崩潰，改通知 UI

type Listener = (message: string) => void;
const listeners = new Set<Listener>();
let lastErrorAt = 0;

export function onPersistError(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(message: string) {
  // 同類錯誤 10 秒內只通知一次
  if (Date.now() - lastErrorAt < 10000) return;
  lastErrorAt = Date.now();
  listeners.forEach((fn) => fn(message));
}

let committed: { name: string; value: string } | undefined;

export function withDurableWrite(name: string, value: string, publish: () => void) {
  window.localStorage.setItem(name, value);
  committed = { name, value };
  try {
    publish();
  } finally {
    committed = undefined;
  }
}

export const safeStateStorage: StateStorage = {
  getItem(name) {
    try {
      const raw = window.localStorage.getItem(name);
      if (!raw) return raw;
      const record = JSON.parse(raw);
      return record?.state && record.version === undefined
        ? JSON.stringify({ ...record, version: 0 })
        : raw;
    } catch {
      emit('瀏覽器不允許儲存資料，這次的修改關掉頁面後會消失');
      return null;
    }
  },
  setItem(name, value) {
    if (committed?.name === name && committed.value === value) return;
    try {
      window.localStorage.setItem(name, value);
    } catch (e) {
      const full = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22);
      emit(full ? '手機儲存空間不足，資料沒有存到。請匯出備份後清掉舊資料' : '資料儲存失敗，請匯出備份');
    }
  },
  removeItem(name) {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  },
};
