import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DayPlan, Expense, ItineraryItem, RateCache, Reminder, Settings } from '@/types';
import { SEED_DAYS } from '@/data/itinerary';
import { SEED_REMINDERS } from '@/data/reminders';
import { DEFAULT_SETTINGS, TRAVELER_IDS } from '@/data/trip';
import { uid } from '@/lib/id';
import { mergeExpenses, mergeReminderDone, type MergeStats } from '@/lib/sync';
import type { ExportBundle } from './schema';
import { daySignature, earlierSixDayItemIds, legacyDaySignatures, legacyItemIds, legacyReminderIds } from './legacySeeds';
import { safeStateStorage, withDurableWrite } from './persistStorage';

export const STORE_KEY = 'kansai-trip-state';
const STORE_VERSION = 4;
const ITINERARY_REVISION = 4;
const partialize = (s: TripState): PersistedState => ({
  days: s.days,
  daysUpdatedAt: s.daysUpdatedAt,
  legacyItinerary: s.legacyItinerary,
  previousItinerary: s.previousItinerary,
  variantByDay: s.variantByDay,
  expenses: s.expenses,
  reminders: s.reminders,
  favorites: s.favorites,
  settings: s.settings,
  rateCache: s.rateCache,
  deviceId: s.deviceId,
});

export interface PersistedState {
  days: DayPlan[];
  /** 行程最後修改時間：匯入時判斷哪邊比較新 */
  daysUpdatedAt: number;
  legacyItinerary?: { days: DayPlan[]; variantByDay: Record<string, string> };
  previousItinerary?: { days: DayPlan[]; variantByDay: Record<string, string> };
  /** 有二選一方案的日子目前選哪個 */
  variantByDay: Record<string, string>;
  expenses: Expense[];
  reminders: Reminder[];
  favorites: string[];
  settings: Settings;
  rateCache: RateCache | null;
  deviceId: string;
}

export type NewExpense = Omit<Expense, 'id' | 'createdAt' | 'updatedAt' | 'device' | 'deleted'>;
export type NewItem = Omit<ItineraryItem, 'id'>;

export interface ImportOptions {
  includeItinerary: boolean;
}

export interface ImportResult {
  ok: boolean;
  error?: string;
  expenses?: MergeStats;
  itineraryReplaced?: boolean;
  remindersMerged?: number;
}

export interface TripActions {
  // 行程
  updateDay(dayId: string, patch: Partial<Pick<DayPlan, 'title' | 'summary' | 'notes'>>): void;
  addItem(dayId: string, item: NewItem, index?: number): string;
  /** 復原刪除：保留原本的 id 放回原位置 */
  restoreItem(dayId: string, item: ItineraryItem, index: number): void;
  updateItem(dayId: string, itemId: string, patch: Partial<ItineraryItem>): void;
  removeItem(dayId: string, itemId: string): void;
  moveItem(dayId: string, itemId: string, toIndex: number): void;
  reorderItems(dayId: string, orderedIds: string[]): void;
  toggleItemDone(dayId: string, itemId: string): void;
  setVariant(dayId: string, variantId: string): void;
  resetItinerary(): void;
  // 支出
  addExpense(e: NewExpense): string;
  updateExpense(id: string, patch: Partial<NewExpense>): void;
  deleteExpense(id: string): void;
  restoreExpense(id: string): void;
  // 待辦
  toggleReminder(id: string): void;
  addReminder(r: Omit<Reminder, 'id' | 'done'>): string;
  removeReminder(id: string): void;
  // 收藏
  toggleFavorite(placeId: string): void;
  // 設定
  updateSettings(patch: Partial<Settings>): void;
  setRateCache(rc: RateCache): void;
  // 同步
  buildExport(): ExportBundle;
  /** 非同步：驗證用的 zod schema 只在匯入時才載入，不放進首頁的程式包 */
  importBundle(raw: unknown, opts: ImportOptions): Promise<ImportResult>;
  resetAll(): void;
}

