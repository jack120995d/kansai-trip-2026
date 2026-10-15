import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import s from './ui.module.css';

export type Tone = 'neutral' | 'accent' | 'maple' | 'moss' | 'gold';

/* ───────── Card ───────── */
export function Card({
  as: As = 'div',
  padded = true,
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: 'div' | 'section' | 'article' | 'li'; padded?: boolean }) {
  return (
    <As className={[s.card, padded && s.cardPad, className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </As>
  );
}

/** 整張可點的卡片（用 button 元素，鍵盤可操作） */
export function CardButton({ className, children, type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={[s.card, s.cardPad, s.cardInteractive, className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </button>
  );
}

/* ───────── Chip（篩選切換） ───────── */
export function Chip({
  selected,
  icon,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; icon?: ReactNode }) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={[s.chip, selected && s.chipSelected, className].filter(Boolean).join(' ')}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

/* ───────── Badge（狀態標籤） ───────── */
export function Badge({ tone = 'neutral', icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={[s.badge, s[`tone-${tone}`], className].filter(Boolean).join(' ')}>
      {icon}
      {children}
    </span>
  );
}

/* ───────── Segmented control ───────── */
export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={[s.segmented, className].filter(Boolean).join(' ')}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={[s.segment, o.value === value && s.segmentActive].filter(Boolean).join(' ')}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ───────── EmptyState ───────── */
export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className={s.empty}>
      {icon && <div className={s.emptyIcon}>{icon}</div>}
      <p className={s.emptyTitle}>{title}</p>
      {body && <p className={s.emptyBody}>{body}</p>}
      {action}
    </div>
  );
}

/* ───────── ProgressBar ───────── */
export function ProgressBar({ value, label, warnAt = 0.85 }: { value: number; label: string; warnAt?: number }) {
  const pct = Math.max(0, Math.min(1, value));
  const cls = [s.progressBar, value > 1 ? s.progressOver : value >= warnAt ? s.progressWarn : ''].filter(Boolean).join(' ');
  return (
    <div className={s.progress} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div className={cls} style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

/* ───────── SectionHeader ───────── */
export function SectionHeader({ eyebrow, title, action, id }: { eyebrow?: string; title: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className={s.section}>
      <div>
        {eyebrow && <div className={s.sectionEyebrow}>{eyebrow}</div>}
        <h2 className={s.sectionTitle} id={id}>
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}
