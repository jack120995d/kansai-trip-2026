import { useEffect } from 'react';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { onPersistError } from '@/store/persistStorage';
import { fetchJpyToTwd, RATE_TTL_MS } from '@/lib/rates';
import { useOnline } from '@/lib/hooks';

/** 把主題設定套到 <html data-theme>；system 時移除屬性交給 prefers-color-scheme */
export function useThemeEffect() {
  const theme = useTripStore((s) => s.settings.theme);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);
}

/** 瀏覽器上一頁／下一頁切換分頁 */
export function useHashSync() {
  const sync = useUI((s) => s.syncFromHash);
  useEffect(() => {
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, [sync]);
}

/** 儲存失敗時跳出提示 */
export function usePersistErrorToast() {
  useEffect(() => onPersistError((msg) => useUI.getState().toast(msg, 'error')), []);
}

/** 啟動時與恢復連線時更新匯率；快取 6 小時內不重抓 */
export function useRateRefresher() {
  const online = useOnline();
  useEffect(() => {
    if (!online) return;
    const { rateCache, setRateCache } = useTripStore.getState();
    if (rateCache && Date.now() - rateCache.fetchedAt < RATE_TTL_MS) return;
    const ctrl = new AbortController();
    fetchJpyToTwd(ctrl.signal)
      .then(setRateCache)
      .catch(() => {
        /* 沒抓到就沿用快取或預設值，記帳頁會標示來源 */
      });
    return () => ctrl.abort();
  }, [online]);
}
