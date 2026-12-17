import {
  AlertCircle,
  Check,
  Columns,
  Copy,
  FolderOpen,
  Heart,
  Images,
  LayoutGrid,
  Link as LinkIcon,
  RefreshCw,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import { useTheme } from '../../hooks/useTheme';
import { FolderBreadcrumb } from './components/FolderBreadcrumb';
import { GalleryGrid, type GalleryColumnCount } from './components/GalleryGrid';
import { Lightbox } from './components/Lightbox';
import {
  DriveApiError,
  fetchDriveFolderContents,
  isRootFolderAllowed,
} from '../drive-gallery/lib/driveApi';
import { formatDriveErrorStatus, logDriveAlbumView } from '../drive-gallery/lib/driveHistory';
import { buildShareableAlbumUrl, parseDriveFolderInput } from '../drive-gallery/lib/driveUrl';
import {
  formatFavoriteFilenames,
  loadFavorites,
  saveFavorites,
  toggleFavoriteId,
} from '../drive-gallery/lib/favorites';
import type {
  DriveBreadcrumbNode,
  DriveFolderContents,
  DriveFolderItem,
  GalleryLayoutMode,
} from '../drive-gallery/types';

interface Props {
  standalone?: boolean;
}

const COLUMN_OPTIONS: GalleryColumnCount[] = [2, 3, 4, 5];

export default function DriveGalleryUpdatePage({ standalone = false }: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { siteConfig } = useRemoteConfig();
  const { theme, setTheme } = useTheme();
  const isCyber = theme === 'cyber';

  const urlFolderId = searchParams.get('id')?.trim() || '';
  const urlAlbumTitle = searchParams.get('title')?.trim() || '';
  const urlResourceKey = searchParams.get('rk')?.trim() || '';

  const [linkInput, setLinkInput] = useState(urlFolderId);
  const [customTitle, setCustomTitle] = useState(urlAlbumTitle);
  const [inputError, setInputError] = useState<string | null>(null);

  const [rootFolderId, setRootFolderId] = useState(urlFolderId);
  const [rootResourceKey, setRootResourceKey] = useState(urlResourceKey);
  const [breadcrumbs, setBreadcrumbs] = useState<DriveBreadcrumbNode[]>([]);

  const [folderData, setFolderData] = useState<DriveFolderContents | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [layoutMode, setLayoutMode] = useState<GalleryLayoutMode>('grid');
  const [columns, setColumns] = useState<GalleryColumnCount>(4);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [includeExtOnCopy, setIncludeExtOnCopy] = useState(true);
  const [favoriteList, setFavoriteList] = useState<string[]>(() => loadFavorites(urlFolderId));
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2500);
  }, []);

  const copyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast(label);
    },
    [showToast],
  );

  // Chế độ xem album chia sẻ (?clean=1): gắn tiêu đề & meta noindex
  useEffect(() => {
    if (!standalone) return;
    const displayTitle = urlAlbumTitle || folderData?.folderName || 'Album Ảnh Google Drive';
    document.title = displayTitle;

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
      if (created && meta) meta.remove();
      else if (meta) meta.content = prevContent;
    };
  }, [standalone, urlAlbumTitle, folderData?.folderName]);

  // Nạp yêu thích khi đổi Album gốc
  useEffect(() => {
    setFavoriteList(loadFavorites(rootFolderId));
    setOnlyFavorites(false);
  }, [rootFolderId]);

  const loadFolder = useCallback(
    async (
      targetId: string,
      opts: {
        isRoot?: boolean;
        resourceKey?: string;
        forceRefresh?: boolean;
        titleOverride?: string;
        pushBreadcrumb?: DriveFolderItem;
      } = {},
    ) => {
      const cleanId = targetId.trim();
      if (!cleanId) return;

      if (opts.isRoot) {
        if (!isRootFolderAllowed(cleanId, siteConfig.driveAllowedFolders)) {
          setFolderData(null);
          setLoadError('Album này chưa được cho phép xem.');
          logDriveAlbumView({
            apiUrl: siteConfig.adminApiUrl,
            folderId: cleanId,
            albumTitle: opts.titleOverride || '—',
            mediaCount: 0,
            mode: standalone ? 'shared' : 'manual',
            status: 'Bị chặn (Ngoài danh sách)',
            resourceKey: opts.resourceKey,
          });
          return;
        }
      }

      setLoading(true);
      setLoadError(null);
      setLightboxIndex(null);

      try {
        const res = await fetchDriveFolderContents({
          folderId: cleanId,
          apiKey: siteConfig.driveApiKey,
          resourceKey: opts.resourceKey,
          forceRefresh: opts.forceRefresh,
        });

        setFolderData(res);
        const resolvedName = opts.titleOverride?.trim() || res.folderName;

        if (opts.isRoot) {
          setBreadcrumbs([{ id: cleanId, name: resolvedName }]);
          logDriveAlbumView({
            apiUrl: siteConfig.adminApiUrl,
            folderId: cleanId,
            albumTitle: resolvedName,
            mediaCount: res.media.length,
            mode: standalone ? 'shared' : 'manual',
            status: res.media.length > 0 ? 'Thành công' : 'Thành công (Trống)',
            resourceKey: opts.resourceKey,
          });
        } else if (opts.pushBreadcrumb) {
          setBreadcrumbs((prev) => [...prev, opts.pushBreadcrumb!]);
        }
      } catch (err) {
        setFolderData(null);
        if (opts.isRoot) {
          logDriveAlbumView({
            apiUrl: siteConfig.adminApiUrl,
            folderId: cleanId,
            albumTitle: opts.titleOverride || '—',
            mediaCount: 0,
            mode: standalone ? 'shared' : 'manual',
            status: formatDriveErrorStatus(err),
            resourceKey: opts.resourceKey,
          });
        }
        if (err instanceof DriveApiError) {
          setLoadError(err.message);
        } else {
          setLoadError('Không tải được thư mục Google Drive. Vui lòng thử lại.');
        }
      } finally {
        setLoading(false);
      }
    },
    [siteConfig.adminApiUrl, siteConfig.driveAllowedFolders, siteConfig.driveApiKey, standalone],
  );

  // Tự mở album nếu URL đã có sẵn ?id=... và khi cấu hình Sheet Config (API key + adminApiUrl) đã sẵn sàng
  useEffect(() => {
    if (!urlFolderId || !siteConfig.driveApiKey) return;
    setRootFolderId(urlFolderId);
    setRootResourceKey(urlResourceKey);
    if (!linkInput) setLinkInput(urlFolderId);
    void loadFolder(urlFolderId, {
      isRoot: true,
      resourceKey: urlResourceKey || undefined,
      titleOverride: urlAlbumTitle || undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    urlFolderId,
    urlResourceKey,
    siteConfig.driveApiKey,
    siteConfig.adminApiUrl,
    siteConfig.driveAllowedFolders,
  ]);

  const handleSubmitLink = (e: FormEvent) => {
    e.preventDefault();
    setInputError(null);
    const parsed = parseDriveFolderInput(linkInput);
    if (!parsed) {
      setInputError(
        'Link hoặc Folder ID Google Drive chưa đúng định dạng (VD: https://drive.google.com/drive/folders/...).',
      );
      if (linkInput.trim()) {
        logDriveAlbumView({
          apiUrl: siteConfig.adminApiUrl,
          driveLink: linkInput.trim(),
          albumTitle: customTitle.trim() || '—',
          mediaCount: 0,
          mode: 'manual',
          status: 'Lỗi khác (Sai định dạng link)',
        });
      }
      return;
    }

    const nextParams = new URLSearchParams();
    nextParams.set('id', parsed.folderId);
    if (customTitle.trim()) nextParams.set('title', customTitle.trim());
    if (parsed.resourceKey) nextParams.set('rk', parsed.resourceKey);
    setSearchParams(nextParams);

    setRootFolderId(parsed.folderId);
    setRootResourceKey(parsed.resourceKey || '');
    void loadFolder(parsed.folderId, {
      isRoot: true,
      resourceKey: parsed.resourceKey,
      titleOverride: customTitle.trim() || undefined,
    });
  };

  const handleOpenSubfolder = (folder: DriveFolderItem) => {
    void loadFolder(folder.id, {
      isRoot: false,
      resourceKey: rootResourceKey || undefined,
      pushBreadcrumb: folder,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateBreadcrumb = (idx: number) => {
    const target = breadcrumbs[idx];
    if (!target) return;
    setBreadcrumbs((prev) => prev.slice(0, idx + 1));
    void loadFolder(target.id, {
      isRoot: false,
      resourceKey: rootResourceKey || undefined,
    });
  };

  const handleToggleFavorite = useCallback(
    (fileId: string) => {
      if (!rootFolderId) return;
      setFavoriteList((prev) => {
        const next = toggleFavoriteId(prev, fileId);
        saveFavorites(rootFolderId, next);
        return next;
      });
    },
    [rootFolderId],
  );

  const favoriteIds = useMemo(() => new Set(favoriteList), [favoriteList]);

  const displayedMedia = useMemo(() => {
    const media = folderData?.media ?? [];
    if (!onlyFavorites) return media;
    return media.filter((m) => favoriteIds.has(m.id));
  }, [folderData?.media, onlyFavorites, favoriteIds]);

  const albumHeading =
    customTitle.trim() ||
    urlAlbumTitle ||
    (breadcrumbs[0]?.name ?? folderData?.folderName) ||
    'Trình Xem Ảnh Từ Link Google Drive - Updating';

  const handleCopyShareLink = () => {
    if (!rootFolderId || typeof window === 'undefined') return;
    const shareUrl = buildShareableAlbumUrl(
      window.location.origin,
      rootFolderId,
      albumHeading,
      true,
      rootResourceKey || undefined,
    ).replace('/drive-gallery?', '/drive-gallery-update?');
    void copyText(shareUrl, 'Đã sao chép link chia sẻ bản duyệt trước!');
  };

  const handleCopyFavoriteNames = () => {
    const media = folderData?.media ?? [];
    const text = formatFavoriteFilenames(media, favoriteIds, includeExtOnCopy);
    if (!text) {
      showToast('Chưa có ảnh yêu thích nào trong thư mục này.');
      return;
    }
    const count = text.split('\n').length;
    void copyText(
      text,
      `Đã sao chép ${count} tên tệp (${includeExtOnCopy ? 'có đuôi' : 'không đuôi'})!`,
    );
  };

  const handleRefreshFolder = () => {
    const activeId = breadcrumbs[breadcrumbs.length - 1]?.id || rootFolderId;
    if (!activeId) return;
    void loadFolder(activeId, {
      isRoot: breadcrumbs.length <= 1,
      resourceKey: rootResourceKey || undefined,
      forceRefresh: true,
      titleOverride: breadcrumbs.length <= 1 ? customTitle.trim() || urlAlbumTitle || undefined : undefined,
    });
  };

  return (
    <div className={standalone ? 'min-h-screen pb-14' : 'space-y-5 pb-8'}>
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl dark:bg-cyan-500 dark:text-slate-950"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header tối giản riêng khi mở từ Link Chia Sẻ (?clean=1) */}
      {standalone && (
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-white/10 dark:bg-night/90">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow-sm">
                <Images className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                  {albumHeading}
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  {folderData ? `${folderData.media.length} ảnh & video` : 'Album ảnh Google Drive'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle theme={theme} onSelectTheme={setTheme} />
              <Link
                to="/"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-sky-400 hover:text-sky-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
              >
                KTIT Store
              </Link>
            </div>
          </div>
        </header>
      )}

      <div className={standalone ? 'mx-auto max-w-[1280px] space-y-5 px-4 pt-5 sm:px-6' : 'space-y-5'}>
        {/* Khung nhập Link Google Drive (chỉ hiện ở chế độ Công cụ, ẩn khi khách mở link chia sẻ ?clean=1) */}
        {!standalone && (
          <section
            className={
              isCyber
                ? 'cyber-pricing-card rounded-2xl border border-white/10 p-5 sm:p-6'
                : 'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6'
            }
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                  <Sparkles className="h-3 w-3" />
                  Bản duyệt trước (Updating) · Tách biệt với /drive-gallery
                </div>
                <h1 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                  Trình Xem Ảnh Từ Link Google Drive - Updating
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400 sm:text-sm">
                  Dán link thư mục Google Drive đã mở chia sẻ công khai để xem ảnh cưới, sự kiện, kỷ yếu siêu mượt kèm Lightbox & thả tim chọn ảnh.
                </p>
              </div>
            </div>

            {!siteConfig.driveApiKey && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50/90 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <strong>Chưa cấu hình Google Drive API Key:</strong> Vui lòng dán key vào ô{' '}
                  <code className="rounded bg-amber-200/50 px-1 py-0.5 font-mono dark:bg-white/10">
                    drive_api_key
                  </code>{' '}
                  trên tab <strong>Config</strong> của Google Sheet quản lý (hoặc biến{' '}
                  <code className="rounded bg-amber-200/50 px-1 py-0.5 font-mono dark:bg-white/10">
                    VITE_DRIVE_API_KEY
                  </code>
                  ).
                </div>
              </div>
            )}

            <form onSubmit={handleSubmitLink} className="mt-4 grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Link thư mục Google Drive hoặc Folder ID *
                </label>
                <div className="relative">
                  <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/1AbC..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 outline-none focus:border-sky-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400 sm:text-sm"
                  />
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Tên album (tùy chọn)
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="VD: Ảnh Cưới A & B"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-900 outline-none focus:border-sky-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400 sm:text-sm"
                />
              </div>

              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 px-4 text-xs font-bold text-white shadow-sm transition hover:from-sky-400 hover:to-cyan-400 disabled:opacity-60"
                >
                  <FolderOpen className="h-4 w-4 shrink-0" />
                  {loading ? 'Đang tải...' : 'Mở album'}
                </button>
              </div>
            </form>

            {inputError && (
              <p className="mt-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                {inputError}
              </p>
            )}
          </section>
        )}

        {/* Thanh Breadcrumb & Thư mục con */}
        {folderData && (
          <FolderBreadcrumb
            breadcrumbs={breadcrumbs}
            subfolders={folderData.folders}
            onNavigateBreadcrumb={handleNavigateBreadcrumb}
            onOpenFolder={handleOpenSubfolder}
          />
        )}

        {/* Thanh công cụ điều khiển Album */}
        {folderData && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white/90 px-3.5 py-2.5 dark:border-white/10 dark:bg-zinc-900/80">
            <div className="flex flex-wrap items-center gap-2">
              {/* Grid / Masonry */}
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
                <button
                  type="button"
                  onClick={() => setLayoutMode('grid')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    layoutMode === 'grid'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                      : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Lưới đều
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('masonry')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    layoutMode === 'masonry'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                      : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  <Columns className="h-3.5 w-3.5" />
                  Masonry
                </button>
              </div>

              {/* Số cột (Desktop/Tablet) */}
              <div className="hidden items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 sm:inline-flex dark:border-white/10 dark:bg-white/[0.04]">
                {COLUMN_OPTIONS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setColumns(col)}
                    title={`Hiển thị ${col} cột`}
                    className={`num rounded-lg px-2 py-1 text-xs font-bold transition ${
                      columns === col
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    {col} cột
                  </button>
                ))}
              </div>

              {/* Bộ lọc ảnh yêu thích */}
              <button
                type="button"
                onClick={() => setOnlyFavorites((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  onlyFavorites
                    ? 'border-rose-400 bg-rose-50 text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/20 dark:text-rose-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-rose-300 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300'
                }`}
              >
                <Heart
                  className="h-3.5 w-3.5 text-rose-500"
                  fill={onlyFavorites || favoriteList.length > 0 ? 'currentColor' : 'none'}
                />
                <span>Đã chọn ({favoriteList.length})</span>
              </button>

              {favoriteList.length > 0 && (
                <div className="inline-flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyFavoriteNames}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy danh sách tên file
                  </button>
                  <label className="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={includeExtOnCopy}
                      onChange={(e) => setIncludeExtOnCopy(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 accent-emerald-600 dark:accent-cyan-400"
                    />
                    <span>Kèm đuôi (.jpg)</span>
                  </label>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!standalone && rootFolderId && (
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:from-cyan-400 hover:to-teal-400"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Copy link chia sẻ
                </button>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={handleRefreshFolder}
                title="Tải lại từ Google Drive (bỏ qua cache)"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-sky-400 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Làm mới</span>
              </button>
            </div>
          </div>
        )}

        {/* Trạng thái Loading / Lỗi / Trống */}
        {loadError && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-xs font-semibold text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {loading && !folderData && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/[0.06]"
              />
            ))}
          </div>
        )}

        {folderData && !loading && displayedMedia.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white/80 py-14 text-center text-sm font-medium text-slate-500 dark:border-white/15 dark:bg-white/[0.02] dark:text-zinc-400">
            {onlyFavorites
              ? 'Chưa có ảnh hoặc video nào được thả tim trong thư mục này.'
              : folderData.folders.length > 0
                ? 'Thư mục này chỉ chứa các thư mục con ở trên — hãy bấm vào một thư mục con để xem ảnh.'
                : 'Thư mục này hiện chưa có ảnh hoặc video nào.'}
          </div>
        )}

        {folderData && displayedMedia.length > 0 && (
          <GalleryGrid
            items={displayedMedia}
            layoutMode={layoutMode}
            columns={columns}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onOpenLightbox={(idx) => setLightboxIndex(idx)}
          />
        )}
      </div>

      {lightboxIndex !== null && displayedMedia[lightboxIndex] && (
        <Lightbox
          items={displayedMedia}
          index={lightboxIndex}
          favoriteIds={favoriteIds}
          onChangeIndex={(next) => setLightboxIndex(next)}
          onToggleFavorite={handleToggleFavorite}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}