export type TripState = PersistedState & TripActions;

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function initialState(): PersistedState {
  return {
    days: clone(SEED_DAYS),
    daysUpdatedAt: 0,
    legacyItinerary: undefined,
    previousItinerary: undefined,
    variantByDay: {},
    expenses: [],
    reminders: clone(SEED_REMINDERS),
    favorites: [],
    settings: clone(DEFAULT_SETTINGS),
    rateCache: null,
    deviceId: uid('dev'),
  };
}

function applyFinalPlan(priorDays: DayPlan[]): DayPlan[] {
  return clone(SEED_DAYS).map((day) => {
    const previous = priorDays.find((entry) => entry.date === day.date);
    if (!previous) return day;
    const currentIds = new Set(day.items.map((item) => item.id));
    const customItems = previous.items.filter((item) =>
      !legacyItemIds.has(item.id) && !earlierSixDayItemIds.has(item.id) && !currentIds.has(item.id));
    for (const item of customItems) {
      const time = item.time;
      const next = time ? day.items.findIndex((candidate) => candidate.time && candidate.time > time) : -1;
      day.items.splice(next < 0 ? day.items.length : next, 0, { ...item, variant: undefined });
    }
    return day;
  });
}

export function migrateLegacyTrip(persisted: unknown, version = 1): PersistedState {
  const base = initialState();
  const p = (persisted ?? {}) as Partial<PersistedState>;
  const priorDays = Array.isArray(p.days) ? p.days : [];
  const priorVariants = p.variantByDay ?? {};
  const archive = priorDays.length && (
    p.daysUpdatedAt || Object.keys(priorVariants).length ||
    (version < 2 && priorDays.some((day) => legacyDaySignatures[day.id] !== daySignature(day)))
  ) ? { days: priorDays, variantByDay: priorVariants } : undefined;
  const oldReminders = Array.isArray(p.reminders) ? p.reminders : [];
  const remindersById = new Map(oldReminders.map((r) => [r.id, r]));
  return {
    ...base,
    ...p,
    settings: { ...base.settings, ...(p.settings ?? {}) },
    days: applyFinalPlan(priorDays),
    variantByDay: {},
    legacyItinerary: p.legacyItinerary ?? (version < 2 ? archive : undefined),
    previousItinerary: p.previousItinerary ?? (version >= 2 ? archive : undefined),
    expenses: Array.isArray(p.expenses) ? p.expenses : [],
    reminders: [
      ...base.reminders
        .filter((r) => !Array.isArray(p.reminders) || !legacyReminderIds.has(r.id) || remindersById.has(r.id))
        .map((r) => ({ ...r, done: remindersById.get(r.id)?.done ?? r.done })),
      ...oldReminders.filter((r) => !legacyReminderIds.has(r.id) && !base.reminders.some((seed) => seed.id === r.id)),
    ],
  };
}

function mapDay(days: DayPlan[], dayId: string, fn: (d: DayPlan) => DayPlan): DayPlan[] {
  return days.map((d) => (d.id === dayId ? fn(d) : d));
}

