import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

export interface SlidingSegmentOption {
  id: string | number;
  label: ReactNode;
}

interface SlidingSegmentBarProps {
  options: SlidingSegmentOption[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  ariaLabel: string;
  containerClassName: string;
  thumbClassName: string;
  getButtonClassName: (isSelected: boolean, index: number) => string;
}

interface ThumbRect {
  left: number;
  top: number;
  width: number;
  height: number;
  ready: boolean;
}

/**
 * Thanh chọn phân đoạn có viên nền (thumb) trượt lò xo qua lại (cảm hứng Lucian #423),
 * tự đo kích thước thực tế từng nút nên tương thích tốt với 2, 3, 4+ kỳ hạn và responsive.
 */
export function SlidingSegmentBar({
  options,
  selectedIndex,
  onSelect,
  ariaLabel,
  containerClassName,
  thumbClassName,
  getButtonClassName,
}: SlidingSegmentBarProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndexRef = useRef(selectedIndex);
  selectedIndexRef.current = selectedIndex;

  const hasMountedRef = useRef(false);
  const prevIndexRef = useRef(selectedIndex);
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

  const readThumbFor = (idx: number): ThumbRect | null => {
    const btn = btnRefs.current[idx];
    if (!btn) return null;
    return {
      left: btn.offsetLeft,
      top: btn.offsetTop,
      width: btn.offsetWidth,
      height: btn.offsetHeight,
      ready: btn.offsetWidth > 0 && btn.offsetHeight > 0,
    };
  };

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

  const armTransitionNextFrame = () => {
    cancelRafs();
    raf1Ref.current = window.requestAnimationFrame(() => {
      raf1Ref.current = null;
      raf2Ref.current = window.requestAnimationFrame(() => {
        raf2Ref.current = null;
        setInstant(false);
      });
    });
  };

  // Đo vị trí thumb khi mount lần đầu (không trượt) và khi đổi selectedIndex (trượt lò xo)
  useLayoutEffect(() => {
    const next = readThumbFor(selectedIndex);
    if (!next) return;

    const indexChanged = prevIndexRef.current !== selectedIndex;
    prevIndexRef.current = selectedIndex;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      const el = containerRef.current;
      if (el) {
        lastSizeRef.current = { w: el.clientWidth, h: el.clientHeight };
      }
      setInstant(true);
      setThumb(next);
      armTransitionNextFrame();
    } else if (indexChanged) {
      cancelRafs();
      setInstant(false);
      setThumb(next);
    } else {
      setThumb(next);
    }
  }, [selectedIndex, options.length]);

  // Chỉ tạo ResizeObserver 1 lần duy nhất; chỉ đo lại khi kích thước khung THỰC SỰ đổi
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Luôn bật lại transition sau mount (tránh bị kẹt is-instant trong StrictMode)
    armTransitionNextFrame();

    const syncInstant = () => {
      const next = readThumbFor(selectedIndexRef.current);
      if (!next) return;
      setInstant(true);
      setThumb(next);
      armTransitionNextFrame();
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

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (options.length <= 1) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % options.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + options.length) % options.length;
    }
    if (nextIdx >= 0) {
      e.preventDefault();
      onSelect(nextIdx);
      btnRefs.current[nextIdx]?.focus({ preventScroll: true });
    }
  };

  return (
    <div
      ref={containerRef}
      role="radiogroup"
      aria-label={ariaLabel}
      className={`relative ${containerClassName}`}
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
      {options.map((opt, idx) => {
        const isSelected = idx === selectedIndex;
        return (
          <button
            key={opt.id}
            ref={(node) => {
              btnRefs.current[idx] = node;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(idx)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`relative z-[1] ${getButtonClassName(isSelected, idx)}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
