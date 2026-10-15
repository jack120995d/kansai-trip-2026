import {
  BedDouble,
  Bus,
  CableCar,
  CarTaxiFront,
  Coffee,
  Flag,
  Footprints,
  Landmark,
  Plane,
  Ship,
  ShoppingBag,
  Sparkles,
  TrainFront,
  TramFront,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import type { ExpenseCategory, ItemKind, PlaceCategory, ReminderCategory, TransportMode } from '@/types';

export const KIND_META: Record<ItemKind, { label: string; Icon: LucideIcon }> = {
  flight: { label: '航班', Icon: Plane },
  transport: { label: '交通', Icon: TrainFront },
  sight: { label: '景點', Icon: Landmark },
  food: { label: '餐飲', Icon: UtensilsCrossed },
  shopping: { label: '購物', Icon: ShoppingBag },
  tour: { label: '跟團', Icon: Flag },
  hotel: { label: '住宿', Icon: BedDouble },
  rest: { label: '休息', Icon: Coffee },
  experience: { label: '體驗', Icon: Sparkles },
};

export const MODE_META: Record<TransportMode, { label: string; Icon: LucideIcon; color: string }> = {
  train: { label: '電車', Icon: TrainFront, color: 'var(--mode-train)' },
  subway: { label: '地鐵', Icon: TramFront, color: 'var(--mode-subway)' },
  walk: { label: '步行', Icon: Footprints, color: 'var(--mode-walk)' },
  taxi: { label: '計程車', Icon: CarTaxiFront, color: 'var(--mode-taxi)' },
  bus: { label: '公車', Icon: Bus, color: 'var(--mode-bus)' },
  tour: { label: '專車', Icon: Flag, color: 'var(--mode-tour)' },
  ropeway: { label: '纜車', Icon: CableCar, color: 'var(--mode-ropeway)' },
  boat: { label: '遊船', Icon: Ship, color: 'var(--mode-boat)' },
  flight: { label: '飛機', Icon: Plane, color: 'var(--mode-flight)' },
};

export const EXPENSE_CATEGORY_META: Record<ExpenseCategory, { label: string; Icon: LucideIcon }> = {
  food: { label: '餐飲', Icon: UtensilsCrossed },
  transport: { label: '交通', Icon: TrainFront },
  lodging: { label: '住宿', Icon: BedDouble },
  tickets: { label: '門票體驗', Icon: Landmark },
  shopping: { label: '購物', Icon: ShoppingBag },
  flight: { label: '機票', Icon: Plane },
  other: { label: '其他', Icon: Sparkles },
};

export const PLACE_CATEGORY_META: Record<PlaceCategory, { label: string; Icon: LucideIcon }> = {
  sight: { label: '景點', Icon: Landmark },
  food: { label: '美食', Icon: UtensilsCrossed },
  shopping: { label: '購物', Icon: ShoppingBag },
  experience: { label: '體驗', Icon: Sparkles },
};

export const REMINDER_CATEGORY_LABEL: Record<ReminderCategory, string> = {
  booking: '預約',
  document: '證件與網路',
  packing: '行李',
  money: '金錢',
  health: '保險與健康',
  onsite: '當地注意',
};

export const WALK_LEVEL_LABEL = { easy: '輕鬆', moderate: '適中', hard: '較累' } as const;
