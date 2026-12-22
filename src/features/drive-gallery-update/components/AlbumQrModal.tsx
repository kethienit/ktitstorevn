import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ImagePlus,
  QrCode,
  RotateCcw,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { buildLightboxImageUrl, buildThumbUrl } from '../../drive-gallery/lib/driveUrl';
import {
  buildShortAlbumUrl,
  slugifyAlbumTitle,
} from '../lib/albumShortLinks';
import type { DriveMediaItemUpdate } from '../lib/driveApiUpdate';
import {
  buildQrExportFilename,
  ensureTitleFontLoaded,
  exportQrCardPngResult,
  getDefaultCoverPosition,
  getTemplateMeta,
  loadCorsImage,
  QR_TEMPLATES,
  QR_TITLE_FONTS,
  renderQrCardToCanvas,
  type QrTemplateId,
  type QrTitleFontId,
} from '../lib/qrCardRenderer';

interface Props {
  albumTitle: string;
  folderId?: string;
  initialSlug?: string;
  cleanShareUrl: string;
  fullShareUrl: string;
  buildCleanShareUrl?: (opts: { coverId?: string; fontId?: QrTitleFontId }) => string;
  onSaveShortLink?: (opts: {
    slug: string;
    title: string;
    coverId?: string;
    fontId: QrTitleFontId;
  }) => Promise<string | null>;
  initialCoverId?: string;
  totalPhotos: number;
  coverCandidates: DriveMediaItemUpdate[];
  onCopyUrl: (url: string, label: string) => void;
  onNotify?: (message: string) => void;
  onClose: () => void;
}

