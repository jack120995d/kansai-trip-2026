import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button, IconButton } from './Button';
import s from './ui.module.css';

const openPanels: HTMLDivElement[] = [];
let previousOverflow = '';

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
  confirmOnClose = false,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode | ((requestClose: () => void) => ReactNode);
  headerAction?: ReactNode;
  confirmOnClose?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);
  const titleId = useId();
  const requestClose = () => {
    if (confirmOnClose) setConfirming((current) => !current);
    else onClose();
  };
  const onCloseRef = useRef(requestClose);
  onCloseRef.current = requestClose;

  useEffect(() => {
    const element = panel.current;
    const container = root.current;
    if (!open || !element || !container) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    if (!openPanels.length) previousOverflow = document.body.style.overflow;
    openPanels.push(element);
    document.body.style.overflow = 'hidden';
    const viewport = window.visualViewport;
    const updateViewport = () => {
      if (!viewport || viewport.scale !== 1) {
        container.style.removeProperty('--sheet-height');
        container.style.removeProperty('--sheet-top');
        return;
      }
      container.style.setProperty('--sheet-height', `${viewport.height}px`);
      container.style.setProperty('--sheet-top', `${viewport.offsetTop}px`);
    };
    updateViewport();
    viewport?.addEventListener('resize', updateViewport);
    viewport?.addEventListener('scroll', updateViewport);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openPanels.at(-1) === element) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    // 只聚焦明確標了 data-autofocus 的欄位（手機上自動聚焦輸入框會直接跳出鍵盤），否則聚焦面板本身
    // 用 setTimeout 而不是 requestAnimationFrame：分頁在背景時 rAF 會暫停，焦點就跑不進去
    const focusTimer = setTimeout(() => {
      const target = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current;
      if (openPanels.at(-1) === element) target?.focus({ preventScroll: true });
    }, 0);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      viewport?.removeEventListener('resize', updateViewport);
      viewport?.removeEventListener('scroll', updateViewport);
      const wasTop = openPanels.at(-1) === element;
      openPanels.splice(openPanels.indexOf(element), 1);
      if (!openPanels.length) document.body.style.overflow = previousOverflow;
      if (wasTop) prevFocus?.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (confirming) {
      panel.current?.querySelector<HTMLElement>('[data-keep-editing]')?.focus({ preventScroll: true });
    }
  }, [confirming]);

  if (!open) return null;
  return createPortal(
    <div ref={root} className={s.sheetRoot}>
      <div className={s.sheetBackdrop} onClick={requestClose} aria-hidden="true" />
      <div ref={panel} className={s.sheet} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className={s.sheetHandle} aria-hidden="true" />
        <div className={s.sheetHeader}>
          <h2 id={titleId} className={s.sheetTitle}>
            {title}
          </h2>
          {headerAction}
          <IconButton label="關閉" icon={<X />} onClick={requestClose} />
        </div>
        <div className={s.sheetBody} hidden={confirming}>{children}</div>
        {confirming ? (
          <>
            <div className={s.sheetBody} role="alert">變更尚未儲存。要繼續編輯，還是捨棄變更？</div>
            <div className={s.sheetFooter}>
              <Button data-keep-editing onClick={() => {
                setConfirming(false);
                panel.current?.focus({ preventScroll: true });
              }}>繼續編輯</Button>
              <Button variant="danger" onClick={() => { setConfirming(false); onClose(); }}>捨棄變更</Button>
            </div>
          </>
        ) : footer && <div className={s.sheetFooter}>{typeof footer === 'function' ? footer(requestClose) : footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
