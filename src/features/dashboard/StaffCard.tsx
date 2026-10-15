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

/** 給店員看：媽媽不吃生食。大字日文，按鈕可全版放大 */
export function StaffCard() {
  const [shown, setShown] = useState<Phrase | null>(null);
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

      <Sheet open={shown != null} onClose={() => setShown(null)} title="給店員看">
        {shown && (
          <div className={s.staffBig}>
            <p className={s.staffBigJa} lang="ja">
              {shown.lines.map((l) => (
                <span key={l} className={s.staffBigLine}>
                  {l}
                </span>
              ))}
            </p>
            <p className={s.staffBigZh}>{shown.zh}</p>
          </div>
        )}
      </Sheet>
    </section>
  );
}
