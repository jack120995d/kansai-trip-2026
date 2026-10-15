import { useEffect, useRef, useState } from 'react';
import { getWikiPhoto, type WikiPhoto } from '@/lib/wiki';
import s from './ui.module.css';

/**
 * 景點照片：進入畫面才去抓日文維基百科縮圖；抓不到（離線、沙盒、無條目）就顯示主題插畫＋名稱首字。
 * width 是畫面上的 CSS 寬度，會乘上裝置像素比後挑最接近的標準縮圖尺寸。
 */
export function PlaceImage({
  wiki,
  name,
  ratio = '16 / 9',
  width = 360,
  className,
  showCredit = true,
}: {
  wiki?: string;
  name: string;
  ratio?: string;
  width?: number;
  className?: string;
  showCredit?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<WikiPhoto | null>(null);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    setPhoto(null);
    setSrc(null);
    if (!wiki || !ref.current) return;
    let cancelled = false;
    const el = ref.current;
    const dpr = Math.min(2.5, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const load = () =>
      // 上限 960px：旅途中多半用手機網路，夠清楚即可
      getWikiPhoto(wiki, Math.min(960, Math.round(width * dpr))).then((p) => {
        if (cancelled) return;
        setPhoto(p);
        setSrc(p?.src ?? null);
      });
    if (typeof IntersectionObserver === 'undefined') {
      load();
      return () => {
        cancelled = true;
      };
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          load();
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [wiki, width]);

  // 標準尺寸縮圖失敗時，退回 API 原本給的縮圖；再失敗才顯示插畫
  const onError = () => setSrc((cur) => (photo && cur !== photo.fallbackSrc ? photo.fallbackSrc : null));

  const glyph = Array.from(name.replace(/^(JR|地鐵|計程車)\s*/, ''))[0] ?? '旅';

  return (
    <div ref={ref} className={[s.photo, className].filter(Boolean).join(' ')} style={{ aspectRatio: ratio }}>
      {!src && (
        <div className={s.photoFallback} aria-hidden="true">
          <span className={s.photoGlyph}>{glyph}</span>
        </div>
      )}
      {src && photo && (
        <>
          <img src={src} alt={name} loading="lazy" decoding="async" onError={onError} />
          {showCredit && (
            <a className={s.photoCredit} href={photo.pageUrl} target="_blank" rel="noreferrer">
              Wikipedia
            </a>
          )}
        </>
      )}
    </div>
  );
}
