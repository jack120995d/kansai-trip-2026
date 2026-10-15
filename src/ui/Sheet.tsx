import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { IconButton } from './Button';
import s from './ui.module.css';

let openCount = 0;

/**
 * 底部面板（手機）／置中對話框（≥720px）。Esc 或點背景關閉，開啟時鎖住背景捲動。
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  headerAction,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  headerAction?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    openCount++;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    // 只聚焦明確標了 data-autofocus 的欄位（手機上自動聚焦輸入框會直接跳出鍵盤），否則聚焦面板本身
    // 用 setTimeout 而不是 requestAnimationFrame：分頁在背景時 rAF 會暫停，焦點就跑不進去
    const focusTimer = setTimeout(() => {
      const target = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current;
      target?.focus({ preventScroll: true });
    }, 0);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      openCount--;
      if (openCount <= 0) document.body.style.overflow = '';
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className={s.sheetRoot}>
      <div className={s.sheetBackdrop} onClick={onClose} aria-hidden="true" />
      <div ref={panel} className={s.sheet} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className={s.sheetHandle} aria-hidden="true" />
        <div className={s.sheetHeader}>
          <h2 id={titleId} className={s.sheetTitle}>
            {title}
          </h2>
          {headerAction}
          <IconButton label="關閉" icon={<X />} onClick={onClose} />
        </div>
        <div className={s.sheetBody}>{children}</div>
        {footer && <div className={s.sheetFooter}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
