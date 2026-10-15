import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import s from './ui.module.css';

/**
 * 表單欄位外框：label＋控制項＋提示/錯誤。children 是一個函式，拿到 id 與 aria 屬性後渲染控制項。
 * 用法：<Field label="金額" error={err}>{(p) => <TextInput {...p} value=… />}</Field>
 */
export function Field({
  label,
  hint,
  error,
  children,
  id: idProp,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  id?: string;
  children: (p: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode;
}) {
  const auto = useId();
  const id = idProp ?? `f${auto.replace(/:/g, '')}`;
  const descId = hint || error ? `${id}-desc` : undefined;
  return (
    <div className={s.field}>
      <label htmlFor={id} className={s.label}>
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': descId })}
      {error ? (
        <span id={descId} className={s.error} role="alert">
          {error}
        </span>
      ) : hint ? (
        <span id={descId} className={s.hint}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput({ className, ...rest }, ref) {
  return <input ref={ref} className={[s.input, className].filter(Boolean).join(' ')} {...rest} />;
});

export const SelectInput = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function SelectInput({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={[s.input, className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </select>
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={[s.input, className].filter(Boolean).join(' ')} {...rest} />;
});
