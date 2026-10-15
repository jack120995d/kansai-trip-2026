import type { ItineraryItem, TransportLeg } from '@/types';
import { formatJPY, itemCostJPY, participantsOf } from '@/lib/money';
import type { Tone } from '@/ui';

// 行程項目顯示用的小工具（放在獨立檔，讓 ItemRow.tsx 只匯出元件、Vite 熱更新才完整）

export const BOOKING_META: Record<NonNullable<ItineraryItem['booking']>['status'], { label: string; tone: Tone }> = {
  booked: { label: '已預訂', tone: 'moss' },
  check: { label: '待確認', tone: 'gold' },
  todo: { label: '待預約', tone: 'maple' },
};

/** 票價單位：計程車是每車，其他是每人 */
export function fareLabel(leg: TransportLeg): string {
  if (leg.fareJPY == null) return '';
  return `${formatJPY(leg.fareJPY)}${leg.mode === 'taxi' ? '／車' : '／人'}`;
}

/** 費用估算的兩段文字：合計（日圓）與算式；免費或未估算回傳 null */
export function costBreakdown(item: ItineraryItem): { total: string; formula: string } | null {
  if (!item.costJPY) return null;
  const n = participantsOf(item).length;
  const formula =
    item.costBasis === 'group' ? '整團一筆' : n > 1 ? `${formatJPY(item.costJPY)}／人 × ${n} 人` : `${formatJPY(item.costJPY)}／人`;
  return { total: formatJPY(itemCostJPY(item)), formula };
}
