import { Heart, ImageOff, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { buildThumbUrl, formatVideoDuration } from '../../drive-gallery/lib/driveUrl';
import type { DriveMediaItem, GalleryLayoutMode } from '../../drive-gallery/types';

export type GalleryColumnCount = 2 | 3 | 4 | 5;

interface Props {
  items: DriveMediaItem[];
  layoutMode: GalleryLayoutMode;
  columns: GalleryColumnCount;
  favoriteIds: Set<string>;
  onToggleFavorite: (fileId: string) => void;
  onOpenLightbox: (index: number) => void;
}

const PAGE_BATCH = 60;

// Bảng class Tailwind CỐ ĐỊNH hoàn toàn (tránh bị Purge khi build production)
const GRID_COLS_CLASS: Record<GalleryColumnCount, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5',
};

const MASONRY_COLS_CLASS: Record<GalleryColumnCount, string> = {
  2: 'columns-2 gap-2.5 sm:gap-3',
  3: 'columns-2 sm:columns-3 gap-2.5 sm:gap-3',
  4: 'columns-2 sm:columns-3 lg:columns-4 gap-2.5 sm:gap-3',
  5: 'columns-2 sm:columns-3 md:columns-4 lg:columns-5 gap-2.5 sm:gap-3',
};

function MediaTile({
  item,
  index,
  layoutMode,
  isFavorite,
  onToggleFavorite,
  onOpenLightbox,
}: {
  item: DriveMediaItem;
  index: number;
  layoutMode: GalleryLayoutMode;
  isFavorite: boolean;
  onToggleFavorite: (fileId: string) => void;
  onOpenLightbox: (index: number) => void;
}) {
  const [failed, setFailed] = useState(false);
  const durationLabel = item.kind === 'video' ? formatVideoDuration(item.durationMillis) : '';

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 transition hover:border-sky-400 dark:border-white/10 dark:bg-zinc-900/85 dark:hover:border-cyan-400/50 ${
        layoutMode === 'masonry' ? 'mb-2.5 break-inside-avoid sm:mb-3' : 'aspect-square'
      }`}
    >
      <button
        type="button"
        onClick={() => onOpenLightbox(index)}
        className={`block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
          layoutMode === 'grid' ? 'h-full' : ''
        }`}
        aria-label={`Mở ${item.name}`}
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
            onError={() => setFailed(true)}
            className={`block w-full transition-transform duration-300 group-hover:scale-[1.03] ${
              layoutMode === 'grid' ? 'h-full object-cover' : 'h-auto'
            }`}
          />
        )}

        {/* Overlay nhãn Video + nút Play ở giữa */}
        {item.kind === 'video' && (
          <>
            <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
              VIDEO
            </span>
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

      {/* Nút Thả tim (chặn nổi bọt để không mở Lightbox) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(item.id);
        }}
        aria-label={isFavorite ? `Bỏ chọn ${item.name}` : `Chọn yêu thích ${item.name}`}
        aria-pressed={isFavorite}
        className={`absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full border transition ${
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
  onToggleFavorite,
  onOpenLightbox,
}: Props) {
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Reset lại ngưỡng hiển thị khi đổi thư mục hoặc đổi bộ lọc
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

  const visibleItems = items.slice(0, visibleCount);

  return (
    <div className="space-y-4">
      <div
        className={
          layoutMode === 'grid'
            ? `grid gap-2.5 sm:gap-3 ${GRID_COLS_CLASS[columns]}`
            : MASONRY_COLS_CLASS[columns]
        }
      >
        {visibleItems.map((item, idx) => (
          <MediaTile
            key={item.id}
            item={item}
            index={idx}
            layoutMode={layoutMode}
            isFavorite={favoriteIds.has(item.id)}
            onToggleFavorite={onToggleFavorite}
            onOpenLightbox={onOpenLightbox}
          />
        ))}
      </div>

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
