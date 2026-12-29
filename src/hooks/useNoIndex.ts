import { useEffect } from 'react';

/**
 * Gắn thẻ `<meta name="robots" content="noindex, nofollow">` cho các route nội bộ,
 * trang preview, album chia sẻ riêng tư hoặc trang QR độc lập, và khôi phục khi rời trang.
 */
export function useNoIndex(active = true) {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    const prevContent = meta.content;
    meta.content = 'noindex, nofollow';

    return () => {
      if (created && meta) {
        meta.remove();
      } else if (meta) {
        meta.content = prevContent;
      }
    };
  }, [active]);
}
