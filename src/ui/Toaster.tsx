import { useUI } from '@/store/useUI';
import s from './ui.module.css';

export function Toaster() {
  const toasts = useUI((st) => st.toasts);
  const dismiss = useUI((st) => st.dismissToast);
  return (
    <div className={s.toaster} aria-live="polite" role="status">
      {toasts.map((t) => (
        <div key={t.id} className={[s.toast, t.tone === 'error' && s.toastError, t.tone === 'success' && s.toastSuccess].filter(Boolean).join(' ')}>
          <p>{t.message}</p>
          {t.action && (
            <button
              type="button"
              className={s.toastAction}
              onClick={() => {
                t.action?.run();
                dismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** 在元件外呼叫 toast 的捷徑 */
export const toast = (...args: Parameters<ReturnType<typeof useUI.getState>['toast']>) => useUI.getState().toast(...args);
