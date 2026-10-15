import { describe, expect, it } from 'vitest';
import type { ItineraryItem, Reminder } from '@/types';
import {
  dueStatus,
  groupReminders,
  isCustomReminder,
  isFinalDay,
  isoLocalParts,
  itemsForTraveler,
  nowAndNext,
  pinnedReminders,
  reminderProgress,
  resolvePhase,
} from './logic';

const item = (id: string, time: string | undefined, extra: Partial<ItineraryItem> = {}): ItineraryItem => ({
  id,
  time,
  title: id,
  kind: 'sight',
  ...extra,
});

const rem = (id: string, extra: Partial<Reminder> = {}): Reminder => ({
  id,
  title: id,
  category: 'booking',
  priority: 'normal',
  done: false,
  ...extra,
});

describe('resolvePhase', () => {
  it('is before until the outbound flight takes off (Taipei 12/8 02:30)', () => {
    expect(resolvePhase(new Date('2026-10-15T12:00:00+09:00'))).toBe('before');
    // 日本時間 12/8 凌晨 03:00 = 台灣 02:00，還沒起飛
    expect(resolvePhase(new Date('2026-12-08T03:00:00+09:00'))).toBe('before');
  });

  it('is during from takeoff through 12/14 Japan time', () => {
    expect(resolvePhase(new Date('2026-12-08T02:31:00+08:00'))).toBe('during');
    expect(resolvePhase(new Date('2026-12-14T22:00:00+09:00'))).toBe('during');
  });

  it('is after once the Japan date passes 12/14', () => {
    expect(resolvePhase(new Date('2026-12-15T00:30:00+09:00'))).toBe('after');
    expect(resolvePhase(new Date('2027-01-02T12:00:00+09:00'))).toBe('after');
  });
});

describe('isoLocalParts', () => {
  it('keeps the wall-clock time written in the ISO string', () => {
    expect(isoLocalParts('2026-12-08T02:30:00+08:00')).toEqual({ date: '2026-12-08', time: '02:30' });
    expect(isoLocalParts('2026-12-08T06:00:00+09:00')).toEqual({ date: '2026-12-08', time: '06:00' });
    expect(isoLocalParts('2026-12-15T01:30:00+08:00')).toEqual({ date: '2026-12-15', time: '01:30' });
  });

  it('returns null for garbage', () => {
    expect(isoLocalParts('tomorrow')).toBeNull();
  });
});

describe('isFinalDay', () => {
  it('switches to the seconds display only inside the last 24 hours', () => {
    expect(isFinalDay(86400000)).toBe(false);
    expect(isFinalDay(86399999)).toBe(true);
    expect(isFinalDay(1000)).toBe(true);
    expect(isFinalDay(0)).toBe(false);
    expect(isFinalDay(-5)).toBe(false);
  });
});

describe('nowAndNext', () => {
  const items = [
    item('a', '09:00', { endTime: '10:00' }),
    item('b', '10:30'), // 沒有 endTime：到下一個項目開始
    item('c', '12:00', { endTime: '13:00' }),
    item('untimed', undefined),
  ];
  const min = (h: number, m = 0) => h * 60 + m;

  it('finds the in-progress item and the following one', () => {
    const r = nowAndNext(items, min(9, 30));
    expect(r.current?.id).toBe('a');
    expect(r.next?.id).toBe('b');
    expect(r.timedCount).toBe(3);
  });

  it('is between items when the current one has already ended', () => {
    const r = nowAndNext(items, min(10, 10));
    expect(r.current).toBeNull();
    expect(r.next?.id).toBe('b');
  });

  it('uses the next item start as the end when endTime is missing', () => {
    expect(nowAndNext(items, min(11, 59)).current?.id).toBe('b');
    expect(nowAndNext(items, min(12, 0)).current?.id).toBe('c');
  });

  it('shows the first item before the day starts and nothing after it ends', () => {
    expect(nowAndNext(items, min(6)).next?.id).toBe('a');
    const after = nowAndNext(items, min(20));
    expect(after.current).toBeNull();
    expect(after.next).toBeNull();
  });

  it('skips items already marked done', () => {
    const done = [item('a', '09:00', { endTime: '10:00', done: true }), item('b', '10:30')];
    const r = nowAndNext(done, min(9, 30));
    expect(r.current).toBeNull();
    expect(r.next?.id).toBe('b');
  });

  it('sorts by time rather than array order', () => {
    const r = nowAndNext([item('late', '15:00'), item('early', '08:00', { endTime: '09:00' })], min(8, 30));
    expect(r.current?.id).toBe('early');
    expect(r.next?.id).toBe('late');
  });

  it('handles days without timed items', () => {
    expect(nowAndNext([item('x', undefined)], min(12))).toEqual({ current: null, next: null, timedCount: 0 });
  });
});

