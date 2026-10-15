import { useRef } from 'react';
import { Phone } from 'lucide-react';
import { SectionHeader } from '@/ui';
import { CopyButton } from './CopyButton';
import { cx } from './util';
import s from './dashboard.module.css';

interface Contact {
  id: string;
  label: string;
  number: string;
  note?: string;
}

const CONTACTS: Contact[] = [
  { id: 'police', label: '警察', number: '110' },
  { id: 'fire', label: '救護／消防', number: '119' },
  { id: 'jnto', label: 'JNTO 訪日外國旅客熱線', number: '050-3816-2787', note: '24 小時服務，可用中文' },
  {
    id: 'mofa',
    label: '外交部旅外國人急難救助全球免付費專線',
    number: '800-0885-0885',
    note: '各國撥打前碼不同，出發前至外交部領事事務局網站確認',
  },
];

/** 緊急資訊：號碼是可選取的文字＋複製鈕，tel: 連結只是輔助 */
export function EmergencyCard() {
  return (
    <section className={s.section} id="dash-emergency" aria-labelledby="dash-emergency-title">
      <SectionHeader eyebrow="緊急資訊" id="dash-emergency-title" title="緊急電話" />
      <ul className={s.emList}>
        {CONTACTS.map((c) => (
          <EmergencyRow key={c.id} contact={c} />
        ))}
      </ul>
    </section>
  );
}

function EmergencyRow({ contact: c }: { contact: Contact }) {
  const numRef = useRef<HTMLSpanElement>(null);
  const tel = c.number.replace(/[^0-9+]/g, '');
  return (
    <li className={s.emRow}>
      <div className={s.emInfo}>
        <p className={s.emLabel}>{c.label}</p>
        {c.note && <p className={s.emNote}>{c.note}</p>}
      </div>
      <div className={s.emDial}>
        <span className={cx('num', s.emNumber)} ref={numRef}>
          {c.number}
        </span>
        <CopyButton text={c.number} label={`複製 ${c.label} 電話 ${c.number}`} getTarget={() => numRef.current} doneMessage={`已複製 ${c.number}`} />
        <a className={s.telLink} href={`tel:${tel}`} aria-label={`撥打 ${c.label} ${c.number}`} title="用手機撥打">
          <Phone aria-hidden="true" />
        </a>
      </div>
    </li>
  );
}
