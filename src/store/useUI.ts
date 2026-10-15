import { create } from 'zustand';
import type { TabId } from '@/types';
import { SEED_DAYS } from '@/data/itinerary';
import { tokyoDate } from '@/lib/date';
import { uid } from '@/lib/id';

// 非持久化的介面狀態：目前分頁、跨分頁跳轉意圖、全域面板、Toast

export const TABS: TabId[] = ['home', 'plan', 'map', 'explore', 'money'];

export interface Focus {
  dayId?: string;
  itemId?: string;
  placeId?: string;
}

export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
  id: string;
  message: string;
  tone: ToastTone;
  action?: { label: string; run: () => void };
}

interface UIState {
  tab: TabId;
  /** 行程、地圖共用的「目前選的日子」 */
  selectedDayId: string;
  /** 跳到某分頁時想聚焦的項目；目標頁讀完後呼叫 clearFocus */
  focus: Focus | null;
  searchOpen: boolean;
  settingsOpen: boolean;
  toasts: Toast[];
  go(tab: TabId, focus?: Focus): void;
  syncFromHash(): void;
  selectDay(dayId: string): void;
  clearFocus(): void;
  setSearchOpen(open: boolean): void;
  setSettingsOpen(open: boolean): void;
  toast(message: string, tone?: ToastTone, action?: Toast['action']): void;
  dismissToast(id: string): void;
}

function tabFromHash(): TabId {
  try {
    const h = window.location.hash.replace('#', '') as TabId;
    return TABS.includes(h) ? h : 'home';
  } catch {
    return 'home';
  }
}

function defaultDayId(): string {
  const today = tokyoDate();
  return SEED_DAYS.find((d) => d.date === today)?.id ?? SEED_DAYS[0].id;
}

export const useUI = create<UIState>()((set, get) => ({
  tab: tabFromHash(),
  selectedDayId: defaultDayId(),
  focus: null,
  searchOpen: false,
  settingsOpen: false,
  toasts: [],

  go(tab, focus) {
    const patch: Partial<UIState> = { tab, focus: focus ?? null, searchOpen: false };
    if (focus?.dayId) patch.selectedDayId = focus.dayId;
    set(patch);
    try {
      if (window.location.hash !== `#${tab}`) window.history.pushState(null, '', `#${tab}`);
    } catch {
      /* 沙盒環境可能不允許改網址，分頁狀態仍以 store 為準 */
    }
    window.scrollTo({ top: 0 });
  },

  syncFromHash() {
    const tab = tabFromHash();
    if (tab !== get().tab) set({ tab });
  },

  selectDay(dayId) {
    set({ selectedDayId: dayId });
  },

  clearFocus() {
    set({ focus: null });
  },

  setSearchOpen(open) {
    set({ searchOpen: open });
  },

  setSettingsOpen(open) {
    set({ settingsOpen: open });
  },

  toast(message, tone = 'info', action) {
    const id = uid('t');
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, tone, action }] }));
    setTimeout(() => get().dismissToast(id), action ? 6000 : 3500);
  },

  dismissToast(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
}));
