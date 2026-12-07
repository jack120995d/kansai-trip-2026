import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import type { Currency, Expense, ExpenseCategory, TravelerId } from '@/types';
import { TRIP } from '@/data/trip';
import { tokyoDate } from '@/lib/date';
import { formatJPY, formatTWD, parseAmount, toJPY, toTWD } from '@/lib/money';
import { useTripStore } from '@/store/useTripStore';
import { useEffectiveRate, useTravelerName } from '@/store/selectors';
import { Button, Chip, ConfirmButton, EXPENSE_CATEGORY_META, Field, Segmented, Sheet, TextInput, toast } from '@/ui';
import { CATEGORY_ORDER, dateBucketKind, dayIdForDate, DEFAULT_EXPENSE_SHARERS, EXPENSE_TRAVELER_IDS, normalizeSplit, sharersOf } from './stats';
import s from './Expenses.module.css';

const MAX_AMOUNT = 10_000_000;

interface Errors {
  amount?: string;
  date?: string;
  split?: string;
}

/** 沒有單一輸入框可對應的欄位（Chip 群組）用的標題＋錯誤外框 */
function Group({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  const id = useId().replace(/:/g, '');
  return (
    <div className={s.group} role="group" aria-labelledby={id}>
      <span id={id} className={s.groupLabel}>
        {label}
      </span>
      {children}
      {error ? (
        <span className={s.error} role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className={s.hint}>{hint}</span>
      ) : null}
    </div>
  );
}

/** 新增／編輯支出。editing 為 null 代表新增；父層用 key 控制每次開啟都重新初始化表單 */
export function ExpenseSheet({ editing, onClose }: { editing: Expense | null; onClose: () => void }) {
  const formId = `exp-form-${useId().replace(/:/g, '')}`;
  const owner = useTripStore((st) => st.settings.deviceOwner);
  const days = useTripStore((st) => st.days);
  const addExpense = useTripStore((st) => st.addExpense);
  const updateExpense = useTripStore((st) => st.updateExpense);
  const deleteExpense = useTripStore((st) => st.deleteExpense);
  const restoreExpense = useTripStore((st) => st.restoreExpense);
  const { rate } = useEffectiveRate();
  const nameOf = useTravelerName();

  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [currency, setCurrency] = useState<Currency>(editing?.currency ?? 'JPY');
  const [category, setCategory] = useState<ExpenseCategory>(editing?.category ?? 'food');
  const [payer, setPayer] = useState<TravelerId>(editing?.payer ?? (owner === 'wife' ? 'me' : owner));
  const [split, setSplit] = useState<TravelerId[]>(editing ? sharersOf(editing) : DEFAULT_EXPENSE_SHARERS);
  const [date, setDate] = useState(editing?.date ?? tokyoDate());
  const [note, setNote] = useState(editing?.note ?? '');
  const [errors, setErrors] = useState<Errors>({});

  const [saveError, setSaveError] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [initialDate] = useState(date);
  const [initialPayer] = useState(payer);
  const initialSplit = editing ? sharersOf(editing) : DEFAULT_EXPENSE_SHARERS;
  const choices = editing && (editing.payer === 'wife' || initialSplit.includes('wife'))
    ? EXPENSE_TRAVELER_IDS : DEFAULT_EXPENSE_SHARERS;
  const dirty = amount !== (editing ? String(editing.amount) : '') ||
    currency !== (editing?.currency ?? 'JPY') || category !== (editing?.category ?? 'food') ||
    payer !== initialPayer || date !== initialDate || note !== (editing?.note ?? '') ||
    split.length !== initialSplit.length || split.some((id) => !initialSplit.includes(id));

  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [dirty]);

  function requestClose() {
    if (dirty) setConfirmDiscard(true);
    else onClose();
  }

  const parsed = parseAmount(amount);
  const validAmount = parsed !== null && parsed > 0 ? parsed : null;

  const day = days.find((d) => d.date === date);
  const bucket = dateBucketKind(date, TRIP.startDate, TRIP.endDate);
  const dateHint = !date
    ? undefined
    : day
      ? `對應行程第 ${day.dayNumber} 天：${day.title}`
      : bucket === 'pre'
        ? '行前支出（機票、住宿等），統計會歸在「行前」'
        : '不在行程日期內，統計會歸在「行程後」';

  const preview =
    validAmount === null
      ? '輸入金額後會在這裡顯示換算結果'
      : currency === 'JPY'
        ? `約 ${formatTWD(toTWD(validAmount, 'JPY', rate))}（1 JPY = ${rate.toFixed(4)} TWD）`
        : `約 ${formatJPY(toJPY(validAmount, 'TWD', rate))}（1 JPY = ${rate.toFixed(4)} TWD）`;

  function toggleSplit(id: TravelerId) {
    setSplit((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setErrors((e) => ({ ...e, split: undefined }));
  }

  function submit(ev: FormEvent) {
    ev.preventDefault();
    const next: Errors = {};
    if (validAmount === null) next.amount = '請輸入大於 0 的金額，例如 1200';
    else if (validAmount > MAX_AMOUNT) next.amount = '金額太大了，請確認是不是多打了零';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) next.date = '請選擇日期';
    if (split.length === 0) next.split = '至少要選一位分攤者';
    if (next.amount || next.date || next.split) {
      setErrors(next);
      return;
    }

    const data = {
      amount: validAmount as number,
      currency,
      category,
      payer,
      splitAmong: normalizeSplit(split),
      date,
      note: note.trim() || undefined,
      dayId: dayIdForDate(date, days),
    };
    try {
      if (editing) updateExpense(editing.id, data);
      else addExpense(data);
    } catch {
      setSaveError('儲存失敗，已保留表單內容。請確認手機儲存空間後再按一次儲存。');
      return;
    }
    toast(editing ? '已更新這筆支出' : '已新增一筆支出', 'success');
    onClose();
  }

  function remove() {
    if (!editing) return;
    const id = editing.id;
    try {
      deleteExpense(id);
    } catch {
      setSaveError('刪除未儲存，原支出仍保留。請再試一次。');
      return;
    }
    function restore() {
      try {
        restoreExpense(id);
        toast('已復原這筆支出', 'success');
      } catch {
        toast('復原未儲存', 'error', { label: '重試', run: restore });
      }
    }
    toast('已刪除這筆支出', 'info', { label: '復原', run: restore });
    onClose();
  }

  return (
    <Sheet
      open
      onClose={requestClose}
      title={editing ? '編輯支出' : '記一筆'}
      footer={confirmDiscard ? (
        <>
          <span role="alert">捨棄未儲存的變更？</span>
          <Button variant="secondary" onClick={() => setConfirmDiscard(false)}>繼續編輯</Button>
          <Button variant="primary" onClick={onClose}>捨棄</Button>
        </>
      ) : (
        <>
          <Button variant="secondary" onClick={requestClose}>
            取消
          </Button>
          <Button variant="primary" type="submit" form={formId}>
            {editing ? '儲存變更' : '新增支出'}
          </Button>
        </>
      )}
    >
      <form id={formId} className={s.form} onSubmit={submit} noValidate>
        {saveError && <p className={s.error} role="alert">{saveError}</p>}
        <div className={s.amountRow}>
          <Field label="金額" error={errors.amount}>
            {(p) => (
              <TextInput
                {...p}
                className="num"
                inputMode="decimal"
                autoComplete="off"
                placeholder="例如 1200"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setErrors((er) => ({ ...er, amount: undefined }));
                }}
              />
            )}
          </Field>
          <div className={s.group}>
            <span className={s.groupLabel}>幣別</span>
            <Segmented<Currency>
              label="幣別"
              className={s.tallSeg}
              value={currency}
              onChange={setCurrency}
              options={[
                { value: 'JPY', label: '日圓' },
                { value: 'TWD', label: '台幣' },
              ]}
            />
          </div>
        </div>
        <p className={`${s.preview} num`} aria-live="polite">
          {preview}
        </p>

        <Group label="類別">
          <div className={s.chips}>
            {CATEGORY_ORDER.map((c) => {
              const { label, Icon } = EXPENSE_CATEGORY_META[c];
              return (
                <Chip key={c} className={s.tall} selected={category === c} icon={<Icon aria-hidden="true" />} onClick={() => setCategory(c)}>
                  {label}
                </Chip>
              );
            })}
          </div>
        </Group>

        <div className={s.group}>
          <span className={s.groupLabel}>誰付的錢</span>
          <Segmented<TravelerId>
            label="付款人"
            className={s.tallSeg}
            value={payer}
            onChange={setPayer}
            options={choices.map((id) => ({ value: id, label: nameOf(id) }))}
          />
        </div>

        <Group label="誰要分攤" hint="新支出預設由你和媽媽分攤" error={errors.split}>
          <div className={s.chips}>
            {choices.map((id) => (
              <Chip
                key={id}
                className={s.tall}
                selected={split.includes(id)}
                icon={<span className={s.chipDot} style={{ background: `var(--traveler-${id})` }} aria-hidden="true" />}
                onClick={() => toggleSplit(id)}
              >
                {nameOf(id)}
              </Chip>
            ))}
          </div>
        </Group>

        <Field label="日期" hint={dateHint} error={errors.date}>
          {(p) => (
            <TextInput
              {...p}
              type="date"
              className="num"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setErrors((er) => ({ ...er, date: undefined }));
              }}
            />
          )}
        </Field>

        <Field label="備註（選填）">
          {(p) => (
            <TextInput
              {...p}
              maxLength={80}
              autoComplete="off"
              placeholder="例如：烤肉午餐、ICOCA 加值"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </Field>

        {editing && (
          <ConfirmButton block variant="secondary" icon={<Trash2 />} confirmLabel="再按一次，確定刪除" onConfirm={remove}>
            刪除這筆支出
          </ConfirmButton>
        )}
      </form>
    </Sheet>
  );
}
