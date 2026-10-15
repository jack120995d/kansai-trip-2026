import type { Expense, Reminder } from '@/types';

// 兩支手機之間的資料合併：以 id 對齊，updatedAt 較新者勝；刪除以墓碑（deleted:true）同步

export interface MergeStats {
  added: number;
  updated: number;
  deleted: number;
  unchanged: number;
}

export function mergeExpenses(local: Expense[], incoming: Expense[]): { merged: Expense[]; stats: MergeStats } {
  const byId = new Map(local.map((e) => [e.id, e]));
  const stats: MergeStats = { added: 0, updated: 0, deleted: 0, unchanged: 0 };

  for (const inc of incoming) {
    const cur = byId.get(inc.id);
    if (!cur) {
      byId.set(inc.id, inc);
      if (!inc.deleted) stats.added++;
      continue;
    }
    if (inc.updatedAt > cur.updatedAt) {
      byId.set(inc.id, inc);
      if (inc.deleted && !cur.deleted) stats.deleted++;
      else stats.updated++;
    } else {
      stats.unchanged++;
    }
  }

  const merged = [...byId.values()].sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1));
  return { merged, stats };
}

/** 待辦勾選：任一支手機勾了就算完成 */
export function mergeReminderDone(local: Reminder[], incoming: { id: string; done: boolean }[]): Reminder[] {
  const done = new Map(incoming.map((r) => [r.id, r.done]));
  return local.map((r) => (done.get(r.id) && !r.done ? { ...r, done: true } : r));
}
