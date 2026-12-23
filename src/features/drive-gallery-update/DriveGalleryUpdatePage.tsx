import {
  AlertCircle,
  ArrowUpDown,
  Check,
  ChevronDown,
  Columns,
  Copy,
  FolderOpen,
  GitCompare,
  Heart,
  Images,
  LayoutGrid,
  Link as LinkIcon,
  QrCode,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import { useTheme } from '../../hooks/useTheme';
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
  DriveFolderItem,
  GalleryLayoutMode,
} from '../drive-gallery/types';
import { AlbumHeroCover } from './components/AlbumHeroCover';
import { AlbumQrModal } from './components/AlbumQrModal';
import { CompareModal } from './components/CompareModal';
import { FolderBreadcrumb } from './components/FolderBreadcrumb';
import { GalleryGrid, type GalleryColumnCount } from './components/GalleryGrid';
import { Lightbox } from './components/Lightbox';
import { SavedAlbumTabs } from './components/SavedAlbumTabs';
import {
  buildShortAlbumUrl,
  getRememberedSlugForFolder,
  saveShortAlbumLink,
  slugifyAlbumTitle,
  type AlbumShortLinkRecord,
} from './lib/albumShortLinks';
import {
  DriveApiError,
  fetchDriveFolderContentsUpdate,
  isRootFolderAllowed,
  matchesOrientationFilter,
  sortMediaItems,
  type DriveFolderContentsUpdate,
  type DriveMediaItemUpdate,
  type OrientationFilter,
  type SortMode,
} from './lib/driveApiUpdate';
import {
  QR_TITLE_FONTS,
  type QrTitleFontId,
} from './lib/qrCardRenderer';
import {
  loadSavedAlbums,
  removeSavedAlbum,
  reorderSavedAlbums,
  saveSavedAlbums,
  upsertSavedAlbum,
  type SavedAlbumItem,
} from './lib/savedAlbums';

interface Props {
  standalone?: boolean;
  isPreview?: boolean;
  initialAlbumOverride?: AlbumShortLinkRecord;
}

const COLUMN_OPTIONS: GalleryColumnCount[] = [2, 3, 4, 5];

function getResponsiveColumnConfig(width: number): {
  defaultCols: GalleryColumnCount;
  maxCols: GalleryColumnCount;
} {
  if (width < 480) return { defaultCols: 2, maxCols: 3 };
  if (width < 768) return { defaultCols: 3, maxCols: 4 };
  return { defaultCols: 4, maxCols: 5 };
}

const SORT_OPTIONS: Array<{ value: SortMode; label: string }> = [
  { value: 'az', label: 'A → Z' },
  { value: 'za', label: 'Z → A' },
  { value: 'newest', label: 'Mới nhất' },
];

