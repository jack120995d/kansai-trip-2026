import { ChevronRight } from 'lucide-react';
import { formatJPY, formatTWD } from '@/lib/money';
import { useUI } from '@/store/useUI';
import { CardButton, ProgressBar, SectionHeader } from '@/ui';
import { useSpending } from './useSpending';
import { cx } from './util';
import s from './dashboard.module.css';

const RATE_SOURCE_LABEL = { manual: '手動設定', live: '即時匯率', fallback: '預設值，尚未取得即時匯率' } as const;

/** 預算一覽：整張卡片點下去到記帳頁 */
export function BudgetCard() {
  const go = useUI((st) => st.go);
  const sp = useSpending();
  // 預算不含購物：剩餘以計入預算的花費計算
  const left = sp.budgetTWD - sp.budgetUsedTWD;
  const pct = Math.round(sp.ratio * 100);

  return (
    <section className={s.section} id="dash-budget" aria-labelledby="dash-budget-title">
      <SectionHeader eyebrow="預算一覽" id="dash-budget-title" title="花了多少" />
      <CardButton className={s.budget} onClick={() => go('money')} aria-label="花費與預算，點一下到記帳頁看明細">
        <span className={s.budgetTop}>
          <span>
            <span className={s.budgetLabel}>已花費（{sp.count} 筆）</span>
            <span className={cx('num', s.budgetSpent)}>{formatTWD(sp.spentTWD)}</span>
          </span>
          <span className={s.budgetCap}>
            <span className={s.budgetLabel}>三人預算</span>
            <span className={cx('num', s.budgetTotal)}>{formatTWD(sp.budgetTWD)}</span>
          </span>
        </span>
        <ProgressBar value={sp.ratio} label="預算使用比例" />
        <span className={s.budgetMeta}>
          <span className="num">預算已用 {pct}%（不含購物）</span>
          <span className={cx('num', left < 0 && s.budgetOver)}>{left >= 0 ? `還剩 ${formatTWD(left)}` : `超支 ${formatTWD(-left)}`}</span>
        </span>
        <span className={s.budgetEst}>
          <span>行程估算總額</span>
          <span className="num">
            {formatJPY(sp.estimateJPY)}（約 {formatTWD(sp.estimateTWD)}）
          </span>
        </span>
        <span className={s.budgetFoot}>
          <span>
            匯率 1 JPY = <span className="num">{Math.round(sp.rate.rate * 10000) / 10000}</span> TWD（{RATE_SOURCE_LABEL[sp.rate.source]}）
          </span>
          <span className={s.budgetGo}>
            看明細
            <ChevronRight aria-hidden="true" />
          </span>
        </span>
      </CardButton>
    </section>
  );
}
