// PWA：正式建置才註冊 service worker；沙盒（例如 Artifact）不支援時安靜略過
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  import('virtual:pwa-register')
    .then(({ registerSW }) => registerSW({ immediate: true }))
    .catch(() => {
      /* 不支援 service worker 的環境：App 照常運作，只是不能離線 */
    });
}
