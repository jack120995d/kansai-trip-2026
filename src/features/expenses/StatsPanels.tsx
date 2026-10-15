import { useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { Expense, TravelerId } from '@/types';
import { TRAVELER_IDS } from '@/data/trip';
import { formatTWD } from '@/lib/money';
import { useTravelerName } from '@/store/selectors';
import { Badge, Card, EXPENSE_CATEGORY_META, Segmented, SectionHeader } from '@/ui';
import { byCategory, byDate, byPayer, computeSettlement } from './stats';
import s from './Expenses.module.css';

function pctText(p: number): string {
  if (p <= 0) return '0%';
  if (p < 0.01) return '<1%';
  return `${Math.round(p * 100)}%`;
}

function Bar({ ratio, color }: { ratio: number; color?: string }) {
  const w = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <div className={s.barTrack} aria-hidden="true">
      <div className={s.barFill} style={{ width: `${w}%`, ...(color ? { background: color } : null) }} />
    </div>
  );
}

type StatView = 'category' | 'date' | 'payer';

/** 統計：依類別／日期／付款人（切換顯示，避免頁面太長） */
export function StatsCard({ expenses, rate }: { expenses: Expense[]; rate: number }) {
  const [view, setView] = useState<StatView>('category');
  const nameOf = useTravelerName();
  const cats = useMemo(() => byCategory(expenses, rate), [expenses, rate]);
  const dates = useMemo(() => byDate(expenses, rate), [expenses, rate]);
  const payers = useMemo(() => byPayer(expenses, rate), [expenses, rate]);
  const maxDate = Math.max(1, ...dates.map((d) => d.twd));

  return (
    <section className={s.block} aria-label="支出統計">
      <SectionHeader eyebrow="Statistics" title="花在哪裡" />
      <Card className={s.statsCard}>
        <Segmented<StatView>
          label="統計方式"
          className={s.tallSeg}
          value={view}
          onChange={setView}
          options={[
            { value: 'category', label: '依類別' },
            { value: 'date', label: '依日期' },
            { value: 'payer', label: '依付款人' },
          ]}
        />

        {view === 'category' && (
          <div className={s.bars}>
            {cats.map((c) => {
              const { label, Icon } = EXPENSE_CATEGORY_META[c.category];
              return (
                <div key={c.category} className={s.barRow}>
                  <div className={s.barTop}>
                    <div className={s.barLabel}>
                      <Icon aria-hidden="true" />
                      <span>{label}</span>
                    </div>
                    <span className={`${s.barVal} num`}>{formatTWD(c.twd)}</span>
                    <span className={`${s.barPct} num`}>{pctText(c.pct)}</span>
                  </div>
                  <Bar ratio={c.pct} />
                </div>
              );
            })}
          </div>
        )}

        {view === 'date' && (
          <div className={s.bars}>
            {dates.map((d) => (
              <div key={d.key} className={s.barRow}>
                <div className={s.barTop}>
                  <div className={s.barLabel}>
                    <span>{d.label}</span>
                  </div>
                  <span className={`${s.barVal} ${d.twd === 0 ? s.zero : ''} num`}>{formatTWD(d.twd)}</span>
                  <span className={`${s.barPct} num`}>{d.count ? `${d.count} 筆` : '—'}</span>
                </div>
                <Bar ratio={d.twd / maxDate} />
              </div>
            ))}
          </div>
        )}

        {view === 'payer' && (
          <div className={s.bars}>
            {payers.map((p) => (
              <div key={p.payer} className={s.barRow}>
                <div className={s.barTop}>
                  <div className={s.barLabel}>
                    <span className={s.payerDot} style={{ background: `var(--traveler-${p.payer})` }} aria-hidden="true" />
                    <span>{nameOf(p.payer)}</span>
                  </div>
                  <span className={`${s.barVal} ${p.paidTWD === 0 ? s.zero : ''} num`}>{formatTWD(p.paidTWD)}</span>
                  <span className={`${s.barPct} num`}>{pctText(p.pct)}</span>
                </div>
                <Bar ratio={p.pct} color={`var(--traveler-${p.payer})`} />
              </div>
            ))}
            <p className={s.small}>這裡算的是「誰先付了多少錢」，誰該補給誰請看下面的分帳結算。</p>
          </div>
        )}
      </Card>
    </section>
  );
}

/** 分帳結算：依各筆的分攤者算每人應付 vs 實付，給最少筆數的轉帳建議 */
export function SettlementCard({ expenses, rate }: { expenses: Expense[]; rate: number }) {
  const nameOf = useTravelerName();
  const st = useMemo(() => computeSettlement(expenses, rate), [expenses, rate]);

  return (
    <section className={s.block} aria-label="分帳結算">
      <SectionHeader eyebrow="Settle up" title="分帳結算" />
      <Card className={s.block}>
        <div>
          {TRAVELER_IDS.map((id: TravelerId) => {
            const net = st.net[id];
            return (
              <div key={id} className={s.person}>
                <div className={s.personTop}>
                  <span className={s.personName}>
                    <span className={s.payerDot} style={{ background: `var(--traveler-${id})` }} aria-hidden="true" />
                    {nameOf(id)}
                  </span>
                  {net > 0 ? (
                    <Badge tone="moss">
                      <span className="num">應收 {formatTWD(net)}</span>
                    </Badge>
                  ) : net < 0 ? (
                    <Badge tone="maple">
                      <span className="num">應付 {formatTWD(-net)}</span>
                    </Badge>
                  ) : (
                    <Badge tone="neutral">剛好</Badge>
                  )}
                </div>
                <div className={`${s.small} num`}>
                  實付 {formatTWD(st.paid[id])}・應分攤 {formatTWD(st.owed[id])}
                </div>
              </div>
            );
          })}
        </div>

        {st.settled ? (
          <div className={s.settled} role="status">
            <Check aria-hidden="true" />
            已結清，沒有人需要轉帳
          </div>
        ) : (
          <div className={s.transfers}>
            {st.transfers.map((t) => (
              <div key={`${t.from}-${t.to}`} className={s.transfer}>
                <span className={s.transferWho}>
                  {nameOf(t.from)}
                  <ArrowRight aria-label="轉給" />
                  {nameOf(t.to)}
                </span>
                <span className={`${s.transferAmt} num`}>{formatTWD(t.amountTWD)}</span>
              </div>
            ))}
          </div>
        )}
        <p className={s.small}>以目前匯率換算成台幣，每筆依「誰要分攤」計算；日圓支出匯率變動時，這裡的數字也會跟著變。</p>
      </Card>
    </section>
  );
}
