import { useEffect, useRef, useState } from 'react';
import { RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import type { ThemePref, TravelerId } from '@/types';
import { TRAVELER_IDS } from '@/data/trip';
import { fetchJpyToTwd } from '@/lib/rates';
import { formatTWD, parseAmount } from '@/lib/money';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { useEffectiveRate, useTravelerName } from '@/store/selectors';
import { Badge, Button, ConfirmButton, Field, Segmented, Sheet, TextInput, toast } from '@/ui';
import { describeRate } from '@/features/expenses/stats';
import { SyncSection } from './SyncSection';
import s from './Settings.module.css';

const APP_VERSION = '1.0.0';
const BUDGET_MIN = 1000;
const BUDGET_MAX = 10_000_000;
const RATE_MIN = 0.1;
const RATE_MAX = 0.5;

export function SettingsSheet() {
  const open = useUI((st) => st.settingsOpen);
  const setOpen = useUI((st) => st.setSettingsOpen);
  const close = () => setOpen(false);
  return (
    <Sheet
      open={open}
      onClose={close}
      title="設定與資料同步"
      footer={
        <Button variant="primary" onClick={close}>
          完成
        </Button>
      }
    >
      {/* Sheet 關閉時不會渲染 children，所以下面每個欄位的輸入暫存在重新開啟時都會從 store 重新讀取 */}
      <div className={s.body}>
        <OwnerSection />
        <BudgetSection />
        <RateSection />
        <ThemeSection />
        <NamesSection />
        <SyncSection />
        <ResetSection onDone={close} />
        <AboutSection />
      </div>
    </Sheet>
  );
}

/* ───────── 這支手機是誰的 ───────── */

function OwnerSection() {
  const owner = useTripStore((st) => st.settings.deviceOwner);
  const update = useTripStore((st) => st.updateSettings);
  const nameOf = useTravelerName();
  return (
    <section className={s.section} aria-labelledby="owner-title">
      {/* data-autofocus：Sheet 開啟時聚焦在這裡，避免一打開設定就跳出輸入框的鍵盤 */}
      <h3 id="owner-title" className={s.title} tabIndex={-1} data-autofocus>
        這支手機是誰的
      </h3>
      <Segmented<TravelerId>
        label="這支手機的使用者"
        className={s.tallSeg}
        value={owner}
        onChange={(v) => update({ deviceOwner: v })}
        options={TRAVELER_IDS.map((id) => ({ value: id, label: nameOf(id) }))}
      />
      <p className={s.hint}>新增支出時，「誰付的錢」會預設選這個人；匯出檔名也會帶上他。</p>
    </section>
  );
}

/* ───────── 每人預算 ───────── */

function BudgetSection() {
  const budget = useTripStore((st) => st.settings.budgetPerPersonTWD);
  const update = useTripStore((st) => st.updateSettings);
  const [text, setText] = useState(String(budget));
  const [error, setError] = useState<string | null>(null);

  function parse(v: string): number | null {
    const n = parseAmount(v);
    return n !== null && n >= BUDGET_MIN && n <= BUDGET_MAX ? Math.round(n) : null;
  }

  return (
    <section className={s.section} aria-labelledby="budget-title">
      <h3 id="budget-title" className={s.title}>
        每人預算
      </h3>
      <Field
        label="每人預算（新台幣）"
        hint={`兩人合計 ${formatTWD(budget * TRAVELER_IDS.length)}，記帳頁的預算進度會用這個數字`}
        error={error}
      >
        {(p) => (
          <TextInput
            {...p}
            className="num"
            inputMode="numeric"
            autoComplete="off"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              const n = parse(e.target.value);
              if (n !== null) {
                update({ budgetPerPersonTWD: n });
                setError(null);
              }
            }}
            onBlur={() => {
              if (parse(text) === null) setError(`請輸入 ${BUDGET_MIN.toLocaleString('en-US')} 以上的金額，例如 100000。目前仍使用 ${formatTWD(budget)}`);
            }}
          />
        )}
      </Field>
    </section>
  );
}

