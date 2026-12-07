import { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { Button, SectionHeader, Sheet } from '@/ui';
import s from './dashboard.module.css';

interface Phrase {
  id: string;
  /** 日文，依語意斷行顯示；串起來就是完整句子 */
  lines: string[];
  zh: string;
  when: string;
}

const PHRASES: Phrase[] = [
  {
    id: 'raw',
    lines: ['生ものは食べられません。', '（刺身・生卵など）', 'よく火を通してください。'],
    zh: '有人不能吃生食（生魚片、生雞蛋等），請務必完全煮熟。',
    when: '點餐、買小吃、黑門市場攤位',
  },
  {
    id: 'well',
    lines: ['ウェルダンでお願いします。'],
    zh: '牛排請煎全熟。',
    when: '神戶牛、鐵板燒、牛排',
  },
];

const EMERGENCY_PHRASES: Phrase[] = [
  { id: 'ambulance', when: '叫救護車', lines: ['救急車を呼んでください。'], zh: '請幫我叫救護車。' },
  { id: 'police', when: '報警', lines: ['警察を呼んでください。'], zh: '請幫我報警。' },
  { id: 'lost', when: '和家人走散', lines: ['家族とはぐれました。', '連絡するのを手伝っていただけますか？'], zh: '我和家人走散了，可以幫我聯絡家人嗎？' },
  { id: 'unwell', when: '身體不舒服', lines: ['具合が悪いです。', '近くの病院を教えてください。'], zh: '我身體不舒服，請告訴我附近的醫院在哪裡。' },
];

/** 給店員看：媽媽不吃生食。大字日文，按鈕可全版放大 */
export function StaffCard({ pickerOpen, onClosePicker }: { pickerOpen: boolean; onClosePicker: () => void }) {
  const [shown, setShown] = useState<Phrase | null>(null);
  const close = () => {
    setShown(null);
    onClosePicker();
  };
  return (
    <section className={s.section} id="dash-staff" aria-labelledby="dash-staff-title">
      <SectionHeader eyebrow="媽媽不吃生食" id="dash-staff-title" title="給店員看" />
      <div className={s.staff}>
        {PHRASES.map((p) => (
          <div key={p.id} className={s.staffItem}>
            <p className={s.staffWhen}>{p.when}</p>
            <p className={s.staffJa} lang="ja">
              {p.lines.map((l) => (
                <span key={l} className={s.staffLine}>
                  {l}
                </span>
              ))}
            </p>
            <p className={s.staffZh}>{p.zh}</p>
            <Button icon={<Maximize2 />} onClick={() => setShown(p)}>
              放大給店員看
            </Button>
          </div>
        ))}
      </div>

      <Sheet open={pickerOpen || shown != null} onClose={close} title={shown?.when ?? '日文卡'}>
        {shown ? (
          <div className={s.staffBig}>
            <p className={s.staffBigJa} lang="ja">
              {shown.lines.map((l) => (
                <span key={l} className={s.staffBigLine}>
                  {l}
                </span>
              ))}
            </p>
            <p className={s.staffBigZh}>{shown.zh}</p>
            {pickerOpen && <Button onClick={() => setShown(null)}>返回日文卡</Button>}
          </div>
        ) : (
          <div className={s.staff}>
            <h3>用餐</h3>
            {PHRASES.map((phrase) => (
              <Button key={phrase.id} onClick={() => setShown(phrase)}>{phrase.id === 'raw' ? '請煮熟' : '牛排全熟'}</Button>
            ))}
            <h3>緊急情境</h3>
            {EMERGENCY_PHRASES.map((phrase) => (
              <Button key={phrase.id} onClick={() => setShown(phrase)}>{phrase.when}</Button>
            ))}
          </div>
        )}
      </Sheet>
    </section>
  );
}
