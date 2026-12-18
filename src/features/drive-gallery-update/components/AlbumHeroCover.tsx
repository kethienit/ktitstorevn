import { ChevronDown, Images, Play } from 'lucide-react';
import { buildLightboxImageUrl } from '../../drive-gallery/lib/driveUrl';
import type { DriveMediaItemUpdate } from '../lib/driveApiUpdate';
import { getTitleFontMeta, type QrTitleFontId } from '../lib/qrCardRenderer';

interface Props {
  albumTitle: string;
  coverItem: DriveMediaItemUpdate;
  countLabel: string;
  fontId?: QrTitleFontId;
  onScrollToGallery: () => void;
  onStartSlideshow: () => void;
}

export function AlbumHeroCover({
  albumTitle,
  coverItem,
  countLabel,
  fontId = 'playfair-display',
  onScrollToGallery,
  onStartSlideshow,
}: Props) {
  const fontMeta = getTitleFontMeta(fontId);

  return (
    <section
      aria-label={`Ảnh bìa album ${albumTitle}`}
      className="relative flex h-[100dvh] min-h-[600px] w-full items-end justify-center overflow-hidden bg-zinc-950 text-white"
    >
      {/* Ảnh bìa toàn màn hình nét cao (=w2000), ưu tiên không cắt đầu ảnh chân dung */}
      <img
        src={buildLightboxImageUrl(coverItem.id, 2000)}
        alt={albumTitle}
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-[50%_22%]"
      />

      {/* Lớp phủ tối gradient mượt từ dưới lên để chữ luôn nổi rõ */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 to-transparent" />

      {/* Nội dung tiêu đề + nút hành động đặt ở phần dưới sang trọng */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-5 pb-20 text-center sm:pb-24">
        <span className="mb-3 inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.24em] text-white/90 backdrop-blur-md">
          Photo Album
        </span>

        <h1
          style={{ fontFamily: fontMeta.cssFamily }}
          className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.55)] sm:text-6xl lg:text-7xl"
        >
          {albumTitle}
        </h1>

        <p className="num mt-3 text-sm font-semibold tracking-wide text-white/85 sm:text-base">
          {countLabel}
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onScrollToGallery}
            className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-xl transition hover:scale-[1.02] hover:bg-sky-50 sm:px-7 sm:py-3.5 sm:text-sm"
          >
            <Images className="h-4 w-4" />
            Xem bộ ảnh
          </button>

          <button
            type="button"
            onClick={onStartSlideshow}
            className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/15 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md transition hover:bg-white/25 sm:px-6 sm:py-3.5 sm:text-sm"
          >
            <Play className="h-4 w-4" fill="currentColor" />
            Phát Slideshow
          </button>
        </div>
      </div>

      {/* Mũi tên nhấp nhô gợi ý cuộn xuống */}
      <button
        type="button"
        onClick={onScrollToGallery}
        aria-label="Cuộn xuống xem bộ ảnh"
        className="absolute bottom-5 left-1/2 z-10 -translate-x-1/2 rounded-full p-2 text-white/80 transition hover:text-white"
      >
        <ChevronDown className="h-6 w-6 animate-bounce" />
      </button>
    </section>
  );
}
