import { useMemo, useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import type { Expense, ExpenseCategory, TravelerId } from '@/types';
import { TRIP } from '@/data/trip';
import { dateLabel } from '@/lib/date';
import { formatMoney, formatTWD } from '@/lib/money';
import { useTripStore } from '@/store/useTripStore';
import { useEffectiveRate, useExpenses, useTotalBudgetTWD, useTravelerName } from '@/store/selectors';
import { Badge, Button, Card, Chip, EXPENSE_CATEGORY_META, EmptyState, ProgressBar, SectionHeader } from '@/ui';
import { ExpenseSheet } from './ExpenseSheet';
import { QuickConvert } from './QuickConvert';
import { SettlementCard, StatsCard } from './StatsPanels';
import {
  NON_ITINERARY_CATEGORIES,
  byCategory,
  dateBucketKind,
  describeRate,
  estimatedTotalJPY,
  expenseTWD,
  filterExpenses,
  groupByDate,
  sharersOf,
  summarize,
  totalTWD,
  EXPENSE_TRAVELER_IDS,
} from './stats';
import s from './Expenses.module.css';

export function ExpensesPage() {
  const expenses = useExpenses();
  const eff = useEffectiveRate();
  const rate = eff.rate;
  const budget = useTotalBudgetTWD();
  const days = useTripStore((st) => st.days);
  const variantByDay = useTripStore((st) => st.variantByDay);

  const [sheet, setSheet] = useState<{ editing: Expense | null; nonce: number } | null>(null);
  const openSheet = (editing: Expense | null) => setSheet({ editing, nonce: Date.now() });

  const sum = useMemo(() => summarize(expenses, rate, budget), [expenses, rate, budget]);
  const rateInfo = describeRate(eff);

  const estJPY = useMemo(() => estimatedTotalJPY(days, variantByDay), [days, variantByDay]);
  const estTWD = estJPY * rate;
  const actualInItinerary = useMemo(() => totalTWD(expenses, rate, { exclude: NON_ITINERARY_CATEGORIES }), [expenses, rate]);
  const gap = actualInItinerary - estTWD;

  return (
    <div className={s.page}>
      <section className={s.block} aria-label="支出摘要">
        <Card className={s.summary}>
          <div className={s.sumHead}>
            <div>
              <div className={s.sumLabel}>已花費（換算台幣）</div>
              <div className={`${s.sumBig} num`}>{formatTWD(sum.totalTWD)}</div>
            </div>
            <div className={`${s.sumBudget} num`}>
              預算 {formatTWD(sum.budgetTWD)}
              <br />
              <span className={s.muted}>兩人合計</span>
            </div>
          </div>

          <ProgressBar value={sum.ratio} label="預算使用比例" />
          <div className={s.progressCaption}>
            <span className="num">預算已用 {Math.round(sum.ratio * 100)}%</span>
            <span>{sum.count} 筆支出</span>
          </div>
          <p className={s.muted}>
            預算不含購物；購物 <span className="num">{formatTWD(sum.shoppingTWD)}</span> 另計在總花費裡。
          </p>

          <div className={s.grid2}>
            <div className={s.stat}>
              <div className={s.statLabel}>{sum.overBudget ? '超出預算' : '預算剩餘'}</div>
              <div className={`${s.statValue} ${sum.overBudget ? s.over : ''} num`}>{formatTWD(Math.abs(sum.remainingTWD))}</div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>每人平均</div>
              <div className={`${s.statValue} num`}>{formatTWD(sum.perPersonTWD)}</div>
            </div>
          </div>

          {estJPY > 0 && (
            <div className={s.divider}>
              <div className={s.kv}>
                <span>行程估算（交通、餐飲、門票）</span>
                <span className="num">
                  {formatMoney(estJPY, 'JPY')}　約 {formatTWD(estTWD)}
                </span>
              </div>
              <div className={s.kv}>
                <span>實際花費（不含機票、住宿）</span>
                <span className="num">{formatTWD(actualInItinerary)}</span>
              </div>
              {expenses.length > 0 && (
                <div className={s.small}>
                  {Math.abs(gap) < 1 ? '和行程估算一樣。' : gap > 0 ? `比行程估算多 ${formatTWD(gap)}。` : `比行程估算少 ${formatTWD(-gap)}。`}
                </div>
              )}
            </div>
          )}

          <div className={s.rateLine}>
            <Badge tone={eff.source === 'live' ? 'moss' : eff.source === 'manual' ? 'accent' : 'gold'}>{rateInfo.sourceLabel}匯率</Badge>
            <span className="num">{rateInfo.rateText}</span>
            <span>{rateInfo.detail}</span>
          </div>
        </Card>
      </section>

      {expenses.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Wallet aria-hidden="true" />}
            title="還沒有任何支出"
            body="可以先記已經付掉的機票、住宿、一日遊，之後旅途中隨手記餐飲和交通。"
            action={
              <Button variant="primary" icon={<Plus />} onClick={() => openSheet(null)}>
                記一筆
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <ExpenseList expenses={expenses} rate={rate} onOpen={openSheet} />
          <StatsCard expenses={expenses} rate={rate} />
          <SettlementCard expenses={expenses} rate={rate} />
        </>
      )}

      <QuickConvert rate={rate} />

      {expenses.length > 0 && (
        <div className={s.fabWrap}>
          <Button className={s.fab} variant="primary" icon={<Plus />} onClick={() => openSheet(null)}>
            記一筆
          </Button>
        </div>
      )}

      {sheet && <ExpenseSheet key={sheet.nonce} editing={sheet.editing} onClose={() => setSheet(null)} />}
    </div>
  );
}

