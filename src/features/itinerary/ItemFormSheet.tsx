import { useState, type FormEvent } from 'react';
import type { ItemKind, TravelerId } from '@/types';
import { CITIES, TRAVELER_IDS } from '@/data/trip';
import { activeItems } from '@/lib/money';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { useTravelerName } from '@/store/selectors';
import { Button, Chip, Field, KIND_META, Sheet, SelectInput, TextArea, TextInput } from '@/ui';
import {
  buildItem,
  emptyForm,
  formFromItem,
  insertIndexByTime,
  normalizeTime,
  validateItemForm,
  type ItemFormErrors,
  type ItemFormField,
  type ItemFormValues,
} from './itemForm';
import s from './ItemSheets.module.css';

export type FormTarget = { mode: 'add'; dayId: string } | { mode: 'edit'; dayId: string; itemId: string };

const FORM_ID = 'itinerary-item-form';
const FIELD_IDS: Record<ItemFormField, string> = {
  title: 'if-title',
  time: 'if-time',
  endTime: 'if-end-time',
  cost: 'if-cost',
  participants: 'if-participants',
};
const FIELD_ORDER: ItemFormField[] = ['title', 'time', 'endTime', 'cost', 'participants'];
const KINDS = Object.keys(KIND_META) as ItemKind[];

/**
 * 新增／編輯項目。內容只在開啟時掛載，所以每次開啟都是乾淨的表單狀態。
 * onClose 的參數 saved=true 代表已儲存。
 */
export function ItemFormSheet({ target, onClose }: { target: FormTarget | null; onClose: (saved: boolean) => void }) {
  const day = useTripStore((st) => (target ? st.days.find((d) => d.id === target.dayId) : undefined));
  const base = target?.mode === 'edit' && day ? day.items.find((it) => it.id === target.itemId) : undefined;
  const open = !!target && !!day && (target.mode === 'add' || !!base);

  return target && day && open ? (
    <FormBody key={JSON.stringify(target)} target={target} dayId={day.id} onDone={onClose} />
  ) : null;
}

