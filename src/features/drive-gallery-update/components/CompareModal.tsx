import { Download, Heart, RefreshCw, X } from 'lucide-react';
import { useEffect } from 'react';
import {
  buildLightboxImageUrl,
  buildOriginalDownloadUrl,
  buildVideoPreviewUrl,
} from '../../drive-gallery/lib/driveUrl';
import type { DriveMediaItemUpdate } from '../lib/driveApiUpdate';

interface Props {
  items: [DriveMediaItemUpdate, DriveMediaItemUpdate];
  favoriteIds: Set<string>;
  onToggleFavorite: (fileId: string) => void;
  onChangeSelection: () => void;
  onClose: () => void;
}

export function CompareModal({
  items,
  favoriteIds,
  onToggleFavorite,
  onChangeSelection,
  onClose,
}: Props) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
      role="dialog"
      aria-modal="true"
      aria-label="So sánh 2 ảnh song song"
    >
      {/* Thanh tiêu đề */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-black/60 px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-white sm:text-base">
            So sánh 2 ảnh song song
          </h2>
          <p className="hidden text-xs text-zinc-400 sm:block">
            Bấm thả tim trực tiếp để chọn tấm ưng ý hơn, hoặc bấm Đổi ảnh để chọn cặp khác
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onChangeSelection}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Đổi ảnh
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng so sánh"
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-rose-500/80"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Đóng</span>
          </button>
        </div>
      </div>

      {/* Khu vực chia đôi 2 ảnh */}
      <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 md:grid-cols-2 md:overflow-hidden md:p-4">
        {items.map((item, idx) => {
          const isFav = favoriteIds.has(item.id);
          return (
            <div
              key={item.id}
              className="flex min-h-[38vh] flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/90 md:min-h-0"
            >
              {/* Header từng ảnh */}
              <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cyan-500 text-xs font-extrabold text-slate-950">
                    {idx + 1}
                  </span>
                  <span className="truncate text-xs font-semibold text-zinc-100" title={item.name}>
                    {item.name}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                      isFav
                        ? 'border-rose-400 bg-rose-500 text-white'
                        : 'border-white/15 bg-white/5 text-zinc-200 hover:bg-white/15'
                    }`}
                  >
                    <Heart className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
                    {isFav ? 'Đã thích' : 'Thả tim'}
                  </button>
                  <a
                    href={buildOriginalDownloadUrl(item.id)}
                    target="_blank"
                    rel="noreferrer"
                    title="Tải ảnh gốc"
                    className="grid h-8 w-8 place-items-center rounded-lg border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/15"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {/* Khung ảnh nét =w2000 hoặc video preview */}
              <div className="flex flex-1 items-center justify-center overflow-hidden p-2 sm:p-3">
                {item.kind === 'video' ? (
                  <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
                    <iframe
                      src={buildVideoPreviewUrl(item.id)}
                      title={item.name}
                      allow="autoplay; fullscreen"
                      allowFullScreen
                      className="h-full w-full border-0"
                    />
                  </div>
                ) : (
                  <img
                    src={buildLightboxImageUrl(item.id, 2000)}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="max-h-[42vh] max-w-full rounded-lg object-contain md:max-h-[76vh]"
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