/* ───────── 支出清單（含篩選） ───────── */

function ExpenseList({ expenses, rate, onOpen }: { expenses: Expense[]; rate: number; onOpen: (e: Expense) => void }) {
  const nameOf = useTravelerName();
  const [cat, setCat] = useState<ExpenseCategory | 'all'>('all');
  const [payer, setPayer] = useState<TravelerId | 'all'>('all');

  // 篩選條件裡的類別如果因刪除而不存在了，視同「全部」
  const present = useMemo(() => byCategory(expenses, rate).map((c) => c.category), [expenses, rate]);
  const activeCat = cat !== 'all' && present.includes(cat) ? cat : 'all';
  const filtered = useMemo(() => filterExpenses(expenses, { category: activeCat, payer }), [expenses, activeCat, payer]);
  const groups = useMemo(() => groupByDate(filtered, rate), [filtered, rate]);
  const filtering = activeCat !== 'all' || payer !== 'all';

  return (
    <section className={s.block} aria-label="支出清單">
      <SectionHeader eyebrow="Expenses" title="支出清單" />

      <div className={s.filters}>
        <div className={s.strip} role="group" aria-label="依類別篩選">
          <Chip className={s.tall} selected={activeCat === 'all'} onClick={() => setCat('all')}>
            全部類別
          </Chip>
          {present.map((c) => {
            const { label, Icon } = EXPENSE_CATEGORY_META[c];
            return (
              <Chip key={c} className={s.tall} selected={activeCat === c} icon={<Icon aria-hidden="true" />} onClick={() => setCat(c)}>
                {label}
              </Chip>
            );
          })}
        </div>
        <div className={s.strip} role="group" aria-label="依付款人篩選">
          <Chip className={s.tall} selected={payer === 'all'} onClick={() => setPayer('all')}>
            所有付款人
          </Chip>
          {EXPENSE_TRAVELER_IDS.map((id) => (
            <Chip
              key={id}
              className={s.tall}
              selected={payer === id}
              icon={<span className={s.chipDot} style={{ background: `var(--traveler-${id})` }} aria-hidden="true" />}
              onClick={() => setPayer(id)}
            >
              {nameOf(id)}付
            </Chip>
          ))}
        </div>
      </div>

      {filtering && (
        <div className={s.filterBar}>
          <span className="num">
            符合 {filtered.length} 筆・{formatTWD(totalTWD(filtered, rate))}
          </span>
          <Button
            variant="ghost"
            onClick={() => {
              setCat('all');
              setPayer('all');
            }}
          >
            清除篩選
          </Button>
        </div>
      )}

      {groups.length === 0 ? (
        <Card>
          <EmptyState title="沒有符合條件的支出" body="換一個類別或付款人看看，或清除篩選。" />
        </Card>
      ) : (
        groups.map((g) => (
          <div key={g.date} className={s.dayGroup}>
            <div className={s.dayHead}>
              <span>
                {dateLabel(g.date)}
                {dateBucketKind(g.date, TRIP.startDate, TRIP.endDate) === 'pre' && '・行前'}
              </span>
              <span className="num">{formatTWD(g.twd)}</span>
            </div>
            <Card padded={false}>
              <ul className={s.list}>
                {g.items.map((e) => (
                  <li key={e.id}>
                    <ExpenseRow expense={e} rate={rate} onOpen={onOpen} />
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        ))
      )}
    </section>
  );
}

function ExpenseRow({ expense: e, rate, onOpen }: { expense: Expense; rate: number; onOpen: (e: Expense) => void }) {
  const nameOf = useTravelerName();
  const { label, Icon } = EXPENSE_CATEGORY_META[e.category];
  const sharers = sharersOf(e);
  const title = e.note?.trim() || label;
  const splitText = sharers.length === EXPENSE_TRAVELER_IDS.length ? '' : `・${sharers.map(nameOf).join('、')}分攤`;
  return (
    <button type="button" className={s.row} onClick={() => onOpen(e)} aria-label={`編輯：${title}，${formatMoney(e.amount, e.currency)}`}>
      <span className={s.rowIcon} aria-hidden="true">
        <Icon />
      </span>
      <span className={s.rowMain}>
        <span className={s.rowTitle}>{title}</span>
        <span className={s.rowSub}>
          <span className={s.payerDot} style={{ background: `var(--traveler-${e.payer})` }} aria-hidden="true" />
          <span>
            {nameOf(e.payer)}付・{label}
            {splitText}
          </span>
        </span>
      </span>
      <span className={s.rowAmt}>
        <span className={`${s.rowAmtMain} num`}>{formatMoney(e.amount, e.currency)}</span>
        {e.currency === 'JPY' && <span className={`${s.rowAmtSub} num`}>{formatTWD(expenseTWD(e, rate))}</span>}
      </span>
    </button>
  );
}