export default function DriveGalleryUpdatePage({
  standalone = false,
  isPreview = true,
  initialAlbumOverride,
}: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { siteConfig } = useRemoteConfig();
  const { theme, setTheme } = useTheme();
  const isCyber = theme === 'cyber';

  const urlFolderId = initialAlbumOverride?.folderId || searchParams.get('id')?.trim() || '';
  const urlAlbumTitle = initialAlbumOverride?.title || searchParams.get('title')?.trim() || '';
  const urlResourceKey = initialAlbumOverride?.resourceKey || searchParams.get('rk')?.trim() || '';
  const urlCoverId = initialAlbumOverride?.coverId || searchParams.get('cover')?.trim() || '';
  const rawUrlFont = initialAlbumOverride?.fontId || searchParams.get('font')?.trim() || '';
  const urlFontId: QrTitleFontId = QR_TITLE_FONTS.some((f) => f.id === rawUrlFont)
    ? (rawUrlFont as QrTitleFontId)
    : 'playfair-display';

  const [linkInput, setLinkInput] = useState(urlFolderId);
  const [customTitle, setCustomTitle] = useState(urlAlbumTitle);
  const [inputError, setInputError] = useState<string | null>(null);

  const [rootFolderId, setRootFolderId] = useState(urlFolderId);
  const [rootResourceKey, setRootResourceKey] = useState(urlResourceKey);
  const [breadcrumbs, setBreadcrumbs] = useState<DriveBreadcrumbNode[]>([]);

  const [folderData, setFolderData] = useState<DriveFolderContentsUpdate | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewportCols, setViewportCols] = useState<{
    defaultCols: GalleryColumnCount;
    maxCols: GalleryColumnCount;
  }>(() => {
    if (typeof window === 'undefined') {
      return { defaultCols: 4, maxCols: 5 };
    }
    return getResponsiveColumnConfig(window.innerWidth);
  });
  const [layoutMode, setLayoutMode] = useState<GalleryLayoutMode>('masonry');
  const [columns, setColumns] = useState<GalleryColumnCount>(() => viewportCols.defaultCols);
  const userPickedColumnsRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const next = getResponsiveColumnConfig(window.innerWidth);
      setViewportCols((prev) =>
        prev.defaultCols === next.defaultCols && prev.maxCols === next.maxCols ? prev : next,
      );
      setColumns((cur) => {
        if (!userPickedColumnsRef.current) return next.defaultCols;
        return cur > next.maxCols ? next.maxCols : cur;
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const availableColumnOptions = useMemo(
    () => COLUMN_OPTIONS.filter((col) => col <= viewportCols.maxCols),
    [viewportCols.maxCols],
  );

  const effectiveColumns: GalleryColumnCount =
    columns > viewportCols.maxCols ? viewportCols.maxCols : columns;

  const handleSelectColumns = (col: GalleryColumnCount) => {
    userPickedColumnsRef.current = true;
    setColumns(col);
  };
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [includeExtOnCopy, setIncludeExtOnCopy] = useState(true);
  const [fileQuery, setFileQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('az');
  const [orientationFilter, setOrientationFilter] = useState<OrientationFilter>('all');
  const [naturalDimsMap, setNaturalDimsMap] = useState<
    Record<string, { width: number; height: number }>
  >({});
  const [favoriteList, setFavoriteList] = useState<string[]>(() => loadFavorites(urlFolderId));
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxItems, setLightboxItems] = useState<DriveMediaItemUpdate[] | null>(null);
  const [lightboxAutoPlay, setLightboxAutoPlay] = useState(false);
  const [selectedCoverId, setSelectedCoverId] = useState<string>(urlCoverId);
  const [savedShortSlug, setSavedShortSlug] = useState<string>(
    () => initialAlbumOverride?.slug || getRememberedSlugForFolder(urlFolderId),
  );
  const [savingCleanLink, setSavingCleanLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const galleryStartRef = useRef<HTMLDivElement | null>(null);

  // Chế độ So sánh 2 ảnh song song
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  // Danh sách album đã mở (lưu localStorage, ẩn hoàn toàn khi mở link gửi khách clean=1)
  const showSavedTabs = !standalone;
  const [savedAlbums, setSavedAlbums] = useState<SavedAlbumItem[]>(() =>
    !standalone ? loadSavedAlbums() : [],
  );

  // Menu dropdown Sắp xếp, Copy link chia sẻ, Tùy chỉnh Mobile & Modal QR Album
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);
  const shareMenuRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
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

  // Đóng dropdown sắp xếp / chia sẻ khi click ngoài hoặc bấm Esc
  useEffect(() => {
    if (!shareMenuOpen && !sortMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target as Node)) {
        setShareMenuOpen(false);
      }
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShareMenuOpen(false);
        setSortMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [shareMenuOpen, sortMenuOpen]);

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

  useEffect(() => {
    setFavoriteList(loadFavorites(rootFolderId));
    setOnlyFavorites(false);
    setOrientationFilter('all');
    setNaturalDimsMap({});
    setCompareIds([]);
    setCompareModalOpen(false);
    setSelectedCoverId(rootFolderId === urlFolderId ? urlCoverId : '');
    setSavedShortSlug(
      (rootFolderId === initialAlbumOverride?.folderId && initialAlbumOverride?.slug) ||
        getRememberedSlugForFolder(rootFolderId),
    );
  }, [
    initialAlbumOverride?.folderId,
    initialAlbumOverride?.slug,
    rootFolderId,
    urlCoverId,
    urlFolderId,
  ]);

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
      setLightboxItems(null);
      setCompareIds([]);
      setCompareModalOpen(false);

      try {
        const res = await fetchDriveFolderContentsUpdate({
          folderId: cleanId,
          apiKey: siteConfig.driveApiKey,
          resourceKey: opts.resourceKey,
          forceRefresh: opts.forceRefresh,
        });

        setFolderData(res);
        const resolvedName = opts.titleOverride?.trim() || res.folderName;

        if (opts.isRoot) {
          setBreadcrumbs([{ id: cleanId, name: resolvedName }]);
          if (showSavedTabs) {
            setSavedAlbums((prev) => {
              const next = upsertSavedAlbum(prev, {
                id: cleanId,
                title: resolvedName,
                count: res.media.length,
                resourceKey: opts.resourceKey,
              });
              saveSavedAlbums(next);
              return next;
            });
          }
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
    [
      showSavedTabs,
      siteConfig.adminApiUrl,
      siteConfig.driveAllowedFolders,
      siteConfig.driveApiKey,
      standalone,
    ],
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

  const handleSelectSavedAlbum = (album: SavedAlbumItem) => {
    setInputError(null);
    setLinkInput(album.id);
    setCustomTitle(album.title);
    setFileQuery('');
    setOnlyFavorites(false);
    setOrientationFilter('all');

    const nextParams = new URLSearchParams();
    nextParams.set('id', album.id);
    if (album.title.trim()) nextParams.set('title', album.title.trim());
    if (album.resourceKey) nextParams.set('rk', album.resourceKey);
    setSearchParams(nextParams);

    setRootFolderId(album.id);
    setRootResourceKey(album.resourceKey || '');
    void loadFolder(album.id, {
      isRoot: true,
      resourceKey: album.resourceKey,
      titleOverride: album.title.trim() || undefined,
    });
  };

  const handleRemoveSavedAlbum = (albumId: string) => {
    setSavedAlbums((prev) => {
      const next = removeSavedAlbum(prev, albumId);
      saveSavedAlbums(next);
      return next;
    });
  };

  const handleReorderSavedAlbums = (fromId: string, toId: string) => {
    setSavedAlbums((prev) => {
      const next = reorderSavedAlbums(prev, fromId, toId);
      saveSavedAlbums(next);
      return next;
    });
  };

  const handleOpenSubfolder = (folder: DriveFolderItem) => {
    setFileQuery('');
    setOnlyFavorites(false);
    setOrientationFilter('all');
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
    setFileQuery('');
    setOnlyFavorites(false);
    setOrientationFilter('all');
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

  const handleToggleCompare = useCallback((fileId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(fileId)) {
        return prev.filter((id) => id !== fileId);
      }
      if (prev.length >= 2) {
        setCompareModalOpen(true);
        return [prev[1], fileId];
      }
      const next = [...prev, fileId];
      if (next.length === 2) {
        setCompareModalOpen(true);
      }
      return next;
    });
  }, []);

  const handleSetCover = useCallback(
    (fileId: string) => {
      setSelectedCoverId((prev) => {
        const next = prev === fileId ? '' : fileId;
        showToast(
          next
            ? 'Đã đặt làm ảnh bìa mở màn & thẻ QR cho album!'
            : 'Đã gỡ ảnh bìa tùy chỉnh — album sẽ tự chọn ảnh mặc định.',
        );
        return next;
      });
    },
    [showToast],
  );

  const handleImageDimensionsLoaded = useCallback(
    (fileId: string, naturalWidth: number, naturalHeight: number) => {
      setNaturalDimsMap((prev) => {
        if (prev[fileId]) return prev;
        return { ...prev, [fileId]: { width: naturalWidth, height: naturalHeight } };
      });
    },
    [],
  );

  const favoriteIds = useMemo(() => new Set(favoriteList), [favoriteList]);
  const activeOrientation: OrientationFilter = orientationFilter;
  const isFiltered =
    onlyFavorites || Boolean(fileQuery.trim()) || activeOrientation !== 'all';

  const baseFilteredMedia = useMemo(() => {
    let media = folderData?.media ?? [];
    if (onlyFavorites) {
      media = media.filter((m) => favoriteIds.has(m.id));
    }
    const q = fileQuery.trim().toLowerCase();
    if (q) {
      media = media.filter((m) => m.name.toLowerCase().includes(q));
    }
    return media;
  }, [folderData?.media, onlyFavorites, favoriteIds, fileQuery]);

  const orientationCounts = useMemo(() => {
    let landscape = 0;
    let portrait = 0;
    for (const item of baseFilteredMedia) {
      if (matchesOrientationFilter(item, 'landscape', naturalDimsMap[item.id])) {
        landscape += 1;
      } else if (matchesOrientationFilter(item, 'portrait', naturalDimsMap[item.id])) {
        portrait += 1;
      }
    }
    return { landscape, portrait };
  }, [baseFilteredMedia, naturalDimsMap]);

  const displayedMedia = useMemo(() => {
    const filtered =
      activeOrientation === 'all'
        ? baseFilteredMedia
        : baseFilteredMedia.filter((m) =>
            matchesOrientationFilter(m, activeOrientation, naturalDimsMap[m.id]),
          );
    return sortMediaItems(filtered, sortMode);
  }, [activeOrientation, baseFilteredMedia, naturalDimsMap, sortMode]);

  const comparePair = useMemo<[DriveMediaItemUpdate, DriveMediaItemUpdate] | null>(() => {
    if (compareIds.length !== 2 || !folderData?.media) return null;
    const first = folderData.media.find((m) => m.id === compareIds[0]);
    const second = folderData.media.find((m) => m.id === compareIds[1]);
    if (!first || !second) return null;
    return [first, second];
  }, [compareIds, folderData?.media]);

  const albumHeading =
    customTitle.trim() ||
    urlAlbumTitle ||
    (breadcrumbs[0]?.name ?? folderData?.folderName) ||
    (isPreview ? 'Drive Gallery (Preview)' : 'Trình Xem Ảnh Từ Link Google Drive');

  useEffect(() => {
    if (isPreview && !standalone) {
      document.title = 'Drive Gallery (Preview) – KTIT Store';
    }
  }, [isPreview, standalone]);

  const makeShareUrl = useCallback(
    (clean: boolean, opts?: { coverId?: string; fontId?: QrTitleFontId }) => {
      if (!rootFolderId || typeof window === 'undefined') return '';
      const rawUrl = buildShareableAlbumUrl(
        window.location.origin,
        rootFolderId,
        albumHeading,
        clean,
        rootResourceKey || undefined,
      );
      const base = isPreview ? rawUrl.replace('/drive-gallery?', '/drive-gallery-update?') : rawUrl;
      if (!clean) return base;

      try {
        const parsed = new URL(base);
        const coverToUse = opts?.coverId ?? selectedCoverId;
        if (coverToUse) parsed.searchParams.set('cover', coverToUse);
        if (opts?.fontId && opts.fontId !== 'playfair-display') {
          parsed.searchParams.set('font', opts.fontId);
        }
        return parsed.toString();
      } catch {
        return base;
      }
    },
    [albumHeading, isPreview, rootFolderId, rootResourceKey, selectedCoverId],
  );

  const ensureShortAlbumUrl = useCallback(
    async (opts?: {
      slug?: string;
      title?: string;
      coverId?: string;
      fontId?: QrTitleFontId;
    }): Promise<string | null> => {
      if (!rootFolderId || typeof window === 'undefined' || !siteConfig.adminApiUrl.trim()) {
        return null;
      }
      try {
        const effectiveTitle = opts?.title?.trim() || albumHeading;
        const rec = await saveShortAlbumLink({
          apiUrl: siteConfig.adminApiUrl,
          slug:
            opts?.slug?.trim() ||
            savedShortSlug ||
            slugifyAlbumTitle(effectiveTitle, rootFolderId),
          folderId: rootFolderId,
          title: effectiveTitle,
          coverId: opts?.coverId ?? (selectedCoverId || undefined),
          fontId: opts?.fontId || 'playfair-display',
          resourceKey: rootResourceKey || undefined,
        });
        setSavedShortSlug(rec.slug);
        return buildShortAlbumUrl(window.location.origin, rec.slug);
      } catch {
        return null;
      }
    },
    [
      albumHeading,
      rootFolderId,
      rootResourceKey,
      savedShortSlug,
      selectedCoverId,
      siteConfig.adminApiUrl,
    ],
  );

  const handleCopyFullLink = () => {
    const url = makeShareUrl(false);
    if (!url) return;
    setShareMenuOpen(false);
    void copyText(url, 'Đã sao chép link đầy đủ!');
  };

  const handleCopyCleanLink = async () => {
    if (!rootFolderId || typeof window === 'undefined') return;
    setShareMenuOpen(false);

    if (initialAlbumOverride?.slug) {
      const existingShort = buildShortAlbumUrl(window.location.origin, initialAlbumOverride.slug);
      void copyText(existingShort, `Đã sao chép link rút gọn (/album/${initialAlbumOverride.slug})!`);
      return;
    }

    setSavingCleanLink(true);
    try {
      const shortUrl = await ensureShortAlbumUrl();
      if (shortUrl) {
        const shortPath = shortUrl.replace(window.location.origin, '');
        void copyText(shortUrl, `Đã tạo & sao chép link rút gọn (${shortPath})!`);
        return;
      }
    } finally {
      setSavingCleanLink(false);
    }

    const fallbackUrl = makeShareUrl(true);
    if (fallbackUrl) {
      void copyText(
        fallbackUrl,
        'Đã sao chép link gửi khách (cập nhật Code.gs để bật link rút gọn /album/...)',
      );
    }
  };

  const handleCopyFavoriteNames = () => {
    const sortedMedia = sortMediaItems(folderData?.media ?? [], sortMode);
    const text = formatFavoriteFilenames(sortedMedia, favoriteIds, includeExtOnCopy);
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

  const totalCount = folderData?.media.length ?? 0;
  const plusSuffix = folderData?.hasMoreRemote ? '+' : '';
  const headerCountLabel = folderData
    ? isFiltered
      ? `${displayedMedia.length} / ${totalCount}${plusSuffix} ảnh & video`
      : `${totalCount}${plusSuffix} ảnh & video`
    : 'Album ảnh Google Drive';

  // Ảnh bìa mở màn (Hero Cover) cho chế độ gửi khách (?clean=1)
  const heroCoverItem = useMemo<DriveMediaItemUpdate | null>(() => {
    if (!standalone || !folderData?.media.length) return null;
    const images = folderData.media.filter((m) => m.kind === 'image');
    if (images.length === 0) return null;

    if (urlCoverId) {
      const matched = images.find((img) => img.id === urlCoverId);
      if (matched) return matched;
    }

    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 640;
    const preferred = isMobileViewport
      ? images.find((img) => (img.height ?? 0) > (img.width ?? 0))
      : images.find((img) => (img.width ?? 0) > (img.height ?? 0));
    return preferred ?? images[0];
  }, [folderData?.media, standalone, urlCoverId]);

  const handleScrollToGallery = () => {
    galleryStartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleStartSlideshowFromHero = () => {
    const items = displayedMedia.length > 0 ? displayedMedia : (folderData?.media ?? []);
    if (items.length === 0) return;
    setLightboxItems(items);
    setLightboxAutoPlay(true);
    setLightboxIndex(0);
  };

  return (
    <div className={standalone ? 'min-h-screen pb-14' : 'space-y-5 pb-8'}>
      {toast && (
        <div
          role="status"
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-50 flex max-w-[calc(100vw-2.5rem)] items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl dark:bg-cyan-500 dark:text-slate-950"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Ảnh bìa mở màn toàn màn hình (Hero Cover) cho chế độ gửi khách ?clean=1 */}
      {heroCoverItem && (
        <AlbumHeroCover
          albumTitle={albumHeading}
          coverItem={heroCoverItem}
          countLabel={`${totalCount}${plusSuffix} ảnh`}
          fontId={urlFontId}
          onScrollToGallery={handleScrollToGallery}
          onStartSlideshow={handleStartSlideshowFromHero}
        />
      )}

      {/* Header tối giản riêng khi mở từ Link Chia Sẻ (?clean=1) */}
      {standalone && (
        <header
          ref={galleryStartRef}
          className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-white/10 dark:bg-night/90"
        >
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow-sm">
                <Images className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                  {albumHeading}
                </h1>
                <p className="num text-[11px] text-slate-500 dark:text-zinc-400">
                  {headerCountLabel}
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
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    isPreview
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'bg-sky-50 text-sky-700 dark:bg-cyan-500/15 dark:text-cyan-300'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {isPreview
                    ? 'Bản duyệt trước (Preview) · Tách biệt với /drive-gallery'
                    : 'Album Ảnh & Video Google Drive'}
                </div>
                <h1 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                  {isPreview ? 'Drive Gallery (Preview)' : 'Trình Xem Ảnh Từ Link Google Drive'}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400 sm:text-sm">
                  Dán link thư mục Google Drive đã mở chia sẻ công khai để xem ảnh cưới, sự kiện, kỷ yếu siêu mượt kèm Lightbox, So sánh 2 ảnh &amp; mã QR album.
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

        {/* Thanh Tab Lưu Album Đã Mở (kéo-thả sắp xếp, ẩn hoàn toàn khi clean=1) */}
        {showSavedTabs && savedAlbums.length > 0 && (
          <SavedAlbumTabs
            albums={savedAlbums}
            activeAlbumId={rootFolderId}
            activeCountText={
              folderData
                ? isFiltered
                  ? `${displayedMedia.length} / ${totalCount}${plusSuffix} ảnh`
                  : `${totalCount}${plusSuffix} ảnh`
                : undefined
            }
            isCyber={isCyber}
            onSelectAlbum={handleSelectSavedAlbum}
            onRemoveAlbum={handleRemoveSavedAlbum}
            onReorderAlbums={handleReorderSavedAlbums}
          />
        )}

        {/* Thanh Breadcrumb (ẩn thanh gốc khi clean=1 hoặc khi đã có Thanh Tab Album ở trên) + Thư mục con */}
        {folderData && (
          <FolderBreadcrumb
            breadcrumbs={breadcrumbs}
            subfolders={folderData.folders}
            totalCount={totalCount}
            filteredCount={displayedMedia.length}
            isFiltered={isFiltered}
            hasMoreRemote={folderData.hasMoreRemote}
            hideRootOnlyBreadcrumb={standalone || (showSavedTabs && savedAlbums.length > 0)}
            onNavigateBreadcrumb={handleNavigateBreadcrumb}
            onOpenFolder={handleOpenSubfolder}
          />
        )}

        {/* Thanh công cụ Sticky trên tablet/desktop (trên mobile thu gọn còn 2 hàng + ngăn Tùy chỉnh) */}
        {folderData && (
          <div
            className={`relative sm:sticky z-20 rounded-2xl border px-3 py-2.5 shadow-sm backdrop-blur-md transition-colors sm:px-3.5 ${
              standalone ? 'sm:top-[69px]' : 'sm:top-[74px]'
            } ${
              isCyber
                ? 'border-white/15 bg-zinc-950/85'
                : 'border-slate-200/85 bg-white/90 dark:border-white/10 dark:bg-zinc-900/90'
            }`}
          >
            {/* GIAO DIỆN MOBILE (< 640px): 2 hàng gọn + ngăn Tùy chỉnh xổ xuống */}
            <div className="space-y-2 sm:hidden">
              {/* Hàng 1: Lọc Tất cả | Dọc | Ngang + Đã chọn */}
              <div className="flex items-center justify-between gap-1.5">
                <div
                  role="group"
                  aria-label="Lọc hướng ảnh"
                  className="no-scrollbar flex min-w-0 flex-1 items-center overflow-x-auto rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-white/10 dark:bg-white/[0.04]"
                >
                  <button
                    type="button"
                    onClick={() => setOrientationFilter('all')}
                    aria-label={`Tất cả (${baseFilteredMedia.length})`}
                    title={`Tất cả (${baseFilteredMedia.length})`}
                    className={`inline-flex flex-1 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                      orientationFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0"
                    >
                      <path d="M4 16H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v1" />
                      <rect x="6" y="7" width="16" height="13" rx="2.5" />
                      <circle cx="11" cy="12" r="1.35" fill="currentColor" stroke="none" />
                      <path d="m10 20 5.5-5.5a1.5 1.5 0 0 1 2.1 0L22 18.8" />
                    </svg>
                    <span className="hidden min-[420px]:inline">Tất cả</span>
                    <span
                      className={`num hidden rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none min-[350px]:inline-block ${
                        orientationFilter === 'all'
                          ? 'bg-sky-100 text-sky-800 dark:bg-cyan-500/25 dark:text-cyan-200'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-zinc-300'
                      }`}
                    >
                      {baseFilteredMedia.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientationFilter('portrait')}
                    aria-label={`Ảnh dọc (${orientationCounts.portrait})`}
                    title={`Ảnh dọc (${orientationCounts.portrait})`}
                    className={`inline-flex flex-1 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                      orientationFilter === 'portrait'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block h-3 w-2 shrink-0 rounded-[2px] border-[1.5px] border-current"
                    />
                    <span className="hidden min-[420px]:inline">Dọc</span>
                    <span
                      className={`num hidden rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none min-[350px]:inline-block ${
                        orientationFilter === 'portrait'
                          ? 'bg-sky-100 text-sky-800 dark:bg-cyan-500/25 dark:text-cyan-200'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-zinc-300'
                      }`}
                    >
                      {orientationCounts.portrait}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientationFilter('landscape')}
                    aria-label={`Ảnh ngang (${orientationCounts.landscape})`}
                    title={`Ảnh ngang (${orientationCounts.landscape})`}
                    className={`inline-flex flex-1 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                      orientationFilter === 'landscape'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block h-2 w-3 shrink-0 rounded-[2px] border-[1.5px] border-current"
                    />
                    <span className="hidden min-[420px]:inline">Ngang</span>
                    <span
                      className={`num hidden rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none min-[350px]:inline-block ${
                        orientationFilter === 'landscape'
                          ? 'bg-sky-100 text-sky-800 dark:bg-cyan-500/25 dark:text-cyan-200'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-zinc-300'
                      }`}
                    >
                      {orientationCounts.landscape}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setOnlyFavorites((v) => !v)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    onlyFavorites
                      ? 'border-rose-400 bg-rose-50 text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/20 dark:text-rose-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-rose-300 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300'
                  }`}
                >
                  <Heart
                    className="h-3.5 w-3.5 text-rose-500"
                    fill={onlyFavorites || favoriteList.length > 0 ? 'currentColor' : 'none'}
                  />
                  <span
                    className={`num rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      onlyFavorites
                        ? 'bg-rose-200/80 text-rose-800 dark:bg-rose-500/35 dark:text-rose-100'
                        : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-zinc-300'
                    }`}
                  >
                    {favoriteList.length}
                  </span>
                </button>
              </div>

              {/* Hàng 2: Ô tìm tên file + Nút Tùy chỉnh */}
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={fileQuery}
                    onChange={(e) => setFileQuery(e.target.value)}
                    placeholder="Tìm tên file (0421)..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-7 text-xs font-medium text-slate-900 outline-none focus:border-sky-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-white dark:focus:border-cyan-400"
                  />
                  {fileQuery && (
                    <button
                      type="button"
                      onClick={() => setFileQuery('')}
                      aria-label="Xóa tìm kiếm"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setMobileToolsOpen((o) => !o)}
                  aria-expanded={mobileToolsOpen}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    mobileToolsOpen || compareMode
                      ? 'border-sky-400 bg-sky-50 text-sky-700 dark:border-cyan-400/60 dark:bg-cyan-500/20 dark:text-cyan-200'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Tùy chỉnh</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      mobileToolsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Ngăn Tùy chỉnh xổ xuống gọn gàng trên Mobile */}
              {mobileToolsOpen && (
                <div className="space-y-3 border-t border-slate-200/80 pt-3 dark:border-white/10">
                  {/* Bố cục + Số cột */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
                      <button
                        type="button"
                        onClick={() => setLayoutMode('masonry')}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                          layoutMode === 'masonry'
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                            : 'text-slate-500 dark:text-zinc-400'
                        }`}
                      >
                        <Columns className="h-3.5 w-3.5" />
                        Masonry
                      </button>
                      <button
                        type="button"
                        onClick={() => setLayoutMode('grid')}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                          layoutMode === 'grid'
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                            : 'text-slate-500 dark:text-zinc-400'
                        }`}
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Lưới đều
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
                      {availableColumnOptions.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => handleSelectColumns(col)}
                          className={`num rounded-lg px-2 py-1 text-xs font-bold transition ${
                            effectiveColumns === col
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
                              : 'text-slate-500 dark:text-zinc-400'
                          }`}
                        >
                          {col} cột
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sắp xếp */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                      <ArrowUpDown className="h-3.5 w-3.5" />
                      Sắp xếp
                    </span>
                    <div className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
                      {SORT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setSortMode(opt.value)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            sortMode === opt.value
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                              : 'text-slate-500 dark:text-zinc-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* So sánh + Làm mới */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCompareMode((cur) => {
                          const next = !cur;
                          if (!next) {
                            setCompareIds([]);
                            setCompareModalOpen(false);
                          }
                          return next;
                        });
                        setMobileToolsOpen(false);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        compareMode
                          ? 'border-cyan-400 bg-cyan-50 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-200'
                          : 'border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200'
                      }`}
                    >
                      <GitCompare className="h-3.5 w-3.5" />
                      <span>So sánh{compareMode ? ` (${compareIds.length}/2)` : ''}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleRefreshFolder();
                        setMobileToolsOpen(false);
                      }}
                      disabled={loading}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                      <span>Làm mới</span>
                    </button>
                  </div>

                  {/* Chia sẻ album & Tạo mã QR */}
                  {rootFolderId && (
                    <div className="space-y-1.5 border-t border-slate-200/70 pt-2.5 dark:border-white/10">
                      <button
                        type="button"
                        disabled={savingCleanLink}
                        onClick={() => {
                          setMobileToolsOpen(false);
                          void handleCopyCleanLink();
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-3 py-2.5 text-left text-xs font-bold text-white shadow-sm disabled:opacity-60"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Sparkles className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {savingCleanLink ? 'Đang tạo link ngắn...' : 'Copy link gửi khách'}
                          </span>
                        </span>
                        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
                          Khuyên dùng
                        </span>
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileToolsOpen(false);
                            handleCopyFullLink();
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
                        >
                          <LinkIcon className="h-3.5 w-3.5 text-sky-500" />
                          <span>Link đầy đủ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMobileToolsOpen(false);
                            setQrModalOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
                        >
                          <QrCode className="h-3.5 w-3.5 text-emerald-500" />
                          <span>Tạo mã QR</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* GIAO DIỆN TABLET / DESKTOP (>= 640px): 1 hàng ≥1280px, 2 hàng 900–1279px, 3 hàng 640–899px */}
            <div className="hidden sm:flex sm:flex-col sm:gap-2 xl:flex-row xl:flex-nowrap xl:items-center xl:justify-between xl:gap-1.5">
              {/* Hàng 1 (sm..lg) / Nhóm trái (xl+): Bố cục + Số cột + Yêu thích */}
              <div className="flex flex-wrap items-center gap-1.5 xl:flex-nowrap">
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('masonry')}
                    title="Chế độ Masonry (xếp gạch tự nhiên)"
                    aria-label="Chế độ Masonry"
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition xl:px-2 ${
                      layoutMode === 'masonry'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <Columns className="h-3.5 w-3.5" />
                    <span className="xl:hidden">Masonry</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('grid')}
                    title="Chế độ Lưới đều (ô vuông)"
                    aria-label="Chế độ Lưới đều"
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition xl:px-2 ${
                      layoutMode === 'grid'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span className="xl:hidden">Lưới đều</span>
                  </button>
                </div>

                <div className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
                  {availableColumnOptions.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => handleSelectColumns(col)}
                      title={`Hiển thị ${col} cột`}
                      className={`num min-w-[26px] rounded-lg px-1.5 py-1 text-xs font-bold transition ${
                        effectiveColumns === col
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
                          : 'text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {col}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setOnlyFavorites((v) => !v)}
                  title={`Lọc ảnh đã thả tim (${favoriteList.length})`}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                    onlyFavorites
                      ? 'border-rose-400 bg-rose-50 text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/20 dark:text-rose-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-rose-300 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300'
                  }`}
                >
                  <Heart
                    className="h-3.5 w-3.5 text-rose-500"
                    fill={onlyFavorites || favoriteList.length > 0 ? 'currentColor' : 'none'}
                  />
                  <span
                    className={`num rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      onlyFavorites
                        ? 'bg-rose-200/80 text-rose-800 dark:bg-rose-500/35 dark:text-rose-100'
                        : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-zinc-300'
                    }`}
                  >
                    {favoriteList.length}
                  </span>
                </button>
              </div>

              {/* Hàng 2 & 3 (640–899px) / Hàng 2 (900–1279px) / Nhóm giữa + phải (≥1280px) */}
              <div className="flex flex-col gap-2 min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between min-[900px]:gap-1.5 xl:flex-1 xl:flex-nowrap">
                {/* Hàng 2 (640–899px): Ô tìm tên file + Sắp xếp */}
                <div className="flex items-center gap-1.5 min-[900px]:shrink-0">
                <div className="relative flex-1 transition-[width] duration-200 min-[900px]:w-36 min-[900px]:flex-initial min-[900px]:focus-within:w-44">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={fileQuery}
                    onChange={(e) => setFileQuery(e.target.value)}
                    placeholder="Tìm file..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs font-medium text-slate-900 outline-none focus:border-sky-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-white dark:focus:border-cyan-400"
                  />
                  {fileQuery && (
                    <button
                      type="button"
                      onClick={() => setFileQuery('')}
                      aria-label="Xóa tìm kiếm"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div ref={sortMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setSortMenuOpen((o) => !o)}
                    aria-expanded={sortMenuOpen}
                    aria-label="Sắp xếp ảnh"
                    className={`inline-flex min-w-[96px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                      sortMenuOpen
                        ? 'border-sky-400 bg-sky-50 text-sky-700 dark:border-cyan-400/60 dark:bg-cyan-500/15 dark:text-cyan-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-sky-400 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:border-cyan-400/50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-400" />
                      <span>{SORT_OPTIONS.find((opt) => opt.value === sortMode)?.label}</span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                        sortMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {sortMenuOpen && (
                    <div className="absolute left-0 right-0 z-30 mt-2 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/15 dark:bg-zinc-900">
                      {SORT_OPTIONS.map((opt) => {
                        const active = sortMode === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setSortMode(opt.value);
                              setSortMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                              active
                                ? 'bg-sky-50 text-sky-700 dark:bg-cyan-500/20 dark:text-cyan-200'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-white/10'
                            }`}
                          >
                            <span className="truncate">{opt.label}</span>
                            {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Hàng 3 (640–899px): Trái = Tất cả | Dọc | Ngang, Phải = So sánh + Chia sẻ + Làm mới */}
              <div className="flex items-center justify-between gap-1.5 min-[900px]:flex-1">
                {/* Bộ lọc hướng ảnh Ngang / Dọc (đồng bộ kiểu pill với Masonry | Lưới đều) */}
                <div
                  role="group"
                  aria-label="Lọc hướng ảnh"
                  className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-white/10 dark:bg-white/[0.04]"
                >
                  <button
                    type="button"
                    onClick={() => setOrientationFilter('all')}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      orientationFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0"
                    >
                      <path d="M4 16H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v1" />
                      <rect x="6" y="7" width="16" height="13" rx="2.5" />
                      <circle cx="11" cy="12" r="1.35" fill="currentColor" stroke="none" />
                      <path d="m10 20 5.5-5.5a1.5 1.5 0 0 1 2.1 0L22 18.8" />
                    </svg>
                    <span>Tất cả</span>
                    <span
                      className={`num rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        orientationFilter === 'all'
                          ? 'bg-sky-100 text-sky-800 dark:bg-cyan-500/25 dark:text-cyan-200'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-zinc-300'
                      }`}
                    >
                      {baseFilteredMedia.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientationFilter('portrait')}
                    title={`Lọc ảnh dọc (${orientationCounts.portrait})`}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      orientationFilter === 'portrait'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block h-3.5 w-2.5 shrink-0 rounded-[2px] border-[1.5px] border-current"
                    />
                    <span>Dọc</span>
                    <span
                      className={`num rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        orientationFilter === 'portrait'
                          ? 'bg-sky-100 text-sky-800 dark:bg-cyan-500/25 dark:text-cyan-200'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-zinc-300'
                      }`}
                    >
                      {orientationCounts.portrait}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientationFilter('landscape')}
                    title={`Lọc ảnh ngang (${orientationCounts.landscape})`}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      orientationFilter === 'landscape'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block h-2.5 w-3.5 shrink-0 rounded-[2px] border-[1.5px] border-current"
                    />
                    <span>Ngang</span>
                    <span
                      className={`num rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        orientationFilter === 'landscape'
                          ? 'bg-sky-100 text-sky-800 dark:bg-cyan-500/25 dark:text-cyan-200'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-zinc-300'
                      }`}
                    >
                      {orientationCounts.landscape}
                    </span>
                  </button>
                </div>

                {/* Nhóm phải: So sánh + Dropdown Copy link chia sẻ + Làm mới */}
                <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCompareMode((cur) => {
                      const next = !cur;
                      if (!next) {
                        setCompareIds([]);
                        setCompareModalOpen(false);
                      }
                      return next;
                    });
                  }}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                    compareMode
                      ? 'border-cyan-400 bg-cyan-50 text-cyan-700 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-sky-400 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300'
                  }`}
                >
                  <GitCompare className="h-3.5 w-3.5" />
                  <span>So sánh{compareMode ? ` (${compareIds.length}/2)` : ''}</span>
                </button>

                {rootFolderId && (
                  <div ref={shareMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShareMenuOpen((o) => !o)}
                      aria-expanded={shareMenuOpen}
                      title="Copy link chia sẻ & Tạo mã QR album"
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:from-cyan-400 hover:to-teal-400"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Chia sẻ</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${
                          shareMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {shareMenuOpen && (
                      <div className="absolute left-0 z-30 mt-2 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/15 dark:bg-zinc-900 sm:left-auto sm:right-0">
                        <button
                          type="button"
                          disabled={savingCleanLink}
                          onClick={() => void handleCopyCleanLink()}
                          className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-slate-100 disabled:opacity-60 dark:hover:bg-white/10"
                        >
                          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-500" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white">
                              <span>
                                {savingCleanLink ? 'Đang tạo link ngắn...' : 'Copy link gửi khách'}
                              </span>
                              <span className="rounded-full bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                                Khuyên dùng
                              </span>
                            </span>
                            <span className="mt-0.5 block text-[11px] font-normal text-slate-500 dark:text-zinc-400">
                              Tạo link rút gọn /album/... chuyên nghiệp, ẩn ô nhập link
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyFullLink}
                          className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-slate-100 dark:hover:bg-white/10"
                        >
                          <LinkIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-bold text-slate-800 dark:text-white">
                              Copy link đầy đủ công cụ
                            </span>
                            <span className="mt-0.5 block text-[11px] font-normal text-slate-500 dark:text-zinc-400">
                              Giữ nguyên menu web &amp; ô dán link Drive khác
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShareMenuOpen(false);
                            setQrModalOpen(true);
                          }}
                          className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-slate-100 dark:hover:bg-white/10"
                        >
                          <QrCode className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-bold text-slate-800 dark:text-white">
                              Tạo mã QR album
                            </span>
                            <span className="mt-0.5 block text-[11px] font-normal text-slate-500 dark:text-zinc-400">
                              Xuất ảnh thẻ QR nghệ thuật để in hoặc gửi Zalo
                            </span>
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRefreshFolder}
                  aria-label="Làm mới"
                  title="Làm mới — tải lại từ Google Drive (bỏ qua cache)"
                  className="inline-flex h-8 w-8 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 transition hover:border-sky-400 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                </div>
              </div>
              </div>
            </div>

            {/* Hàng phụ gọn khi có ảnh đã chọn để copy gửi thợ ảnh */}
            {favoriteList.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 dark:border-white/10">
                <div className="inline-flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyFavoriteNames}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy danh sách tên file
                  </button>
                  <label className="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={includeExtOnCopy}
                      onChange={(e) => setIncludeExtOnCopy(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 accent-emerald-600 dark:accent-cyan-400"
                    />
                    <span>Kèm đuôi (.jpg)</span>
                  </label>
                </div>

                {isFiltered && (
                  <span className="num text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    Đang hiển thị {displayedMedia.length} / {totalCount}
                    {plusSuffix} tệp
                  </span>
                )}
              </div>
            )}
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
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-white/80 px-4 py-14 text-center text-sm font-medium text-slate-500 dark:border-white/15 dark:bg-white/[0.02] dark:text-zinc-400">
            <p>
              {activeOrientation !== 'all'
                ? `Không có ảnh ${activeOrientation === 'landscape' ? 'ngang' : 'dọc'} nào khớp với bộ lọc hiện tại.`
                : fileQuery.trim()
                  ? `Không tìm thấy ảnh/video nào có tên khớp "${fileQuery.trim()}".`
                  : onlyFavorites
                    ? 'Chưa có ảnh hoặc video nào được thả tim trong thư mục này.'
                    : folderData.folders.length > 0
                      ? 'Thư mục này chỉ chứa các thư mục con ở trên — hãy bấm vào một thư mục con để xem ảnh.'
                      : 'Thư mục này hiện chưa có ảnh hoặc video nào.'}
            </p>
            {isFiltered && folderData.hasMoreRemote && (
              <p className="text-xs text-slate-400 dark:text-zinc-500">
                Thư mục vẫn còn ảnh ở các trang tiếp theo chưa tải hết — bạn có thể bấm tải thêm hoặc bỏ lọc để xem tiếp.
              </p>
            )}
            {isFiltered && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOrientationFilter('all');
                    setFileQuery('');
                    setOnlyFavorites(false);
                  }}
                  className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sky-400 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
                >
                  Xem tất cả ảnh
                </button>
                {folderData.hasMoreRemote && (
                  <button
                    type="button"
                    onClick={handleRefreshFolder}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-sky-400 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200"
                  >
                    Tải thêm ảnh
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {folderData && displayedMedia.length > 0 && (
          <GalleryGrid
            items={displayedMedia}
            layoutMode={layoutMode}
            columns={effectiveColumns}
            favoriteIds={favoriteIds}
            compareMode={compareMode}
            compareIds={compareIds}
            coverFileId={!standalone ? selectedCoverId : undefined}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onSetCover={!standalone ? handleSetCover : undefined}
            onImageDimensionsLoaded={handleImageDimensionsLoaded}
            onOpenLightbox={(idx) => {
              setLightboxItems(displayedMedia);
              setLightboxAutoPlay(false);
              setLightboxIndex(idx);
            }}
          />
        )}
      </div>

      {/* Thanh trạng thái nổi nhỏ khi đang bật Chế độ So sánh */}
      {compareMode && !compareModalOpen && (
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-cyan-400/40 bg-slate-900/95 px-3.5 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md">
          <GitCompare className="h-4 w-4 shrink-0 text-cyan-400" />
          <span className="whitespace-nowrap">
            {compareIds.length === 0
              ? 'Chọn 2 ảnh bất kỳ để so sánh'
              : compareIds.length === 1
                ? 'Đã chọn 1/2 ảnh — chọn thêm 1 ảnh nữa'
                : 'Đã chọn đủ 2/2 ảnh'}
          </span>
          {compareIds.length === 2 && comparePair && (
            <button
              type="button"
              onClick={() => setCompareModalOpen(true)}
              className="whitespace-nowrap rounded-lg bg-cyan-500 px-3 py-1 font-bold text-slate-950 hover:bg-cyan-400"
            >
              So sánh ngay
            </button>
          )}
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="whitespace-nowrap rounded-lg border border-white/15 px-2.5 py-1 text-zinc-300 hover:bg-white/10"
            >
              Chọn lại
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setCompareMode(false);
              setCompareIds([]);
            }}
            aria-label="Thoát chế độ so sánh"
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {lightboxIndex !== null && lightboxItems && lightboxItems[lightboxIndex] && (
        <Lightbox
          items={lightboxItems}
          index={lightboxIndex}
          favoriteIds={favoriteIds}
          enableSlideshow
          autoStartSlideshow={lightboxAutoPlay}
          coverFileId={!standalone ? selectedCoverId : undefined}
          onChangeIndex={(next) => setLightboxIndex(next)}
          onToggleFavorite={handleToggleFavorite}
          onSetCover={!standalone ? handleSetCover : undefined}
          onClose={() => {
            setLightboxIndex(null);
            setLightboxItems(null);
            setLightboxAutoPlay(false);
          }}
        />
      )}

      {compareModalOpen && comparePair && (
        <CompareModal
          items={comparePair}
          favoriteIds={favoriteIds}
          onToggleFavorite={handleToggleFavorite}
          onChangeSelection={() => {
            setCompareModalOpen(false);
            setCompareIds([]);
            setCompareMode(true);
          }}
          onClose={() => setCompareModalOpen(false)}
        />
      )}

      {qrModalOpen && rootFolderId && (
        <AlbumQrModal
          albumTitle={albumHeading}
          folderId={rootFolderId}
          initialSlug={savedShortSlug || undefined}
          cleanShareUrl={makeShareUrl(true)}
          fullShareUrl={makeShareUrl(false)}
          buildCleanShareUrl={(opts) => makeShareUrl(true, opts)}
          onSaveShortLink={
            siteConfig.adminApiUrl.trim()
              ? (opts) => ensureShortAlbumUrl(opts)
              : undefined
          }
          initialCoverId={selectedCoverId || undefined}
          totalPhotos={totalCount}
          coverCandidates={(folderData?.media ?? []).filter((m) => m.kind === 'image')}
          onCopyUrl={(url, label) => void copyText(url, label)}
          onNotify={showToast}
          onClose={() => setQrModalOpen(false)}
        />
      )}
    </div>
  );
}