export const useTripStore = create<TripState>()(
  persist(
    (set, get) => {
      // Commit to disk first, so a failed write never changes the visible ledger.
      function commit(patch: Partial<PersistedState>) {
        const state = partialize({ ...get(), ...patch });
        withDurableWrite(STORE_KEY, JSON.stringify({ state, version: STORE_VERSION }), () => set(patch));
      }
      return {
      ...initialState(),

      updateDay(dayId, patch) {
        set((s) => ({ days: mapDay(s.days, dayId, (d) => ({ ...d, ...patch })), daysUpdatedAt: Date.now() }));
      },

      addItem(dayId, item, index) {
        const id = uid('it');
        set((s) => ({
          days: mapDay(s.days, dayId, (d) => {
            const items = [...d.items];
            const at = index == null ? items.length : Math.max(0, Math.min(index, items.length));
            items.splice(at, 0, { ...item, id });
            return { ...d, items };
          }),
          daysUpdatedAt: Date.now(),
        }));
        return id;
      },

      restoreItem(dayId, item, index) {
        set((s) => ({
          days: mapDay(s.days, dayId, (d) => {
            if (d.items.some((it) => it.id === item.id)) return d;
            const items = [...d.items];
            items.splice(Math.max(0, Math.min(index, items.length)), 0, item);
            return { ...d, items };
          }),
          daysUpdatedAt: Date.now(),
        }));
      },

      updateItem(dayId, itemId, patch) {
        set((s) => ({
          days: mapDay(s.days, dayId, (d) => ({
            ...d,
            items: d.items.map((it) => (it.id === itemId ? { ...it, ...patch, id: it.id } : it)),
          })),
          daysUpdatedAt: Date.now(),
        }));
      },

      removeItem(dayId, itemId) {
        set((s) => ({
          days: mapDay(s.days, dayId, (d) => ({ ...d, items: d.items.filter((it) => it.id !== itemId) })),
          daysUpdatedAt: Date.now(),
        }));
      },

      moveItem(dayId, itemId, toIndex) {
        set((s) => ({
          days: mapDay(s.days, dayId, (d) => {
            const from = d.items.findIndex((it) => it.id === itemId);
            if (from < 0) return d;
            const items = [...d.items];
            const [moved] = items.splice(from, 1);
            items.splice(Math.max(0, Math.min(toIndex, items.length)), 0, moved);
            return { ...d, items };
          }),
          daysUpdatedAt: Date.now(),
        }));
      },

      reorderItems(dayId, orderedIds) {
        set((s) => ({
          days: mapDay(s.days, dayId, (d) => {
            const byId = new Map(d.items.map((it) => [it.id, it]));
            const ordered = orderedIds.map((id) => byId.get(id)).filter((x): x is ItineraryItem => !!x);
            // 沒列到的項目接在後面，避免資料遺失
            const rest = d.items.filter((it) => !orderedIds.includes(it.id));
            return { ...d, items: [...ordered, ...rest] };
          }),
          daysUpdatedAt: Date.now(),
        }));
      },

      toggleItemDone(dayId, itemId) {
        set((s) => ({
          days: mapDay(s.days, dayId, (d) => ({
            ...d,
            items: d.items.map((it) => (it.id === itemId ? { ...it, done: !it.done } : it)),
          })),
          daysUpdatedAt: Date.now(),
        }));
      },

      setVariant(dayId, variantId) {
        set((s) => ({ variantByDay: { ...s.variantByDay, [dayId]: variantId } }));
      },

      resetItinerary() {
        set({ days: clone(SEED_DAYS), daysUpdatedAt: Date.now(), variantByDay: {} });
      },

      addExpense(e) {
        const now = Date.now();
        const id = uid('ex');
        commit({ expenses: [...get().expenses, { ...e, splitAmong: e.splitAmong?.length ? e.splitAmong : TRAVELER_IDS, id, createdAt: now, updatedAt: now, device: get().deviceId }] });
        return id;
      },

      updateExpense(id, patch) {
        commit({
          expenses: get().expenses.map((x) => (x.id === id ? { ...x, ...patch, id: x.id, updatedAt: Date.now() } : x)),
        });
      },

      deleteExpense(id) {
        commit({
          expenses: get().expenses.map((x) => (x.id === id ? { ...x, deleted: true, updatedAt: Date.now() } : x)),
        });
      },

      restoreExpense(id) {
        commit({
          expenses: get().expenses.map((x) => (x.id === id ? { ...x, deleted: false, updatedAt: Date.now() } : x)),
        });
      },

      toggleReminder(id) {
        set((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, done: !r.done } : r)) }));
      },

      addReminder(r) {
        const id = uid('rm');
        set((s) => ({ reminders: [...s.reminders, { ...r, id, done: false }] }));
        return id;
      },

      removeReminder(id) {
        set((s) => ({ reminders: s.reminders.filter((r) => r.id !== id) }));
      },

      toggleFavorite(placeId) {
        set((s) => ({
          favorites: s.favorites.includes(placeId) ? s.favorites.filter((f) => f !== placeId) : [...s.favorites, placeId],
        }));
      },

      updateSettings(patch) {
        set((s) => ({ settings: { ...s.settings, ...patch } }));
      },

      setRateCache(rc) {
        set({ rateCache: rc });
      },

      buildExport() {
        const s = get();
        return {
          app: 'kansai-winter-trip',
          schema: 1,
          exportedAt: Date.now(),
          device: { id: s.deviceId, owner: s.settings.deviceOwner },
          expenses: s.expenses,
          reminders: s.reminders.map((r) => ({ id: r.id, done: r.done })),
          days: s.days,
          daysUpdatedAt: s.daysUpdatedAt,
          itineraryRevision: ITINERARY_REVISION,
          variantByDay: s.variantByDay,
          legacyItinerary: s.legacyItinerary,
          previousItinerary: s.previousItinerary,
        };
      },

      async importBundle(raw, opts) {
        let exportBundleSchema: typeof import('./schema').exportBundleSchema;
        try {
          ({ exportBundleSchema } = await import('./schema'));
        } catch {
          return { ok: false, error: '匯入元件載入失敗，請確認網路連線後再試一次' };
        }
        const parsed = exportBundleSchema.safeParse(raw);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          return { ok: false, error: `檔案格式不符（${issue?.path.join('.') || 'root'}：${issue?.message ?? '未知錯誤'}）` };
        }
        const b = parsed.data;
        const s = get();
        if (b.device.id === s.deviceId) {
          return { ok: false, error: '這是本機自己匯出的檔案，請匯入另一支手機的檔案' };
        }
        const { merged, stats } = mergeExpenses(s.expenses, b.expenses as Expense[]);
        const reminders = b.reminders ? mergeReminderDone(s.reminders, b.reminders) : s.reminders;
        const remindersMerged = reminders.filter((r, i) => r.done !== s.reminders[i]?.done).length;
        let itineraryReplaced = false;
        const patch: Partial<PersistedState> = { expenses: merged, reminders };
        if (b.legacyItinerary && !s.legacyItinerary) patch.legacyItinerary = b.legacyItinerary as unknown as PersistedState['legacyItinerary'];
        if (b.previousItinerary && !s.previousItinerary) patch.previousItinerary = b.previousItinerary as unknown as PersistedState['previousItinerary'];
        if (opts.includeItinerary && b.days && (b.daysUpdatedAt ?? 0) > s.daysUpdatedAt) {
          const importedDays = b.days as unknown as DayPlan[];
          if (b.itineraryRevision === ITINERARY_REVISION) {
            patch.days = importedDays;
            patch.variantByDay = b.variantByDay ?? {};
          } else {
            patch.days = applyFinalPlan(importedDays);
            patch.variantByDay = {};
            patch.previousItinerary ??= s.previousItinerary ?? { days: importedDays, variantByDay: b.variantByDay ?? {} };
          }
          patch.daysUpdatedAt = b.daysUpdatedAt;
          itineraryReplaced = true;
        }
        try {
          commit(patch);
        } catch {
          return { ok: false, error: '匯入未儲存，請確認手機儲存空間後重試' };
        }
        return { ok: true, expenses: stats, itineraryReplaced, remindersMerged };
      },

      resetAll() {
        const deviceId = get().deviceId;
        set({ ...initialState(), deviceId });
      },
      };
    },
    {
      name: STORE_KEY,
      version: STORE_VERSION,
      storage: createJSONStorage(() => safeStateStorage),
      partialize,
      migrate: (persisted, version) => {
        if (version >= STORE_VERSION) throw new Error('Unsupported trip storage version');
        return migrateLegacyTrip(persisted, version);
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PersistedState>;
        return {
          ...current,
          ...p,
          settings: { ...current.settings, ...(p.settings ?? {}) },
          days: Array.isArray(p.days) && p.days.length ? p.days : current.days,
          expenses: Array.isArray(p.expenses) ? p.expenses : current.expenses,
          reminders: Array.isArray(p.reminders) ? p.reminders : current.reminders,
          favorites: Array.isArray(p.favorites) ? p.favorites : current.favorites,
        };
      },
    },
  ),
);
