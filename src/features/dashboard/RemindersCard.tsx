import { useMemo, useState } from 'react';
import { CircleCheck, EyeOff, Plus, Square, SquareCheckBig, Trash2 } from 'lucide-react';
import type { Reminder, ReminderCategory } from '@/types';
import { dateLabel, tokyoDate } from '@/lib/date';
import { useTripStore } from '@/store/useTripStore';
import {
  Badge,
  Button,
  Chip,
  ConfirmButton,
  Field,
  ProgressBar,
  REMINDER_CATEGORY_LABEL,
  SectionHeader,
  SelectInput,
  Sheet,
  TextInput,
  toast,
} from '@/ui';
import {
  dueStatus,
  groupReminders,
  isCustomReminder,
  pinnedReminders,
  reminderProgress,
  type DashPhase,
  type DueStatus,
} from './logic';
import { cx } from './util';
import s from './dashboard.module.css';

const CATEGORY_ORDER = Object.keys(REMINDER_CATEGORY_LABEL) as ReminderCategory[];
const PINNED_VISIBLE = 4;

/* ───────── 單一提醒列 ───────── */

function DueBadge({ due, status, done }: { due: string; status: DueStatus; done: boolean }) {
  if (done) return <Badge>{dateLabel(due)}</Badge>;
  if (status === 'today') return <Badge tone="maple">今天</Badge>;
  if (status === 'overdue') return <Badge tone="maple">已過期 {dateLabel(due)}</Badge>;
  return <Badge>{dateLabel(due)}</Badge>;
}

function ReminderRow({ r, today, compact }: { r: Reminder; today: string; compact?: boolean }) {
  const toggle = useTripStore((st) => st.toggleReminder);
  const remove = useTripStore((st) => st.removeReminder);
  const status = dueStatus(r, today);
  const custom = isCustomReminder(r.id);

  return (
    <li className={cx(s.remRow, r.done && s.remDone)}>
      <button
        type="button"
        role="checkbox"
        aria-checked={r.done}
        className={s.remMain}
        onClick={() => toggle(r.id)}
      >
        <span className={s.remBox} aria-hidden="true">
          {r.done ? <SquareCheckBig /> : <Square />}
        </span>
        <span className={s.remText}>
          <span className={s.remTitle}>{r.title}</span>
          {!compact && r.detail && <span className={s.remDetail}>{r.detail}</span>}
          {(r.due || (r.priority === 'high' && !compact) || custom) && (
            <span className={s.remMeta}>
              {r.due && <DueBadge due={r.due} status={status} done={r.done} />}
              {r.priority === 'high' && !compact && <Badge tone="gold">重要</Badge>}
              {custom && <Badge tone="accent">自訂</Badge>}
            </span>
          )}
        </span>
      </button>
      {custom && (
        <ConfirmButton
          className={s.remDelete}
          variant="ghost"
          icon={<Trash2 />}
          confirmLabel="確定刪除"
          title={`刪除提醒：${r.title}`}
          onConfirm={() => {
            remove(r.id);
            toast('已刪除提醒', 'info');
          }}
        >
          刪除
        </ConfirmButton>
      )}
    </li>
  );
}

/* ───────── 置頂的重要提醒 ───────── */

