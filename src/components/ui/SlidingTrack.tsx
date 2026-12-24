import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface ThumbRect {
  left: number;
  top: number;
  width: number;
  height: number;
  ready: boolean;
}

export interface SlidingTrackProps {
  /** Chỉ số (0-based) của nút đang chọn trong danh sách phần tử con trực tiếp */
  activeIndex: number;
  /** Key phụ để đo lại khi nhãn nút thay đổi động (VD: đổi giữa 15s/30s và 10/25 từ) */
  measureKey?: string | number;
  className?: string;
  thumbClassName?: string;
  role?: string;
  ariaLabel?: string;
  children: ReactNode;
}

/**
 * Khung Segmented Control có cục trượt lò xo (.ktit-seg-thumb) nhảy mượt qua lại
 * theo vị trí thực tế (offsetLeft/Top/Width/Height) của phần tử con đang chọn.
 * Hỗ trợ cả 1 hàng (flex/grid), nhiều hàng (grid-cols-2 / flex-wrap) và input tùy chỉnh.
 */
export function SlidingTrack({
  activeIndex,
  measureKey,
  className = '',
  thumbClassName = 'is-themed',
  role,
  ariaLabel,
  children,
}: SlidingTrackProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  const hasMountedRef = useRef(false);
  const prevIndexRef = useRef(activeIndex);
  const lastSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const raf1Ref = useRef<number | null>(null);
  const raf2Ref = useRef<number | null>(null);

  const [thumb, setThumb] = useState<ThumbRect>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    ready: false,
  });
  const [instant, setInstant] = useState(true);

  const cancelRafs = () => {
    if (raf1Ref.current !== null) {
      window.cancelAnimationFrame(raf1Ref.current);
      raf1Ref.current = null;
    }
    if (raf2Ref.current !== null) {
      window.cancelAnimationFrame(raf2Ref.current);
      raf2Ref.current = null;
    }
  };

  const armTransitionAfterPaint = () => {
    cancelRafs();
    raf1Ref.current = window.requestAnimationFrame(() => {
      raf1Ref.current = null;
      raf2Ref.current = window.requestAnimationFrame(() => {
        raf2Ref.current = null;
        setInstant(false);
      });
    });
  };

  const readThumbFor = (idx: number): ThumbRect | null => {
    const el = containerRef.current;
    if (!el || idx < 0) return null;
    const items = Array.from(el.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && !child.classList.contains('ktit-seg-thumb'),
    );
    const target = items[idx];
    if (!target) return null;
    return {
      left: target.offsetLeft,
      top: target.offsetTop,
      width: target.offsetWidth,
      height: target.offsetHeight,
      ready: target.offsetWidth > 0 && target.offsetHeight > 0,
    };
  };

  useLayoutEffect(() => {
    const next = readThumbFor(activeIndex);
    if (!next) {
      setThumb((cur) => (cur.ready ? { ...cur, ready: false } : cur));
      return;
    }

    const indexChanged = prevIndexRef.current !== activeIndex;
    prevIndexRef.current = activeIndex;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      const el = containerRef.current;
      if (el) {
        lastSizeRef.current = { w: el.clientWidth, h: el.clientHeight };
      }
      setInstant(true);
      setThumb(next);
      armTransitionAfterPaint();
    } else if (indexChanged) {
      cancelRafs();
      setInstant(false);
      setThumb(next);
    } else {
      // measureKey đổi (ví dụ đổi chữ nút) -> cập nhật kích thước mượt
      setThumb(next);
    }
  }, [activeIndex, measureKey]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Đảm bảo transition luôn được bật lại sau mount (tránh bị kẹt is-instant trong React StrictMode)
    armTransitionAfterPaint();

    const syncInstant = () => {
      const next = readThumbFor(activeIndexRef.current);
      if (!next) return;
      setInstant(true);
      setThumb(next);
      armTransitionAfterPaint();
    };

    const handleResize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w === lastSizeRef.current.w && h === lastSizeRef.current.h) return;
      lastSizeRef.current = { w, h };
      syncInstant();
    };

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(handleResize);
      observer.observe(el);
    } else {
      window.addEventListener('resize', handleResize);
    }

    let cancelled = false;
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      void document.fonts.ready.then(() => {
        if (!cancelled) syncInstant();
      });
    }

    return () => {
      cancelled = true;
      cancelRafs();
      if (observer) {
        observer.disconnect();
      } else {
        window.removeEventListener('resize', handleResize);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role={role}
      aria-label={ariaLabel}
      data-sliding="true"
      className={`relative ${className}`}
    >
      <span
        aria-hidden="true"
        className={`ktit-seg-thumb${instant ? ' is-instant' : ''} ${thumbClassName}`}
        style={{
          width: `${thumb.width}px`,
          height: `${thumb.height}px`,
          transform: `translate3d(${thumb.left}px, ${thumb.top}px, 0)`,
          opacity: thumb.ready ? 1 : 0,
        }}
      />
      {children}
    </div>
  );
}