function FormBody({ target, dayId, onDone }: { target: FormTarget; dayId: string; onDone: (saved: boolean) => void }) {
  const day = useTripStore.getState().days.find((d) => d.id === dayId);
  const base = target.mode === 'edit' ? day?.items.find((it) => it.id === target.itemId) : undefined;
  const nameOf = useTravelerName();

  const [initialValues] = useState<ItemFormValues>(() => {
    if (base) return formFromItem(base);
    // 新增時預設放進目前顯示的方案，這樣加完馬上看得到
    const variantId = useTripStore.getState().variantByDay[dayId] ?? day?.variants?.[0]?.id ?? '';
    return emptyForm({ variant: variantId });
  });
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<ItemFormErrors>({});

  if (!day) return null;

  const set = <K extends keyof ItemFormValues>(key: K, value: ItemFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => (key in e ? { ...e, [key]: undefined } : e));
  };
  const clearError = (f: ItemFormField) => setErrors((e) => (e[f] ? { ...e, [f]: undefined } : e));

  const toggleTraveler = (id: TravelerId) => {
    const has = values.participants.includes(id);
    set('participants', has ? values.participants.filter((p) => p !== id) : [...values.participants, id]);
    clearError('participants');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateItemForm(values);
    setErrors(errs);
    const firstBad = FIELD_ORDER.find((f) => errs[f]);
    if (firstBad) {
      const el = document.getElementById(FIELD_IDS[firstBad]);
      (el?.matches('input, select, textarea') ? el : el?.querySelector<HTMLElement>('button'))?.focus();
      return;
    }

    const st = useTripStore.getState();
    const city = CITIES[day.city];
    const built = buildItem(values, base, { hasVariants: !!day.variants?.length, fallbackPoint: { lat: city.lat, lng: city.lng } });
    const toast = useUI.getState().toast;
    if (base) {
      st.updateItem(day.id, base.id, built);
      toast(`已更新「${built.title}」`, 'success');
    } else {
      const index = insertIndexByTime(day.items, activeItems(day, st.variantByDay[day.id]), built.time);
      st.addItem(day.id, built, index);
      toast(`已加入「${built.title}」`, 'success');
    }
    onDone(true);
  };

  const hasLocation = !!base?.location;

  return (
    <Sheet
      open
      confirmOnClose={JSON.stringify(initialValues) !== JSON.stringify(values)}
      onClose={() => onDone(false)}
      title={target?.mode === 'edit' ? '編輯行程項目' : '新增行程項目'}
      footer={(requestClose) => (
        <>
          <Button variant="ghost" onClick={requestClose}>
            取消
          </Button>
          <Button variant="primary" type="submit" form={FORM_ID}>
            {target?.mode === 'edit' ? '儲存' : '加入行程'}
          </Button>
        </>
      )}
    >
    <form id={FORM_ID} className={s.form} onSubmit={submit} noValidate>
      <Field label="標題（必填）" error={errors.title} id={FIELD_IDS.title}>
        {(p) => (
          <TextInput
            {...p}
            value={values.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="例：清水寺參拜"
            autoComplete="off"
            maxLength={80}
          />
        )}
      </Field>

      <Field label="類型">
        {(p) => (
          <SelectInput {...p} value={values.kind} onChange={(e) => set('kind', e.target.value as ItemKind)}>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_META[k].label}
              </option>
            ))}
          </SelectInput>
        )}
      </Field>

      <div className={s.pair}>
        <Field label="開始時間" error={errors.time} hint="24 小時制，例 09:30" id={FIELD_IDS.time}>
          {(p) => (
            <TextInput
              {...p}
              className="num"
              inputMode="numeric"
              value={values.time}
              onChange={(e) => set('time', e.target.value)}
              onBlur={() => {
                const t = normalizeTime(values.time);
                if (t) set('time', t);
              }}
              placeholder="09:30"
              autoComplete="off"
            />
          )}
        </Field>
        <Field label="結束時間" error={errors.endTime} hint="可不填" id={FIELD_IDS.endTime}>
          {(p) => (
            <TextInput
              {...p}
              className="num"
              inputMode="numeric"
              value={values.endTime}
              onChange={(e) => set('endTime', e.target.value)}
              onBlur={() => {
                const t = normalizeTime(values.endTime);
                if (t) set('endTime', t);
              }}
              placeholder="11:00"
              autoComplete="off"
            />
          )}
        </Field>
      </div>

      <Field label="說明">
        {(p) => <TextArea {...p} value={values.description} onChange={(e) => set('description', e.target.value)} rows={3} />}
      </Field>

      <Field label="地點名稱" hint={hasLocation ? '改名稱不會動到地圖上的位置' : undefined}>
        {(p) => (
          <TextInput {...p} value={values.locationName} onChange={(e) => set('locationName', e.target.value)} placeholder="例：清水寺" autoComplete="off" />
        )}
      </Field>
      <Field
        label="日文名（導航用）"
        hint={
          hasLocation
            ? '導航會用日文名搜尋，比座標準'
            : '沒有座標時地圖不會顯示標記，導航改用名稱搜尋。從探索頁加入的景點會自動帶座標。'
        }
      >
        {(p) => (
          <TextInput
            {...p}
            lang="ja"
            value={values.locationNameJa}
            onChange={(e) => set('locationNameJa', e.target.value)}
            placeholder="例：清水寺"
            autoComplete="off"
          />
        )}
      </Field>

      <div className={s.pair}>
        <Field label="費用（日圓）" error={errors.cost} hint="可不填；0 代表免費" id={FIELD_IDS.cost}>
          {(p) => (
            <TextInput
              {...p}
              className="num"
              inputMode="numeric"
              value={values.cost}
              onChange={(e) => set('cost', e.target.value)}
              placeholder="2000"
              autoComplete="off"
            />
          )}
        </Field>
        <Field label="計費方式">
          {(p) => (
            <SelectInput {...p} value={values.costBasis} onChange={(e) => set('costBasis', e.target.value as 'person' | 'group')}>
              <option value="person">每人</option>
              <option value="group">整團</option>
            </SelectInput>
          )}
        </Field>
      </div>

      <fieldset className={s.group} aria-describedby={errors.participants ? `${FIELD_IDS.participants}-err` : undefined}>
        <legend className={s.groupLabel}>參加者</legend>
        <div className={s.chips} id={FIELD_IDS.participants}>
          {TRAVELER_IDS.map((id) => (
            <Chip key={id} selected={values.participants.includes(id)} onClick={() => toggleTraveler(id)}>
              {nameOf(id)}
            </Chip>
          ))}
        </div>
        {errors.participants ? (
          <span id={`${FIELD_IDS.participants}-err`} className={s.groupError} role="alert">
            {errors.participants}
          </span>
        ) : (
          <span className={s.groupHint}>全選代表全員參加</span>
        )}
      </fieldset>

      {day.variants && day.variants.length > 0 && (
        <Field label="方案" hint="選方案＝只在該方案顯示；共用＝兩個方案都會出現">
          {(p) => (
            <SelectInput {...p} value={values.variant} onChange={(e) => set('variant', e.target.value)}>
              <option value="">所有方案共用</option>
              {day.variants?.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </SelectInput>
          )}
        </Field>
      )}

      <Field label="提醒（一行一則）" hint="例如要帶的東西、預約注意事項">
        {(p) => <TextArea {...p} value={values.tips} onChange={(e) => set('tips', e.target.value)} rows={3} />}
      </Field>
    </form>
    </Sheet>
  );
}