export function PinnedReminders({ now, phase }: { now: Date; phase: DashPhase }) {
  const reminders = useTripStore((st) => st.reminders);
  const today = tokyoDate(now);
  const during = phase === 'during';
  const pinned = useMemo(() => pinnedReminders(reminders, today, during), [reminders, today, during]);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? pinned : pinned.slice(0, PINNED_VISIBLE);
  const hidden = pinned.length - visible.length;

  return (
    <section className={s.section} id="dash-pinned" aria-labelledby="dash-pinned-title">
      <SectionHeader
        eyebrow={during ? '今天最優先' : '先處理這些'}
        id="dash-pinned-title"
        title="重要提醒"
        action={pinned.length > 0 ? <Badge tone="maple">{pinned.length} 件未完成</Badge> : undefined}
      />
      {pinned.length === 0 ? (
        <p className={s.pinnedClear}>
          <CircleCheck aria-hidden="true" />
          重要事項都處理好了
        </p>
      ) : (
        <div className={s.pinned}>
          <ul className={s.remList}>
            {visible.map((r) => (
              <ReminderRow key={r.id} r={r} today={today} compact />
            ))}
          </ul>
          {(hidden > 0 || showAll) && pinned.length > PINNED_VISIBLE && (
            <Button variant="ghost" block onClick={() => setShowAll((v) => !v)}>
              {showAll ? '收合' : `顯示其餘 ${hidden} 件`}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

/* ───────── 完整待辦清單 ───────── */

export function ReminderList({ now }: { now: Date }) {
  const reminders = useTripStore((st) => st.reminders);
  const today = tokyoDate(now);
  const [hideDone, setHideDone] = useState(false);
  const [adding, setAdding] = useState(false);
  const { done, total } = reminderProgress(reminders);
  const groups = useMemo(() => {
    const list = hideDone ? reminders.filter((r) => !r.done) : reminders;
    return groupReminders(list, CATEGORY_ORDER);
  }, [reminders, hideDone]);

  return (
    <section className={s.section} id="dash-todo" aria-labelledby="dash-todo-title">
      <SectionHeader
        eyebrow="出發前待辦"
        id="dash-todo-title"
        title="待辦與提醒"
        action={
          <span className={cx('num', s.todoCount)} aria-label={`已完成 ${done} 件，共 ${total} 件`}>
            {done} / {total}
          </span>
        }
      />
      <div className={s.todo}>
        <ProgressBar value={total ? done / total : 0} label="待辦完成度" warnAt={2} />
        <div className={s.todoBar}>
          <Chip selected={hideDone} icon={<EyeOff />} onClick={() => setHideDone((v) => !v)}>
            隱藏已完成
          </Chip>
          <Button variant="primary" icon={<Plus />} onClick={() => setAdding(true)}>
            新增提醒
          </Button>
        </div>

        {groups.length === 0 ? (
          <p className={s.pinnedClear}>
            <CircleCheck aria-hidden="true" />
            {total === 0 ? '還沒有待辦，點「新增提醒」加一筆。' : '全部完成了。'}
          </p>
        ) : (
          groups.map((g) => {
            const gd = g.items.filter((r) => r.done).length;
            return (
              <div key={g.category} className={s.todoGroup}>
                <h3 className={s.todoGroupTitle}>
                  {REMINDER_CATEGORY_LABEL[g.category] ?? g.category}
                  <span className={cx('num', s.todoGroupCount)}>
                    {gd}/{g.items.length}
                  </span>
                </h3>
                <ul className={s.remList}>
                  {g.items.map((r) => (
                    <ReminderRow key={r.id} r={r} today={today} />
                  ))}
                </ul>
              </div>
            );
          })
        )}
      </div>
      <AddReminderSheet open={adding} onClose={() => setAdding(false)} />
    </section>
  );
}

/* ───────── 新增自訂提醒 ───────── */

function AddReminderSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useTripStore((st) => st.addReminder);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [category, setCategory] = useState<ReminderCategory>('packing');
  const [important, setImportant] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setError(null);
    onClose();
  };

  const submit = () => {
    const t = title.trim();
    if (!t) {
      setError('請輸入提醒內容，例如「買藥妝」');
      return;
    }
    add({ title: t.slice(0, 80), category, priority: important ? 'high' : 'normal', due: due || undefined });
    toast('已新增提醒', 'success');
    setTitle('');
    setDue('');
    setImportant(false);
    close();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title="新增提醒"
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button variant="primary" onClick={submit}>
            加入待辦
          </Button>
        </>
      }
    >
      <div className={s.form}>
        <Field label="提醒內容" error={error}>
          {(p) => (
            <TextInput
              {...p}
              value={title}
              maxLength={80}
              placeholder="例如：領退稅文件、買藥妝"
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
            />
          )}
        </Field>
        <div className={s.formRow}>
          <Field label="日期（選填）" hint="到那天會在旅途中置頂">
            {(p) => <TextInput {...p} type="date" value={due} onChange={(e) => setDue(e.target.value)} />}
          </Field>
          <Field label="分類">
            {(p) => (
              <SelectInput {...p} value={category} onChange={(e) => setCategory(e.target.value as ReminderCategory)}>
                {CATEGORY_ORDER.map((c) => (
                  <option key={c} value={c}>
                    {REMINDER_CATEGORY_LABEL[c]}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>
        </div>
        <div className={s.formChips}>
          <Chip selected={important} onClick={() => setImportant((v) => !v)}>
            標為重要（會置頂）
          </Chip>
        </div>
      </div>
    </Sheet>
  );
}