export function AlbumQrModal({
  albumTitle,
  folderId,
  initialSlug,
  cleanShareUrl,
  fullShareUrl,
  buildCleanShareUrl,
  onSaveShortLink,
  initialCoverId,
  totalPhotos,
  coverCandidates,
  onCopyUrl,
  onNotify,
  onClose,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const coverStripRef = useRef<HTMLDivElement | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const [coverScroll, setCoverScroll] = useState({ left: false, right: false });

  const [templateId, setTemplateId] = useState<QrTemplateId>('polaroid');
  const [titleFontId, setTitleFontId] = useState<QrTitleFontId>(
    () => getTemplateMeta('polaroid').defaultFontId,
  );
  const [linkMode, setLinkMode] = useState<'clean' | 'full'>('clean');
  const [titleDraft, setTitleDraft] = useState(albumTitle);
  const [slugDraft, setSlugDraft] = useState(() =>
    initialSlug || slugifyAlbumTitle(albumTitle, folderId),
  );
  const [slugCustom, setSlugCustom] = useState(() => Boolean(initialSlug));
  const [savingShortLink, setSavingShortLink] = useState(false);
  const [subtitleDraft, setSubtitleDraft] = useState(
    () => getTemplateMeta('polaroid').defaultSubtitle,
  );
  const [subtitleCustom, setSubtitleCustom] = useState(false);

  const [selectedCoverId, setSelectedCoverId] = useState<string>(
    () => initialCoverId || coverCandidates[0]?.id || '',
  );
  const [localCoverUrl, setLocalCoverUrl] = useState<string>('');
  const [coverImg, setCoverImg] = useState<HTMLImageElement | null>(null);
  const [coverPosition, setCoverPosition] = useState<number>(50);
  const [loadingCover, setLoadingCover] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeTemplate = useMemo(() => getTemplateMeta(templateId), [templateId]);
  const coverForUrl = !localCoverUrl
    ? selectedCoverId || initialCoverId || undefined
    : initialCoverId || undefined;
  const resolvedCleanUrl = useMemo(() => {
    if (!buildCleanShareUrl) return cleanShareUrl;
    return buildCleanShareUrl({
      coverId: coverForUrl,
      fontId: titleFontId,
    });
  }, [buildCleanShareUrl, cleanShareUrl, coverForUrl, titleFontId]);

  const previewShortUrl = useMemo(() => {
    if (!onSaveShortLink || typeof window === 'undefined') return '';
    const effectiveSlug =
      slugDraft.trim() || slugifyAlbumTitle(titleDraft.trim() || albumTitle, folderId);
    return buildShortAlbumUrl(window.location.origin, effectiveSlug);
  }, [albumTitle, folderId, onSaveShortLink, slugDraft, titleDraft]);

  const activeUrl =
    linkMode === 'clean' ? previewShortUrl || resolvedCleanUrl : fullShareUrl;
  const coverStrip = coverCandidates;
  const templateIdRef = useRef<QrTemplateId>(templateId);
  templateIdRef.current = templateId;

  const defaultCoverPosition = useMemo(
    () => getDefaultCoverPosition(templateId, coverImg?.naturalWidth, coverImg?.naturalHeight),
    [templateId, coverImg],
  );

  // Xác định hướng kéo khung ảnh (dọc hay ngang) dựa trên tỷ lệ ảnh bìa so với khung mẫu
  const coverCropAxis = useMemo<'vertical' | 'horizontal'>(() => {
    if (!coverImg || !coverImg.naturalWidth || !coverImg.naturalHeight) {
      return templateId === 'story' ? 'horizontal' : 'vertical';
    }
    const imgRatio = coverImg.naturalWidth / coverImg.naturalHeight;
    const boxRatio = templateId === 'story' ? 1080 / 1920 : (1200 - 152) / 650;
    return imgRatio > boxRatio ? 'horizontal' : 'vertical';
  }, [templateId, coverImg]);

  const updateCoverScrollState = useCallback(() => {
    const el = coverStripRef.current;
    if (!el) {
      setCoverScroll({ left: false, right: false });
      return;
    }
    setCoverScroll({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);

  const scrollCoverStrip = (direction: -1 | 1) => {
    const el = coverStripRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 200, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!activeTemplate.usesCover) return;
    const rafId = window.requestAnimationFrame(updateCoverScrollState);
    window.addEventListener('resize', updateCoverScrollState);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateCoverScrollState);
    };
  }, [activeTemplate.usesCover, coverStrip.length, updateCoverScrollState]);

  // Khóa cuộn trang nền (tránh thanh cuộn kép trên PC) & đóng khi bấm Esc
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

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (localCoverUrl) URL.revokeObjectURL(localCoverUrl);
    };
  }, [localCoverUrl]);

  // Tải ảnh bìa (từ máy hoặc từ Drive với crossOrigin='anonymous') khi dùng mẫu Polaroid / Story 9:16
  useEffect(() => {
    if (!activeTemplate.usesCover) return;

    const src = localCoverUrl || (selectedCoverId ? buildLightboxImageUrl(selectedCoverId, 1000) : '');
    if (!src) {
      setCoverImg(null);
      return;
    }

    let cancelled = false;
    setLoadingCover(true);
    void loadCorsImage(src).then((img) => {
      if (cancelled) return;
      setCoverImg(img);
      setCoverPosition(
        getDefaultCoverPosition(templateIdRef.current, img?.naturalWidth, img?.naturalHeight),
      );
      setLoadingCover(false);
    });

    return () => {
      cancelled = true;
    };
  }, [activeTemplate.usesCover, localCoverUrl, selectedCoverId]);

  // Vẽ Live Preview lên Canvas mỗi khi có thay đổi (chờ document.fonts.load + ready trước khi vẽ chữ)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeUrl) return;

    let cancelled = false;
    const effectiveTitle = titleDraft.trim() || albumTitle || 'Album Ảnh Google Drive';
    void ensureTitleFontLoaded(titleFontId, effectiveTitle).then(() => {
      if (cancelled) return;
      renderQrCardToCanvas(canvas, {
        templateId,
        url: activeUrl,
        albumTitle: effectiveTitle,
        subtitle: subtitleDraft.trim() || activeTemplate.defaultSubtitle,
        totalPhotos,
        titleFontId,
        coverImage: coverImg,
        coverPosition,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    templateId,
    titleFontId,
    activeUrl,
    titleDraft,
    subtitleDraft,
    albumTitle,
    activeTemplate.defaultSubtitle,
    totalPhotos,
    coverImg,
    coverPosition,
  ]);

  const handleSelectTemplate = (nextId: QrTemplateId) => {
    setTemplateId(nextId);
    const meta = getTemplateMeta(nextId);
    setTitleFontId(meta.defaultFontId);
    if (meta.usesCover) {
      setCoverPosition(
        getDefaultCoverPosition(nextId, coverImg?.naturalWidth, coverImg?.naturalHeight),
      );
    }
    if (!subtitleCustom) {
      setSubtitleDraft(meta.defaultSubtitle);
    }
  };

  const handleRandomCover = () => {
    if (coverCandidates.length === 0) return;
    if (localCoverUrl) {
      URL.revokeObjectURL(localCoverUrl);
      setLocalCoverUrl('');
    }
    const pool =
      coverCandidates.length > 1
        ? coverCandidates.filter((c) => c.id !== selectedCoverId)
        : coverCandidates;

    // Ưu tiên chọn ảnh theo hướng khung (80% cùng hướng / 20% khác hướng), fallback nếu thiếu nhóm
    const withDims = pool.filter(
      (c) => typeof c.width === 'number' && c.width > 0 && typeof c.height === 'number' && c.height > 0,
    );
    let chosenPool = pool;
    if (withDims.length > 0 && (templateId === 'polaroid' || templateId === 'story')) {
      const preferred =
        templateId === 'polaroid'
          ? withDims.filter((c) => (c.width ?? 0) > (c.height ?? 0))
          : withDims.filter((c) => (c.height ?? 0) > (c.width ?? 0));
      const secondary =
        templateId === 'polaroid'
          ? withDims.filter((c) => (c.width ?? 0) <= (c.height ?? 0))
          : withDims.filter((c) => (c.height ?? 0) <= (c.width ?? 0));

      if (preferred.length > 0 && secondary.length > 0) {
        chosenPool = Math.random() < 0.8 ? preferred : secondary;
      } else if (preferred.length > 0) {
        chosenPool = preferred;
      }
    }

    const picked = chosenPool[Math.floor(Math.random() * chosenPool.length)];
    if (picked) setSelectedCoverId(picked.id);
  };

  const handlePickLocalFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localCoverUrl) URL.revokeObjectURL(localCoverUrl);
    const objectUrl = URL.createObjectURL(file);
    setLocalCoverUrl(objectUrl);
    e.target.value = '';
  };

  const persistCleanUrlIfNeeded = async (effectiveTitle: string): Promise<string> => {
    if (linkMode !== 'clean' || !onSaveShortLink) return activeUrl;
    const desiredSlug = slugifyAlbumTitle(
      slugDraft.trim() || effectiveTitle,
      folderId,
    );
    const savedUrl = await onSaveShortLink({
      slug: desiredSlug,
      title: effectiveTitle,
      coverId: coverForUrl,
      fontId: titleFontId,
    });
    if (savedUrl) {
      const finalSlug = savedUrl.split('/album/')[1];
      if (finalSlug) setSlugDraft(decodeURIComponent(finalSlug));
      return savedUrl;
    }
    return resolvedCleanUrl;
  };

  const handleCopyActiveLink = async () => {
    const effectiveTitle = titleDraft.trim() || albumTitle || 'Album Ảnh Google Drive';
    let urlToCopy = activeUrl;
    let label =
      linkMode === 'clean'
        ? 'Đã sao chép link album gửi khách!'
        : 'Đã sao chép link đầy đủ công cụ!';

    if (linkMode === 'clean' && onSaveShortLink) {
      setSavingShortLink(true);
      try {
        urlToCopy = await persistCleanUrlIfNeeded(effectiveTitle);
        label = urlToCopy.includes('/album/')
          ? 'Đã lưu & sao chép link rút gọn (/album/...)!'
          : 'Đã sao chép link gửi khách (hãy cập nhật Code.gs để bật link rút gọn)!';
      } finally {
        setSavingShortLink(false);
      }
    }

    onCopyUrl(urlToCopy, label);
    setCopied(true);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copiedTimerRef.current = null;
    }, 1800);
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const effectiveTitle = titleDraft.trim() || albumTitle || 'Album Ảnh Google Drive';
      const finalQrUrl = await persistCleanUrlIfNeeded(effectiveTitle);
      const { blob, usedFallbackCover } = await exportQrCardPngResult({
        templateId,
        url: finalQrUrl,
        albumTitle: effectiveTitle,
        subtitle: subtitleDraft.trim() || activeTemplate.defaultSubtitle,
        totalPhotos,
        titleFontId,
        coverImage: coverImg,
        coverPosition,
      });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = buildQrExportFilename(effectiveTitle, templateId);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      if (usedFallbackCover) {
        onNotify?.(
          'Ảnh bìa Drive bị chặn CORS khi xuất PNG nên đã chuyển sang nền gradient — bạn có thể chọn "Ảnh từ máy" để giữ ảnh bìa.',
        );
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Trình tạo Thẻ QR Album"
    >
      <div
        className="cyber-panel flex h-[92dvh] max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-900 md:h-auto md:max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-2.5 dark:border-white/10 sm:px-6 sm:py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-sky-50 text-sky-600 dark:bg-cyan-500/15 dark:text-cyan-300">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                Trình Tạo Thẻ QR Album
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                5 mẫu thẻ nghệ thuật xuất nét cao ({activeTemplate.width}×{activeTemplate.height}px)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nội dung: Mobile ghim Preview ở trên + cài đặt cuộn ở giữa; Desktop 2 cột song song (Preview đứng yên, Cài đặt cuộn riêng) */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:grid md:grid-cols-12 md:gap-5 md:overflow-hidden md:p-6">
          {/* Cột trái (Mobile: ghim cố định phía trên): Live Canvas Preview */}
          <div className="flex min-w-0 shrink-0 flex-col items-center justify-center overflow-hidden border-b border-slate-200/80 bg-slate-100/85 px-3 py-2.5 dark:border-white/10 dark:bg-black/40 md:col-span-5 md:rounded-2xl md:border md:p-3">
            <div className="relative flex min-w-0 w-full items-center justify-center overflow-hidden">
              <canvas
                ref={canvasRef}
                className="block h-auto w-auto max-h-[32dvh] max-w-full rounded-xl object-contain shadow-xl md:max-h-[58vh]"
              />
              {loadingCover && activeTemplate.usesCover && (
                <span className="absolute bottom-2.5 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold text-white">
                  Đang tải ảnh bìa...
                </span>
              )}
            </div>
          </div>

          {/* Cột phải (Cuộn độc lập trên cả Mobile lẫn Desktop): Tùy chỉnh nhanh */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-4 md:col-span-7 md:p-0 md:pr-1">
            <div className="space-y-4">
              {/* Thanh chọn 5 mẫu thẻ QR */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-zinc-200">
                  1. Chọn mẫu thiết kế
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QR_TEMPLATES.map((tpl) => {
                    const active = tpl.id === templateId;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl.id)}
                        className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-sky-500 bg-sky-50 text-sky-700 shadow-sm dark:border-cyan-400 dark:bg-cyan-500/20 dark:text-cyan-200'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-sky-300 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300'
                        }`}
                      >
                        <Sparkles className="h-3 w-3 shrink-0" />
                        <span>{tpl.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chế độ xem khi quét QR */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-zinc-200">
                  2. Chế độ xem khi quét QR
                </label>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-white/10 dark:bg-white/[0.04]">
                  <button
                    type="button"
                    onClick={() => setLinkMode('clean')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      linkMode === 'clean'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    Chỉ xem album
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkMode('full')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      linkMode === 'full'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    Đầy đủ công cụ
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                  {linkMode === 'clean'
                    ? 'Ẩn thanh menu & ô dán link, mở ra là xem thẳng bộ ảnh.'
                    : 'Giữ nguyên menu web và ô nhập link Drive khác.'}
                </p>

                {linkMode === 'clean' && onSaveShortLink && (
                  <div className="mt-2 flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-sky-500 dark:border-white/10 dark:bg-white/[0.05] dark:focus-within:border-cyan-400">
                    <span className="select-none border-r border-slate-200 bg-slate-100 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-400">
                      /album/
                    </span>
                    <input
                      type="text"
                      value={slugDraft}
                      onChange={(e) => {
                        setSlugDraft(e.target.value);
                        setSlugCustom(true);
                      }}
                      onBlur={() => {
                        setSlugDraft((cur) =>
                          slugifyAlbumTitle(
                            cur.trim() || titleDraft.trim() || albumTitle,
                            folderId,
                          ),
                        );
                      }}
                      placeholder="ten-album-ngan-gon"
                      aria-label="Đường dẫn rút gọn của album"
                      className="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 font-mono text-xs font-bold text-sky-700 outline-none dark:text-cyan-300"
                    />
                  </div>
                )}
              </div>

              {/* Sửa nhanh Tiêu đề & Dòng chú thích dưới */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Tiêu đề album
                  </label>
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setTitleDraft(nextVal);
                      if (!slugCustom) {
                        setSlugDraft(slugifyAlbumTitle(nextVal || albumTitle, folderId));
                      }
                    }}
                    placeholder="Tên album..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Dòng chú thích dưới
                  </label>
                  <input
                    type="text"
                    value={subtitleDraft}
                    onChange={(e) => {
                      setSubtitleDraft(e.target.value);
                      setSubtitleCustom(true);
                    }}
                    placeholder={activeTemplate.defaultSubtitle}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400"
                  />
                </div>
              </div>

              {/* Chọn 6 Font chữ tiêu đề */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-zinc-200">
                  Font chữ tiêu đề
                </label>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {QR_TITLE_FONTS.map((font) => {
                    const active = font.id === titleFontId;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => setTitleFontId(font.id)}
                        style={{ fontFamily: font.cssFamily }}
                        className={`truncate rounded-xl border px-2.5 py-1.5 text-[13px] font-semibold transition ${
                          active
                            ? 'border-sky-500 bg-sky-50 text-sky-700 shadow-sm dark:border-cyan-400 dark:bg-cyan-500/20 dark:text-cyan-200'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200'
                        }`}
                      >
                        {font.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chọn ảnh bìa (khi đang ở mẫu Polaroid hoặc Story 9:16) */}
              {activeTemplate.usesCover && (
                <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                      Ảnh bìa thẻ ({activeTemplate.shortLabel}
                      {coverStrip.length > 0 ? ` · ${coverStrip.length} ảnh` : ''})
                    </span>
                    <div className="flex items-center gap-1.5">
                      {coverCandidates.length > 1 && (
                        <button
                          type="button"
                          onClick={handleRandomCover}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-sky-400 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200"
                        >
                          <Shuffle className="h-3 w-3" />
                          Ngẫu nhiên
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-sky-400 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200"
                      >
                        <ImagePlus className="h-3 w-3" />
                        Ảnh từ máy
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePickLocalFile}
                        className="hidden"
                      />
                    </div>
                  </div>

                  {coverStrip.length > 0 && (
                    <div className="flex items-start gap-1.5">
                      {(coverScroll.left || coverScroll.right) && (
                        <button
                          type="button"
                          onClick={() => scrollCoverStrip(-1)}
                          disabled={!coverScroll.left}
                          aria-label="Trượt sang trái"
                          title="Trượt sang trái"
                          className="hidden h-11 w-7 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-sky-400 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:border-cyan-400/60 dark:hover:text-cyan-300 sm:grid"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                      )}

                      <div
                        ref={coverStripRef}
                        onScroll={updateCoverScrollState}
                        className="thin-scrollbar-x flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-2"
                      >
                        {coverStrip.map((img) => {
                          const selected = !localCoverUrl && selectedCoverId === img.id;
                          return (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() => {
                                if (localCoverUrl) {
                                  URL.revokeObjectURL(localCoverUrl);
                                  setLocalCoverUrl('');
                                }
                                setSelectedCoverId(img.id);
                              }}
                              title={img.name}
                              className={`h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                                selected
                                  ? 'border-cyan-500 ring-2 ring-cyan-400/50'
                                  : 'border-transparent opacity-75 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={buildThumbUrl(img.id, 200)}
                                alt={img.name}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>

                      {(coverScroll.left || coverScroll.right) && (
                        <button
                          type="button"
                          onClick={() => scrollCoverStrip(1)}
                          disabled={!coverScroll.right}
                          aria-label="Trượt sang phải"
                          title="Trượt sang phải"
                          className="hidden h-11 w-7 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-sky-400 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:border-cyan-400/60 dark:hover:text-cyan-300 sm:grid"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Thanh trượt căn chỉnh khung ảnh bìa */}
                  {coverImg && (
                    <div className="space-y-1.5 border-t border-slate-200/70 pt-2 dark:border-white/10">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="qr-cover-position"
                          className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300"
                        >
                          Căn chỉnh khung ảnh{' '}
                          <span className="font-normal text-slate-400 dark:text-zinc-500">
                            ({coverCropAxis === 'vertical' ? 'Lên / Xuống' : 'Trái / Phải'})
                          </span>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span className="num text-[11px] font-bold text-slate-700 dark:text-cyan-300">
                            {coverPosition}%
                          </span>
                          {coverPosition !== defaultCoverPosition && (
                            <button
                              type="button"
                              onClick={() => setCoverPosition(defaultCoverPosition)}
                              title={`Đặt lại mặc định (${defaultCoverPosition}%)`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 transition hover:border-sky-400 hover:text-sky-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:border-cyan-400/60 dark:hover:text-cyan-300"
                            >
                              <RotateCcw className="h-2.5 w-2.5" />
                              Mặc định
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="py-1.5">
                        <input
                          id="qr-cover-position"
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={coverPosition}
                          onChange={(e) => setCoverPosition(Number(e.target.value))}
                          className="h-2.5 w-full cursor-pointer rounded-full bg-slate-200 accent-sky-600 dark:bg-white/15 dark:accent-cyan-400"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2 nút hành động chính ghim cố định ở đáy modal (dễ bấm 1 tay trên Mobile) */}
        <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t border-slate-200/80 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/95 sm:px-6">
          <button
            type="button"
            disabled={savingShortLink || exporting}
            onClick={() => void handleCopyActiveLink()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-sky-400 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>
              {savingShortLink
                ? 'Đang tạo link...'
                : copied
                  ? 'Đã copy'
                  : linkMode === 'clean'
                    ? 'Copy link album'
                    : 'Copy link đầy đủ'}
            </span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleDownloadPng()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-cyan-400 hover:to-teal-400 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? 'Đang xuất PNG...' : 'Tải ảnh QR (.png)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
