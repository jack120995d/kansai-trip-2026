import { lazy, Suspense } from 'react';
import { CalendarDays, Compass, House, Map as MapIcon, Search, Settings, Wallet, WifiOff, type LucideIcon } from 'lucide-react';
import type { TabId } from '@/types';
import { useUI } from '@/store/useUI';
import { useOnline } from '@/lib/hooks';
import { ErrorBoundary, IconButton, Toaster } from '@/ui';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { useHashSync, usePersistErrorToast, useRateRefresher, useThemeEffect } from './effects';
import { useOfflineStatus } from './pwa';
import s from './App.module.css';

// 首頁（總覽）直接載入；其他分頁與面板切過去才載入，縮小首次開啟的程式包。
// 地圖含 Leaflet、探索含景點資料庫，體積最大。
const ItineraryPage = lazy(() => import('@/features/itinerary/ItineraryPage').then((m) => ({ default: m.ItineraryPage })));
const MapPage = lazy(() => import('@/features/map/MapPage').then((m) => ({ default: m.MapPage })));
const DiscoverPage = lazy(() => import('@/features/discover/DiscoverPage').then((m) => ({ default: m.DiscoverPage })));
const ExpensesPage = lazy(() => import('@/features/expenses/ExpensesPage').then((m) => ({ default: m.ExpensesPage })));
const SearchSheet = lazy(() => import('@/features/itinerary/SearchSheet').then((m) => ({ default: m.SearchSheet })));
const SettingsSheet = lazy(() => import('@/features/settings/SettingsSheet').then((m) => ({ default: m.SettingsSheet })));

function PageFallback() {
  return <p style={{ padding: 16, color: 'var(--ink-3)' }}>載入中…</p>;
}

const NAV: { id: TabId; label: string; Icon: LucideIcon; sub: string }[] = [
  { id: 'home', label: '總覽', Icon: House, sub: '12/8–12/13・京都、宇治、大阪' },
  { id: 'plan', label: '行程', Icon: CalendarDays, sub: '每日行程' },
  { id: 'map', label: '地圖', Icon: MapIcon, sub: '地圖與導航' },
  { id: 'explore', label: '探索', Icon: Compass, sub: '景點・美食・購物' },
  { id: 'money', label: '記帳', Icon: Wallet, sub: '支出與預算' },
];

function Page({ tab }: { tab: TabId }) {
  switch (tab) {
    case 'home':
      return <DashboardPage />;
    case 'plan':
      return <ItineraryPage />;
    case 'map':
      return <MapPage />;
    case 'explore':
      return <DiscoverPage />;
    case 'money':
      return <ExpensesPage />;
  }
}

export function App() {
  useThemeEffect();
  useHashSync();
  usePersistErrorToast();
  useRateRefresher();

  const tab = useUI((st) => st.tab);
  const go = useUI((st) => st.go);
  const setSearchOpen = useUI((st) => st.setSearchOpen);
  const setSettingsOpen = useUI((st) => st.setSettingsOpen);
  const searchOpen = useUI((st) => st.searchOpen);
  const settingsOpen = useUI((st) => st.settingsOpen);
  const online = useOnline();
  const offlineStatus = useOfflineStatus();
  const current = NAV.find((n) => n.id === tab) ?? NAV[0];

  return (
    <div className={s.shell}>
      <header className={s.topbar}>
        <div className={s.topbarInner}>
          <div className={s.brand}>
            <span className={s.brandName}>關西冬旅</span>
            <span className={s.brandSub}>{current.sub}</span>
          </div>
          <IconButton label="搜尋行程與景點" icon={<Search />} onClick={() => setSearchOpen(true)} />
          <IconButton label="設定與資料同步" icon={<Settings />} onClick={() => setSettingsOpen(true)} />
        </div>
        {offlineStatus === 'failed' ? (
          <div className={s.offline} role="alert">
            <WifiOff aria-hidden="true" />
            離線快取未就緒。請在連線時重新開啟頁面。
          </div>
        ) : !online ? (
          <div className={s.offline} role="status">
            <WifiOff aria-hidden="true" />
            {offlineStatus === 'ready'
              ? '離線中 · 行程與記帳可用。圖磚與照片僅限已快取內容。'
              : '離線中 · 離線快取尚未就緒。'}
          </div>
        ) : offlineStatus !== 'disabled' ? (
          <div className={s.cacheStatus} role="status">
            {offlineStatus === 'ready' ? '離線就緒' : '準備離線快取…'}
          </div>
        ) : null}
      </header>

      <main className={[s.main, tab === 'map' && s.mainFull].filter(Boolean).join(' ')} id="main">
        <ErrorBoundary area={current.label} resetKey={tab}>
          <Suspense fallback={<PageFallback />}>
            <Page tab={tab} />
          </Suspense>
        </ErrorBoundary>
      </main>

      <nav className={s.nav} aria-label="主要分頁">
        <div className={s.navInner}>
          {NAV.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={[s.navBtn, id === tab && s.navBtnActive].filter(Boolean).join(' ')}
              aria-current={id === tab ? 'page' : undefined}
              onClick={() => go(id)}
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* 面板只在打開時才載入與掛載 */}
      {searchOpen && (
        <ErrorBoundary area="搜尋">
          <Suspense fallback={null}>
            <SearchSheet />
          </Suspense>
        </ErrorBoundary>
      )}
      {settingsOpen && (
        <ErrorBoundary area="設定">
          <Suspense fallback={null}>
            <SettingsSheet />
          </Suspense>
        </ErrorBoundary>
      )}
      <Toaster />
    </div>
  );
}