/* ───────── 匯率 ───────── */

function RateSection() {
  const manual = useTripStore((st) => st.settings.manualRate);
  const update = useTripStore((st) => st.updateSettings);
  const setRateCache = useTripStore((st) => st.setRateCache);
  const eff = useEffectiveRate();
  const info = describeRate(eff);

  const [text, setText] = useState(manual != null ? String(manual) : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  function parseRate(v: string): number | null {
    const n = Number(v.trim().replace(/,/g, ''));
    return Number.isFinite(n) && n >= RATE_MIN && n <= RATE_MAX ? Math.round(n * 10000) / 10000 : null;
  }

  async function refresh() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    try {
      const rc = await fetchJpyToTwd(ctrl.signal);
      setRateCache(rc);
      const usingManual = useTripStore.getState().settings.manualRate != null;
      toast(
        `已更新：1 JPY = ${rc.value.toFixed(4)} TWD${usingManual ? '（目前用的是手動匯率，清空手動匯率後才會套用）' : ''}`,
        'success',
      );
    } catch (e) {
      if (ctrl.signal.aborted) return;
      const reason = e instanceof Error ? e.message : '未知錯誤';
      toast(`匯率更新失敗：${reason}。稍後再試，或在下方手動輸入匯率`, 'error');
    } finally {
      if (abortRef.current === ctrl) setBusy(false);
    }
  }

  return (
    <section className={s.section} aria-labelledby="rate-title">
      <h3 id="rate-title" className={s.title}>
        匯率
      </h3>
      <div className={s.rateBox}>
        <div className={s.rateTop}>
          <span className={`${s.rateValue} num`}>{info.rateText}</span>
          <Badge tone={eff.source === 'live' ? 'moss' : eff.source === 'manual' ? 'accent' : 'gold'}>{info.sourceLabel}</Badge>
        </div>
        <span className={s.hint}>{info.detail}</span>
      </div>
      <Button variant="secondary" block icon={<RefreshCw />} disabled={busy} onClick={refresh}>
        {busy ? '更新中…' : '立即更新匯率'}
      </Button>
      <Field
        label="手動匯率（1 JPY = ? TWD）"
        hint={`填了就優先使用，適合在機場或銀行換匯後照實際匯率算。範圍 ${RATE_MIN}–${RATE_MAX}，清空＝改回自動`}
        error={error}
      >
        {(p) => (
          <TextInput
            {...p}
            className="num"
            inputMode="decimal"
            autoComplete="off"
            placeholder="留空＝自動，例如 0.215"
            value={text}
            onChange={(e) => {
              const v = e.target.value;
              setText(v);
              if (v.trim() === '') {
                update({ manualRate: null });
                setError(null);
                return;
              }
              const n = parseRate(v);
              if (n !== null) {
                update({ manualRate: n });
                setError(null);
              }
            }}
            onBlur={() => {
              if (text.trim() !== '' && parseRate(text) === null) {
                setError(`請輸入 ${RATE_MIN} 到 ${RATE_MAX} 之間的數字，例如 0.215。目前沒有套用手動匯率`);
              }
            }}
          />
        )}
      </Field>
    </section>
  );
}

/* ───────── 外觀主題 ───────── */

function ThemeSection() {
  const theme = useTripStore((st) => st.settings.theme);
  const update = useTripStore((st) => st.updateSettings);
  return (
    <section className={s.section} aria-labelledby="theme-title">
      <h3 id="theme-title" className={s.title}>
        外觀主題
      </h3>
      <Segmented<ThemePref>
        label="外觀主題"
        className={s.tallSeg}
        value={theme}
        onChange={(v) => update({ theme: v })}
        options={[
          { value: 'system', label: '跟隨系統' },
          { value: 'light', label: '淺色' },
          { value: 'dark', label: '深色' },
        ]}
      />
    </section>
  );
}

