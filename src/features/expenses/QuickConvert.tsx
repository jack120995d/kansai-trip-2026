import { useState } from 'react';
import { formatTWD, parseAmount } from '@/lib/money';
import { Card, Field, SectionHeader, TextInput } from '@/ui';
import s from './Expenses.module.css';

type Side = 'jpy' | 'twd';

function show(n: number): string {
  return String(Math.round(n));
}

/** 快速換算：日圓 ↔ 台幣雙向輸入。只存「正在輸入的那一欄」，另一欄由匯率即時算出 */
export function QuickConvert({ rate }: { rate: number }) {
  const [state, setState] = useState<{ side: Side; text: string }>({ side: 'jpy', text: '' });
  const n = parseAmount(state.text);

  let jpyText = '';
  let twdText = '';
  if (state.side === 'jpy') {
    jpyText = state.text;
    twdText = n === null ? '' : show(n * rate);
  } else {
    twdText = state.text;
    jpyText = n === null || rate <= 0 ? '' : show(n / rate);
  }

  return (
    <section className={s.block} aria-label="快速換算">
      <SectionHeader eyebrow="Converter" title="快速換算" />
      <Card className={s.block}>
        <div className={s.convert}>
          <Field label="日圓 JPY">
            {(p) => (
              <TextInput
                {...p}
                className="num"
                inputMode="decimal"
                autoComplete="off"
                placeholder="例如 5000"
                value={jpyText}
                onChange={(e) => setState({ side: 'jpy', text: e.target.value })}
              />
            )}
          </Field>
          <Field label="台幣 TWD">
            {(p) => (
              <TextInput
                {...p}
                className="num"
                inputMode="decimal"
                autoComplete="off"
                placeholder="例如 1000"
                value={twdText}
                onChange={(e) => setState({ side: 'twd', text: e.target.value })}
              />
            )}
          </Field>
        </div>
        <p className={`${s.small} num`}>
          以 1 JPY = {rate.toFixed(4)} TWD 換算，兩邊都可以輸入・參考：¥10,000 約 {formatTWD(10000 * rate)}
        </p>
      </Card>
    </section>
  );
}
