import { useSyncExternalStore } from 'react';

type OfflineStatus = 'disabled' | 'preparing' | 'ready' | 'failed';
let status: OfflineStatus = import.meta.env.PROD ? 'preparing' : 'disabled';
const listeners = new Set<() => void>();

function setStatus(next: OfflineStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useOfflineStatus() {
  return useSyncExternalStore(subscribe, () => status);
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) {
    setStatus('failed');
    return;
  }

  const worker = navigator.serviceWorker;
  let timeout: number | undefined;
  let checking = false;
  let installing: ServiceWorker | null = null;
  let failed = false;

  const registrationFailed = () => {
    failed = true;
    window.clearTimeout(timeout);
    setStatus('failed');
  };
  const preparing = () => {
    window.clearTimeout(timeout);
    setStatus('preparing');
    timeout = window.setTimeout(registrationFailed, 30_000);
  };
  const checkController = () => {
    if (checking || installing || failed || !worker.controller) return;
    window.clearTimeout(timeout);
    setStatus('ready');
  };

  worker.addEventListener('controllerchange', () => {
    if (worker.controller) failed = false;
    checkController();
  });

  const register = () => {
    checking = true;
    preparing();
    import('virtual:pwa-register')
      .then(({ registerSW }) => registerSW({
        immediate: true,
        onRegisterError: registrationFailed,
        onRegisteredSW: async (_url, registration) => {
          if (!registration) {
            registrationFailed();
            return;
          }
          const watchInstall = () => {
            const pending = registration.installing ?? registration.waiting;
            if (!pending || pending === installing) return;
            installing = pending;
            failed = false;
            preparing();
            const onState = () => {
              if (pending.state !== 'redundant' && pending.state !== 'activated') return;
              pending.removeEventListener('statechange', onState);
              if (installing !== pending) return;
              installing = null;
              if (pending.state === 'redundant') registrationFailed();
              else {
                failed = false;
                checkController();
              }
            };
            pending.addEventListener('statechange', onState);
            onState();
          };
          registration.addEventListener('updatefound', watchInstall);
          watchInstall();
          try {
            // 有舊 controller 時，register 仍可能成功。主動檢查才能收到新版下載錯誤。
            if (worker.controller && !installing && navigator.onLine) await registration.update();
            watchInstall();
          } catch {
            registrationFailed();
          } finally {
            checking = false;
            checkController();
          }
        },
      }))
      .catch(registrationFailed);
  };

  if (!navigator.onLine && worker.controller) {
    checkController();
    window.addEventListener('online', register, { once: true });
  } else {
    register();
  }
}