/* ───────── 旅伴稱呼 ───────── */

function NamesSection() {
  const names = useTripStore((st) => st.settings.travelerNames);
  const update = useTripStore((st) => st.updateSettings);
  const [texts, setTexts] = useState<Record<TravelerId, string>>({ ...names });

  function change(id: TravelerId, v: string) {
    setTexts((t) => ({ ...t, [id]: v }));
    const name = v.trim();
    // 名字空白會讓畫面上出現空標籤，所以空白時不存，等使用者離開欄位時還原
    if (name) update({ travelerNames: { ...useTripStore.getState().settings.travelerNames, [id]: name } });
  }

  return (
    <section className={s.section} aria-labelledby="names-title">
      <h3 id="names-title" className={s.title}>
        旅伴稱呼
      </h3>
      {TRAVELER_IDS.map((id, i) => (
        <Field
          key={id}
          label={
            <span className={s.labelRow}>
              <span className={s.dot} style={{ background: `var(--traveler-${id})` }} aria-hidden="true" />
              旅伴 {i + 1}
            </span>
          }
          error={texts[id].trim() ? null : '名稱不能空白，離開欄位會還原'}
        >
          {(p) => (
            <TextInput
              {...p}
              maxLength={8}
              autoComplete="off"
              value={texts[id]}
              onChange={(e) => change(id, e.target.value)}
              onBlur={() => {
                if (!texts[id].trim()) setTexts((t) => ({ ...t, [id]: names[id] }));
              }}
            />
          )}
        </Field>
      ))}
      <p className={s.hint}>名字會顯示在記帳、分帳和行程的參加者上。</p>
    </section>
  );
}

/* ───────── 重設 ───────── */

function ResetSection({ onDone }: { onDone: () => void }) {
  const resetItinerary = useTripStore((st) => st.resetItinerary);
  const resetAll = useTripStore((st) => st.resetAll);
  return (
    <section className={s.section} aria-labelledby="reset-title">
      <h3 id="reset-title" className={s.title}>
        重設
      </h3>
      <ConfirmButton
        block
        variant="secondary"
        icon={<RotateCcw />}
        confirmLabel="再按一次，確定還原行程"
        onConfirm={() => {
          resetItinerary();
          toast('已還原成原始行程', 'success');
        }}
      >
        還原原始行程
      </ConfirmButton>
      <p className={s.hint}>把行程改回預設內容，你新增、修改、刪除過的項目和方案選擇都會消失。記帳資料不受影響。</p>
      <ConfirmButton
        block
        variant="secondary"
        icon={<Trash2 />}
        confirmLabel="再按一次，確定全部清除"
        onConfirm={() => {
          resetAll();
          toast('已清除這支手機的所有資料', 'success');
          onDone();
        }}
      >
        清除這支手機的所有資料
      </ConfirmButton>
      <p className={s.hint}>
        包含記帳、行程修改、待辦勾選、收藏和設定，無法復原，另一支手機不受影響。清除前建議先按上面的「匯出資料」備份。
      </p>
    </section>
  );
}

/* ───────── 關於 ───────── */

function AboutSection() {
  return (
    <section className={s.section} aria-labelledby="about-title">
      <h3 id="about-title" className={s.title}>
        關於
      </h3>
      <div className={s.about}>
        <span>
          關西冬旅 <span className="num">v{APP_VERSION}</span>
        </span>
        <span>行程費用是估算值，匯率和天氣僅供參考，出發前請以官方公告為準。</span>
      </div>
      <ul className={s.sources}>
        <li>匯率：open.er-api.com（備援 currency-api）</li>
        <li>天氣：Open-Meteo</li>
        <li>景點照片：Wikipedia</li>
        <li>地圖：OpenStreetMap／CARTO</li>
      </ul>
    </section>
  );
}
