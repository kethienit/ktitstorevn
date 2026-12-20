import { Heart, ImageOff, Play, Star } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildThumbUrl, formatVideoDuration } from '../../drive-gallery/lib/driveUrl';
import type { GalleryLayoutMode } from '../../drive-gallery/types';
import type { DriveMediaItemUpdate } from '../lib/driveApiUpdate';

export type GalleryColumnCount = 2 | 3 | 4 | 5;

interface Props {
  items: DriveMediaItemUpdate[];
  layoutMode: GalleryLayoutMode;
  columns: GalleryColumnCount;
  favoriteIds: Set<string>;
  compareMode: boolean;
  compareIds: string[];
  coverFileId?: string;
  onToggleFavorite: (fileId: string) => void;
  onToggleCompare: (fileId: string) => void;
  onSetCover?: (fileId: string) => void;
  onImageDimensionsLoaded?: (fileId: string, naturalWidth: number, naturalHeight: number) => void;
  onOpenLightbox: (index: number) => void;
}

const PAGE_BATCH = 60;

// Bảng class Tailwind CỐ ĐỊNH hoàn toàn (tránh bị Purge khi build production) — chia đúng số cột người dùng bấm
const GRID_COLS_CLASS: Record<GalleryColumnCount, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

// Masonry xếp ngang đúng theo số cột người dùng bấm
const MASONRY_FLEX_GRID_CLASS: Record<GalleryColumnCount, string> = {
  2: 'grid grid-cols-2 gap-2.5 sm:gap-3 items-start',
  3: 'grid grid-cols-3 gap-2.5 sm:gap-3 items-start',
  4: 'grid grid-cols-4 gap-2.5 sm:gap-3 items-start',
  5: 'grid grid-cols-5 gap-2.5 sm:gap-3 items-start',
};