describe('reminders', () => {
  const today = '2026-12-10';

  it('detects custom reminders by id prefix', () => {
    expect(isCustomReminder('rm-abc')).toBe(true);
    expect(isCustomReminder('r-vjw')).toBe(false);
  });

  it('classifies due dates', () => {
    expect(dueStatus({ due: undefined, done: false }, today)).toBe('none');
    expect(dueStatus({ due: '2026-12-10', done: false }, today)).toBe('today');
    expect(dueStatus({ due: '2026-12-09', done: false }, today)).toBe('overdue');
    expect(dueStatus({ due: '2026-12-09', done: true }, today)).toBe('none');
    expect(dueStatus({ due: '2026-12-11', done: false }, today)).toBe('upcoming');
  });

  it('pins only unfinished high-priority reminders before the trip', () => {
    const list = [
      rem('n1'),
      rem('h-nodue', { priority: 'high' }),
      rem('h-late', { priority: 'high', due: '2026-12-12' }),
      rem('h-early', { priority: 'high', due: '2026-12-09' }),
      rem('h-done', { priority: 'high', done: true }),
      rem('n-today', { due: today }),
    ];
    expect(pinnedReminders(list, today, false).map((r) => r.id)).toEqual(['h-early', 'h-late', 'h-nodue']);
  });

  it('puts reminders due today first during the trip, even normal priority', () => {
    const list = [
      rem('h-late', { priority: 'high', due: '2026-12-12' }),
      rem('n-today', { due: today }),
      rem('h-nodue', { priority: 'high' }),
      rem('h-today', { priority: 'high', due: today }),
    ];
    expect(pinnedReminders(list, today, true).map((r) => r.id)).toEqual(['n-today', 'h-today', 'h-late', 'h-nodue']);
  });

  it('groups by category in the given order and drops empty groups', () => {
    const list = [
      rem('a', { category: 'packing' }),
      rem('b', { category: 'booking' }),
      rem('c', { category: 'packing' }),
    ];
    const g = groupReminders(list, ['booking', 'document', 'packing']);
    expect(g.map((x) => x.category)).toEqual(['booking', 'packing']);
    expect(g[1].items.map((r) => r.id)).toEqual(['a', 'c']);
  });

  it('counts progress', () => {
    expect(reminderProgress([rem('a', { done: true }), rem('b'), rem('c', { done: true })])).toEqual({ done: 2, total: 3 });
    expect(reminderProgress([])).toEqual({ done: 0, total: 0 });
  });
});

describe('itemsForTraveler', () => {
  it('keeps shared items and only the owner\'s items on a split day', () => {
    const list = [
      item('all', '08:00'),
      item('couple', '10:00', { participants: ['me', 'wife'] }),
      item('mom', '10:00', { participants: ['mom'] }),
    ];
    expect(itemsForTraveler(list, 'me').map((i) => i.id)).toEqual(['all', 'couple']);
    expect(itemsForTraveler(list, 'wife').map((i) => i.id)).toEqual(['all', 'couple']);
    expect(itemsForTraveler(list, 'mom').map((i) => i.id)).toEqual(['all', 'mom']);
  });
});
