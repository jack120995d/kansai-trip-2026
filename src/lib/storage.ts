// localStorage 安全包裝：私密視窗、沙盒或容量滿時都不拋例外

let warned = false;

function store(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = '__probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    if (!warned) {
      warned = true;
      console.warn('localStorage unavailable; data will not persist');
    }
    return null;
  }
}

export function storageAvailable(): boolean {
  return store() !== null;
}

export function readJSON<T>(key: string): T | null {
  try {
    const raw = store()?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    const s = store();
    if (!s) return false;
    s.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    store()?.removeItem(key);
  } catch {
    /* ignore */
  }
}

interface CacheEntry<T> {
  v: T;
  at: number;
}

/** 讀取帶時效的快取；過期回傳 stale=true 但仍給值，讓離線時有東西可顯示 */
export function readCache<T>(key: string, ttlMs: number): { value: T; stale: boolean; at: number } | null {
  const e = readJSON<CacheEntry<T>>(`cache:${key}`);
  if (!e) return null;
  return { value: e.v, at: e.at, stale: Date.now() - e.at > ttlMs };
}

export function writeCache<T>(key: string, value: T): void {
  writeJSON(`cache:${key}`, { v: value, at: Date.now() } satisfies CacheEntry<T>);
}