function MediaTile({
  item,
  index,
  layoutMode,
  isFavorite,
  isCover,
  compareMode,
  compareOrder,
  onToggleFavorite,
  onToggleCompare,
  onSetCover,
  onImageDimensionsLoaded,
  onOpenLightbox,
}: {
  item: DriveMediaItemUpdate;
  index: number;
  layoutMode: GalleryLayoutMode;
  isFavorite: boolean;
  isCover: boolean;
  compareMode: boolean;
  compareOrder: number; // 0 = chưa chọn, 1 hoặc 2 = thứ tự so sánh
  onToggleFavorite: (fileId: string) => void;
  onToggleCompare: (fileId: string) => void;
  onSetCover?: (fileId: string) => void;
  onImageDimensionsLoaded?: (fileId: string, naturalWidth: number, naturalHeight: number) => void;
  onOpenLightbox: (index: number) => void;
}) {
  const [failed, setFailed] = useState(false);
  const durationLabel = item.kind === 'video' ? formatVideoDuration(item.durationMillis) : '';

  const handleTileClick = () => {
    if (compareMode) {
      onToggleCompare(item.id);
    } else {
      onOpenLightbox(index);
    }
  };

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border bg-slate-100 transition dark:bg-zinc-900/85 ${
        compareOrder > 0
          ? 'border-cyan-400 ring-2 ring-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.35)]'
          : 'border-slate-200/80 hover:border-sky-400 dark:border-white/10 dark:hover:border-cyan-400/50'
      } ${layoutMode === 'grid' ? 'aspect-square' : ''}`}
    >
      <button
        type="button"
        onClick={handleTileClick}
        className={`block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
          layoutMode === 'grid' ? 'h-full' : ''
        }`}
        aria-label={compareMode ? `Chọn so sánh ${item.name}` : `Mở ${item.name}`}
      >
        {failed ? (
          <div className="flex h-full min-h-[140px] w-full flex-col items-center justify-center gap-1.5 p-3 text-center text-slate-400 dark:text-zinc-500">
            <ImageOff className="h-6 w-6" />
            <span className="line-clamp-2 text-[11px] font-medium">{item.name}</span>
          </div>
        ) : (
          <img
            src={buildThumbUrl(item.id, 600)}
            alt={item.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              if ((!item.width || !item.height) && onImageDimensionsLoaded) {
                const el = e.currentTarget;
                if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                  onImageDimensionsLoaded(item.id, el.naturalWidth, el.naturalHeight);
                }
              }
            }}
            onError={() => setFailed(true)}
            className={`block w-full transition-transform duration-300 group-hover:scale-[1.03] ${
              layoutMode === 'grid' ? 'h-full object-cover' : 'h-auto'
            }`}
          />
        )}

        {/* Huy hiệu thứ tự So sánh 1 / 2 */}
        {compareMode && (
          <span
            className={`num absolute left-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-full border text-xs font-extrabold shadow-md transition ${
              compareOrder > 0
                ? 'border-cyan-200 bg-cyan-500 text-slate-950'
                : 'border-white/40 bg-black/55 text-white/80 group-hover:border-cyan-300 group-hover:bg-cyan-500/80'
            }`}
          >
            {compareOrder > 0 ? compareOrder : '+'}
          </span>
        )}

        {/* Overlay nhãn Video + nút Play ở giữa */}
        {item.kind === 'video' && (
          <>
            {!compareMode && (
              <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                VIDEO
              </span>
            )}
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="grid h-11 w-11 place-items-center rounded-full border border-white/40 bg-black/55 text-white shadow-lg transition group-hover:scale-110 group-hover:bg-sky-600/85">
                <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
              </span>
            </span>
            {durationLabel && (
              <span className="num pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                {durationLabel}
              </span>
            )}
          </>
        )}

        {/* Tên file mờ nhẹ khi rê chuột trên desktop */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-black/70 via-black/25 to-transparent px-2.5 pb-2 pt-6 opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:block">
          <p className="truncate text-[11px] font-medium text-white">{item.name}</p>
        </div>
      </button>

      {/* Nút Đặt làm ảnh bìa / Badge Ảnh bìa (ẩn khi đang bật Compare Mode để tránh đè số 1/2) */}
      {onSetCover && item.kind === 'image' && !compareMode && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSetCover(item.id);
          }}
          aria-label={isCover ? `Bỏ chọn ảnh bìa ${item.name}` : `Đặt ${item.name} làm ảnh bìa`}
          title={isCover ? 'Đang là ảnh bìa album (bấm để bỏ chọn)' : 'Đặt làm ảnh bìa khi gửi khách'}
          className={`absolute left-2 top-2 z-10 inline-flex h-10 w-10 items-center justify-center gap-1 rounded-full border p-0 text-[10px] font-bold shadow-md transition sm:h-auto sm:w-auto sm:px-2 sm:py-1 ${
            isCover
              ? 'border-amber-300/80 bg-amber-400 text-slate-950'
              : 'border-white/25 bg-black/50 text-white/90 hover:bg-black/75 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          <Star className="h-4 w-4 shrink-0 sm:h-3 sm:w-3" fill={isCover ? 'currentColor' : 'none'} />
          <span className="hidden sm:inline">{isCover ? 'Ảnh bìa' : 'Đặt làm bìa'}</span>
        </button>
      )}

      {/* Nút Thả tim (chặn nổi bọt) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(item.id);
        }}
        aria-label={isFavorite ? `Bỏ chọn ${item.name}` : `Chọn yêu thích ${item.name}`}
        aria-pressed={isFavorite}
        className={`absolute right-2 top-2 z-10 grid h-10 w-10 place-items-center rounded-full border transition sm:h-8 sm:w-8 ${
          isFavorite
            ? 'border-rose-400 bg-rose-500 text-white shadow-md'
            : 'border-white/25 bg-black/45 text-white/90 hover:bg-black/70 sm:opacity-0 sm:group-hover:opacity-100'
        }`}
      >
        <Heart className="h-4 w-4" fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
    </div>
  );
}

export function GalleryGrid({
  items,
  layoutMode,
  columns,
  favoriteIds,
  compareMode,
  compareIds,
  coverFileId,
  onToggleFavorite,
  onToggleCompare,
  onSetCover,
  onImageDimensionsLoaded,
  onOpenLightbox,
}: Props) {
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(PAGE_BATCH);
  }, [items]);

  const hasMore = visibleCount < items.length;

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((cur) => Math.min(items.length, cur + PAGE_BATCH));
        }
      },
      { rootMargin: '400px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, items.length]);

  const visibleItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);

  // Chia cột Masonry theo thứ tự ngang cố định: itemIndex % columns
  const masonryBuckets = useMemo(() => {
    if (layoutMode !== 'masonry') return [];
    const buckets: Array<Array<{ item: DriveMediaItemUpdate; index: number }>> = Array.from(
      { length: columns },
      () => [],
    );
    visibleItems.forEach((item, index) => {
      buckets[index % columns].push({ item, index });
    });
    return buckets;
  }, [layoutMode, visibleItems, columns]);

  return (
    <div className="space-y-4">
      {layoutMode === 'grid' ? (
        <div className={`grid gap-2.5 sm:gap-3 ${GRID_COLS_CLASS[columns]}`}>
          {visibleItems.map((item, idx) => (
            <MediaTile
              key={item.id}
              item={item}
              index={idx}
              layoutMode="grid"
              isFavorite={favoriteIds.has(item.id)}
              isCover={coverFileId === item.id}
              compareMode={compareMode}
              compareOrder={compareIds.indexOf(item.id) + 1}
              onToggleFavorite={onToggleFavorite}
              onToggleCompare={onToggleCompare}
              onSetCover={onSetCover}
              onImageDimensionsLoaded={onImageDimensionsLoaded}
              onOpenLightbox={onOpenLightbox}
            />
          ))}
        </div>
      ) : (
        <div className={MASONRY_FLEX_GRID_CLASS[columns]}>
          {masonryBuckets.map((colItems, colIdx) => (
            <div key={colIdx} className="flex min-w-0 flex-col gap-2.5 sm:gap-3">
              {colItems.map(({ item, index }) => (
                <MediaTile
                  key={item.id}
                  item={item}
                  index={index}
                  layoutMode="masonry"
                  isFavorite={favoriteIds.has(item.id)}
                  isCover={coverFileId === item.id}
                  compareMode={compareMode}
                  compareOrder={compareIds.indexOf(item.id) + 1}
                  onToggleFavorite={onToggleFavorite}
                  onToggleCompare={onToggleCompare}
                  onSetCover={onSetCover}
                  onImageDimensionsLoaded={onImageDimensionsLoaded}
                  onOpenLightbox={onOpenLightbox}
                />
              ))}
            </div>
          ))}
        </div>
      )}

      {hasMore && (
        <div ref={sentinelRef} className="flex flex-col items-center gap-2 py-4">
          <button
            type="button"
            onClick={() => setVisibleCount((cur) => Math.min(items.length, cur + PAGE_BATCH))}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-sky-400 hover:text-sky-600 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
          >
            Tải thêm ({visibleCount}/{items.length} tệp)
          </button>
        </div>
      )}
    </div>
  );
}
