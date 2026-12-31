import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  buildLightboxImageUrl,
  buildOriginalDownloadUrl,
  buildVideoPreviewUrl,
} from '../../drive-gallery/lib/driveUrl';
import type { DriveMediaItem } from '../../drive-gallery/types';

type SlideshowSpeedSec = 3 | 5 | 8;
const SLIDESHOW_SPEEDS: SlideshowSpeedSec[] = [3, 5, 8];

interface Props {
  items: DriveMediaItem[];
  index: number;
  favoriteIds: Set<string>;
  enableSlideshow?: boolean;
  autoStartSlideshow?: boolean;
  coverFileId?: string;
  onChangeIndex: (nextIndex: number) => void;
  onToggleFavorite: (fileId: string) => void;
  onSetCover?: (fileId: string) => void;
  onClose: () => void;
}

export function Lightbox({
  items,
  index,
  favoriteIds,
  enableSlideshow = false,
  autoStartSlideshow = false,
  coverFileId,
  onChangeIndex,
  onToggleFavorite,
  onSetCover,
  onClose,
}: Props) {
  const item = items[index];
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [imgRetryKey, setImgRetryKey] = useState(0);

  // Slideshow & Fullscreen state
  const [isPlaying, setIsPlaying] = useState(() => Boolean(enableSlideshow && autoStartSlideshow && items.length > 1));
  const [speedSec, setSpeedSec] = useState<SlideshowSpeedSec>(5);
  const [progressPct, setProgressPct] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [heartFeedback, setHeartFeedback] = useState<{ key: number; liked: boolean } | null>(null);
  const [showShortcutHint, setShowShortcutHint] = useState(true);

  const draggingRef = useRef(false);
  const dragOriginRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const swipeOriginRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const pinchOriginDistRef = useRef<number | null>(null);
  const pinchOriginZoomRef = useRef(1);
  const lastTapRef = useRef(0);
  const hideControlsTimerRef = useRef<number | null>(null);
  const heartTimerRef = useRef<number | null>(null);

  const canPrev = index > 0;
  const canNext = index < items.length - 1;

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimerRef.current !== null) {
      window.clearTimeout(hideControlsTimerRef.current);
      hideControlsTimerRef.current = null;
    }
    if (isPlaying) {
      hideControlsTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
        hideControlsTimerRef.current = null;
      }, 3000);
    }
  }, [isPlaying]);

  const goPrev = useCallback(() => {
    if (canPrev) {
      setIsPlaying(false);
      resetZoom();
      onChangeIndex(index - 1);
    }
  }, [canPrev, index, onChangeIndex, resetZoom]);

  const goNext = useCallback(() => {
    if (canNext) {
      setIsPlaying(false);
      resetZoom();
      onChangeIndex(index + 1);
    }
  }, [canNext, index, onChangeIndex, resetZoom]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Bỏ qua trên các trình duyệt không hỗ trợ Fullscreen API (VD: iOS Safari)
    }
  }, []);

  // Theo dõi trạng thái Fullscreen & tự thoát Fullscreen khi đóng Lightbox
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  // Tự động ẩn nút điều khiển sau 3 giây không di chuột khi đang phát Slideshow
  useEffect(() => {
    if (!isPlaying) {
      setControlsVisible(true);
      if (hideControlsTimerRef.current !== null) {
        window.clearTimeout(hideControlsTimerRef.current);
        hideControlsTimerRef.current = null;
      }
      return;
    }
    revealControls();
    return () => {
      if (hideControlsTimerRef.current !== null) {
        window.clearTimeout(hideControlsTimerRef.current);
        hideControlsTimerRef.current = null;
      }
    };
  }, [isPlaying, revealControls]);

  // Tự động tạm dừng Slideshow khi người dùng chuyển sang tab trình duyệt khác
  useEffect(() => {
    if (!isPlaying) return;
    const onVisibility = () => {
      if (document.hidden) setIsPlaying(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isPlaying]);

  // Bộ đếm tiến trình & tự chuyển slide mượt mà bằng requestAnimationFrame
  useEffect(() => {
    if (!enableSlideshow || !isPlaying || items.length <= 1) {
      setProgressPct(0);
      return;
    }

    const durationMs = speedSec * 1000;
    const startTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTs;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgressPct(pct);
      if (elapsed >= durationMs) {
        const nextIdx = (index + 1) % items.length;
        onChangeIndex(nextIdx);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [enableSlideshow, isPlaying, speedSec, index, items.length, onChangeIndex]);

  const triggerToggleFavorite = useCallback(() => {
    if (!item) return;
    const nextLiked = !favoriteIds.has(item.id);
    onToggleFavorite(item.id);
    setShowShortcutHint(false);
    setHeartFeedback({ key: Date.now(), liked: nextLiked });
    if (heartTimerRef.current !== null) {
      window.clearTimeout(heartTimerRef.current);
    }
    heartTimerRef.current = window.setTimeout(() => {
      setHeartFeedback(null);
      heartTimerRef.current = null;
    }, 580);
  }, [favoriteIds, item, onToggleFavorite]);

  // Hiện thông báo nhắc phím tắt khi vừa mở Lightbox rồi tự ẩn sau 3.5s
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowShortcutHint(false);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (heartTimerRef.current !== null) {
        window.clearTimeout(heartTimerRef.current);
      }
    };
  }, []);

  // Khóa cuộn nền & hỗ trợ phím mũi tên / Esc / Space / ↑ & F (thả tim)
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsPlaying(false);
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.repeat &&
        (e.key === 'ArrowUp' || e.code === 'ArrowUp' || e.code === 'KeyF')
      ) {
        e.preventDefault();
        triggerToggleFavorite();
      } else if (enableSlideshow && (e.code === 'Space' || e.key === ' ')) {
        e.preventDefault();
        if (items.length > 1) {
          setIsPlaying((p) => !p);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enableSlideshow, goNext, goPrev, items.length, onClose, triggerToggleFavorite]);

  // Reset zoom & tải trước 2 ảnh kế tiếp + ảnh trước đó khi chuyển mục (chống nháy đen khi phát Slideshow)
  useEffect(() => {
    resetZoom();
    setImgLoaded(false);
    setImgError(false);
    setImgRetryKey(0);

    const neighbors = [
      items[index - 1],
      items[(index + 1) % items.length],
      items[(index + 2) % items.length],
    ];
    for (const nb of neighbors) {
      if (nb && nb.id !== items[index]?.id && nb.kind === 'image') {
        const pre = new Image();
        pre.referrerPolicy = 'no-referrer';
        pre.src = buildLightboxImageUrl(nb.id, 2000);
      }
    }
  }, [index, items, resetZoom]);

  if (!item) return null;

  const isFav = favoriteIds.has(item.id);
  const isCover = coverFileId === item.id;
  const clampZoom = (z: number) => Math.min(4, Math.max(1, Number(z.toFixed(2))));

  const handleWheel = (e: React.WheelEvent) => {
    if (item.kind !== 'image') return;
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((cur) => {
      const next = clampZoom(cur + delta);
      if (next > 1) setIsPlaying(false);
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (item.kind !== 'image' || zoom <= 1) return;
    draggingRef.current = true;
    dragOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current || zoom <= 1) return;
    setPan({
      x: dragOriginRef.current.panX + (e.clientX - dragOriginRef.current.x),
      y: dragOriginRef.current.panY + (e.clientY - dragOriginRef.current.y),
    });
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && item.kind === 'image') {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchOriginDistRef.current = Math.hypot(dx, dy);
      pinchOriginZoomRef.current = zoom;
      swipeOriginRef.current = null;
      return;
    }
    if (e.touches.length === 1) {
      swipeOriginRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        time: Date.now(),
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchOriginDistRef.current && item.kind === 'image') {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const next = clampZoom(pinchOriginZoomRef.current * (dist / pinchOriginDistRef.current));
      setZoom(next);
      if (next > 1) setIsPlaying(false);
      if (next === 1) setPan({ x: 0, y: 0 });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    pinchOriginDistRef.current = null;
    if (!swipeOriginRef.current || e.changedTouches.length === 0) return;

    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const dx = endX - swipeOriginRef.current.x;
    const dy = endY - swipeOriginRef.current.y;
    const dt = Date.now() - swipeOriginRef.current.time;
    swipeOriginRef.current = null;

    // Double-tap để phóng to / thu nhỏ ảnh trên điện thoại
    if (item.kind === 'image' && Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 280) {
      const now = Date.now();
      if (now - lastTapRef.current < 300) {
        if (zoom > 1) resetZoom();
        else {
          setIsPlaying(false);
          setZoom(2.2);
        }
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;
      return;
    }

    // Vuốt ngang chuyển ảnh / video khi đang ở tỷ lệ 1x
    if (zoom <= 1.05 && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3 && dt < 600) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[70] flex h-[100dvh] flex-col bg-black text-white select-none"
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
    >
      {/* Thanh tiến trình mảnh sát mép trên khi đang phát Slideshow */}
      {enableSlideshow && isPlaying && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-30 h-1 bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-sky-400 transition-[width] duration-75 ease-linear"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Thanh trên cùng (tự ẩn mượt sau 3s khi đang phát Slideshow) */}
      <div
        className={`flex items-center justify-between gap-2 border-b border-white/10 bg-black/60 px-3 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-md transition-opacity duration-300 sm:px-5 ${
          controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="num shrink-0 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-zinc-200">
            {index + 1} / {items.length}
          </span>
          <span className="hidden truncate text-xs font-semibold text-zinc-100 sm:inline sm:text-sm">
            {item.name}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* Điều khiển Slideshow (Play/Pause + tốc độ 3s/5s/8s + Fullscreen) */}
          {enableSlideshow && (
            <div className="flex items-center gap-0.5 rounded-xl border border-white/10 bg-white/5 p-0.5 sm:gap-1">
              <button
                type="button"
                disabled={items.length <= 1}
                onClick={() => setIsPlaying((p) => !p)}
                title={isPlaying ? 'Tạm dừng Slideshow (Space)' : 'Phát Slideshow (Space)'}
                className={`inline-flex h-10 w-10 items-center justify-center gap-1 rounded-lg text-xs font-bold transition disabled:opacity-40 sm:h-8 sm:w-auto sm:px-2.5 ${
                  isPlaying
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-zinc-100 hover:bg-white/10'
                }`}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 sm:h-3.5 sm:w-3.5" fill="currentColor" />
                ) : (
                  <Play className="h-4 w-4 sm:h-3.5 sm:w-3.5" fill="currentColor" />
                )}
                <span className="hidden md:inline">{isPlaying ? 'Tạm dừng' : 'Slideshow'}</span>
              </button>

              {isPlaying && items.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setSpeedSec((cur) => {
                      const nextIdx = (SLIDESHOW_SPEEDS.indexOf(cur) + 1) % SLIDESHOW_SPEEDS.length;
                      return SLIDESHOW_SPEEDS[nextIdx];
                    })
                  }
                  title="Bấm để đổi tốc độ chuyển ảnh (3s / 5s / 8s)"
                  className="num inline-flex h-10 items-center justify-center rounded-lg px-2 text-xs font-bold text-cyan-300 transition hover:bg-white/10 sm:hidden"
                >
                  {speedSec}s
                </button>
              )}

              {(isPlaying || items.length > 1) && (
                <div className="hidden items-center gap-0.5 border-l border-white/10 pl-1 sm:flex">
                  {SLIDESHOW_SPEEDS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSpeedSec(sec)}
                      title={`Chuyển ảnh mỗi ${sec} giây`}
                      className={`num rounded-md px-1.5 py-1 text-[11px] font-bold transition ${
                        speedSec === sec
                          ? 'bg-white/20 text-cyan-300'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}
                className="hidden h-8 w-8 place-items-center rounded-lg text-zinc-200 transition hover:bg-white/10 sm:grid"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}

          {item.kind === 'image' && (
            <div className="hidden items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-0.5 lg:flex">
              <button
                type="button"
                onClick={() => {
                  const next = clampZoom(zoom - 0.5);
                  setZoom(next);
                  if (next === 1) setPan({ x: 0, y: 0 });
                }}
                title="Thu nhỏ"
                className="grid h-8 w-8 place-items-center rounded-lg text-zinc-200 hover:bg-white/10"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="num w-11 text-center text-xs font-bold text-zinc-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setZoom((z) => clampZoom(z + 0.5));
                }}
                title="Phóng to"
                className="grid h-8 w-8 place-items-center rounded-lg text-zinc-200 hover:bg-white/10"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={resetZoom}
                  title="Đặt lại tỷ lệ 100%"
                  className="grid h-8 w-8 place-items-center rounded-lg text-zinc-200 hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {onSetCover && item.kind === 'image' && (
            <button
              type="button"
              onClick={() => onSetCover(item.id)}
              title={isCover ? 'Đang là ảnh bìa album (bấm để bỏ chọn)' : 'Đặt làm ảnh bìa album'}
              className={`inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition sm:h-9 sm:w-auto sm:px-3 ${
                isCover
                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                  : 'border-white/15 bg-white/5 text-zinc-200 hover:bg-white/15'
              }`}
            >
              <Star className="h-4 w-4" fill={isCover ? 'currentColor' : 'none'} />
              <span className="hidden sm:inline">{isCover ? 'Ảnh bìa' : 'Đặt làm bìa'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={triggerToggleFavorite}
            title={isFav ? 'Bỏ yêu thích (↑ hoặc F)' : 'Chọn ảnh yêu thích (↑ hoặc F)'}
            className={`inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition sm:h-9 sm:w-auto sm:px-3 ${
              isFav
                ? 'border-rose-400 bg-rose-500 text-white'
                : 'border-white/15 bg-white/5 text-zinc-200 hover:bg-white/15'
            }`}
          >
            <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
            <span className="hidden sm:inline">{isFav ? 'Đã thích' : 'Thích'}</span>
          </button>

          <a
            href={buildOriginalDownloadUrl(item.id)}
            target="_blank"
            rel="noreferrer"
            title={item.kind === 'video' ? 'Tải video gốc' : 'Tải ảnh gốc'}
            className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-zinc-100 transition hover:bg-white/15 sm:h-9 sm:w-auto sm:px-3"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">
              {item.kind === 'video' ? 'Tải video gốc' : 'Tải gốc'}
            </span>
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem"
            className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/5 text-zinc-100 transition hover:bg-rose-500/80 sm:h-9 sm:w-9"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Vùng hiển thị Ảnh hoặc Video */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-6"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {canPrev && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Mục trước"
            className={`absolute left-2 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/55 text-white transition-opacity duration-300 hover:bg-black/80 sm:left-4 ${
              controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {item.kind === 'video' ? (
          <div className="flex w-full max-w-4xl flex-col items-center gap-2">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl">
              <iframe
                key={item.id}
                src={buildVideoPreviewUrl(item.id)}
                title={item.name}
                allow="autoplay; fullscreen"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
            <p className="text-center text-[11px] text-zinc-400">
              Trình phát Google Drive — dùng nút mũi tên hai bên hoặc tải video gốc nếu cần chất lượng cao nhất.
            </p>
          </div>
        ) : (
          <div className="relative flex max-h-full max-w-full items-center justify-center">
            {!imgLoaded && !imgError && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-cyan-400" />
              </div>
            )}
            {imgError ? (
              <div className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/15 bg-zinc-900/90 px-6 py-5 text-center">
                <p className="text-xs font-semibold text-zinc-200">
                  Không tải được bản ảnh nét cao cho tệp này.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setImgError(false);
                      setImgLoaded(false);
                      setImgRetryKey((k) => k + 1);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Thử tải lại
                  </button>
                  <a
                    href={buildOriginalDownloadUrl(item.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Mở ảnh gốc
                  </a>
                </div>
              </div>
            ) : (
              <img
                key={`${item.id}-${imgRetryKey}`}
                src={buildLightboxImageUrl(item.id, 2000)}
                alt={item.name}
                referrerPolicy="no-referrer"
                draggable={false}
                onLoad={() => setImgLoaded(true)}
                onError={() => {
                  setImgLoaded(true);
                  setImgError(true);
                }}
                onDoubleClick={() => {
                  if (zoom > 1) resetZoom();
                  else {
                    setIsPlaying(false);
                    setZoom(2.2);
                  }
                }}
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  cursor: zoom > 1 ? 'grab' : 'zoom-in',
                }}
                className={`max-h-[82vh] max-w-[92vw] rounded-lg object-contain transition-opacity duration-300 ${
                  imgLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}
          </div>
        )}

        {canNext && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Mục tiếp theo"
            className={`absolute right-2 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/55 text-white transition-opacity duration-300 hover:bg-black/80 sm:right-4 ${
              controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}

        {heartFeedback && (
          <div
            key={heartFeedback.key}
            aria-hidden="true"
            className="ktit-heart-pop pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
          >
            <div
              className={`grid h-24 w-24 place-items-center rounded-full shadow-2xl backdrop-blur-md ${
                heartFeedback.liked
                  ? 'bg-rose-500/25 ring-1 ring-rose-400/50'
                  : 'bg-black/55 ring-1 ring-white/25'
              }`}
            >
              <Heart
                className={`h-12 w-12 drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
                  heartFeedback.liked ? 'text-rose-500' : 'text-white/80'
                }`}
                fill={heartFeedback.liked ? 'currentColor' : 'none'}
                strokeWidth={2.2}
              />
            </div>
          </div>
        )}

        {/* Thông báo nhỏ nhắc phím tắt khi mới mở Lightbox (chỉ hiện trên màn hình có bàn phím) */}
        <div
          aria-live="polite"
          className={`pointer-events-none absolute bottom-5 left-1/2 z-30 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-black/75 px-3.5 py-1.5 text-xs font-medium text-zinc-200 shadow-lg backdrop-blur-md transition-all duration-300 sm:inline-flex ${
            showShortcutHint ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}
        >
          <Heart className="h-3.5 w-3.5 shrink-0 text-rose-400" fill="currentColor" />
          <span>
            Bấm{' '}
            <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
              ↑
            </kbd>{' '}
            hoặc{' '}
            <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
              F
            </kbd>{' '}
            để thả tim nhanh
          </span>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
