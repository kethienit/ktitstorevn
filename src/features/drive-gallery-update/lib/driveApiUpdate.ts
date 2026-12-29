import {
  DriveApiError,
  isRootFolderAllowed,
  mapDriveHttpError,
} from '../../drive-gallery/lib/driveApi';
import { naturalCompare, sortByNaturalName } from '../../drive-gallery/lib/naturalSort';
import type { DriveFolderItem, DriveMediaItem } from '../../drive-gallery/types';

export { DriveApiError, isRootFolderAllowed };

export type SortMode = 'az' | 'za' | 'newest';
export type OrientationFilter = 'all' | 'landscape' | 'portrait';

export interface DriveMediaItemUpdate extends DriveMediaItem {
  modifiedTime?: string;
  createdTime?: string;
  rotation?: number;
}

export interface DriveFolderContentsUpdate {
  folderId: string;
  folderName: string;
  folders: DriveFolderItem[];
  media: DriveMediaItemUpdate[];
  hasMoreRemote: boolean;
  fetchedAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_PREFIX = 'ktit_drive_update_cache_v3_';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const MAX_PAGES = 10;

interface DriveApiFileRaw {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  createdTime?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
    rotation?: number;
  };
  videoMediaMetadata?: {
    width?: number;
    height?: number;
    durationMillis?: string | number;
  };
}

interface DriveFilesListResponse {
  nextPageToken?: string;
  files?: DriveApiFileRaw[];
  error?: {
    code?: number;
    message?: string;
  };
}

export function isQuarterTurnRotation(rotation?: number): boolean {
  if (typeof rotation !== 'number' || !Number.isFinite(rotation)) return false;
  const abs = Math.abs(rotation);
  return abs === 1 || abs === 3 || abs === 90 || abs === 270;
}

export function getEffectiveMediaDimensions(
  item: DriveMediaItemUpdate,
  fallbackNatural?: { width: number; height: number },
): { width: number; height: number } | null {
  if (
    typeof item.width === 'number' &&
    item.width > 0 &&
    typeof item.height === 'number' &&
    item.height > 0
  ) {
    return { width: item.width, height: item.height };
  }
  if (
    fallbackNatural &&
    fallbackNatural.width > 0 &&
    fallbackNatural.height > 0
  ) {
    return fallbackNatural;
  }
  return null;
}

export function matchesOrientationFilter(
  item: DriveMediaItemUpdate,
  filter: OrientationFilter,
  fallbackNatural?: { width: number; height: number },
): boolean {
  if (filter === 'all') return true;
  const dims = getEffectiveMediaDimensions(item, fallbackNatural);
  if (!dims) return false;
  if (filter === 'landscape') return dims.width > dims.height;
  return dims.height > dims.width;
}

export function sortMediaItems(
  items: readonly DriveMediaItemUpdate[],
  mode: SortMode,
): DriveMediaItemUpdate[] {
  const list = [...items];
  if (mode === 'za') {
    return list.sort((a, b) => naturalCompare(b.name, a.name));
  }
  if (mode === 'newest') {
    return list.sort((a, b) => {
      const tb = Date.parse(b.modifiedTime || b.createdTime || '') || 0;
      const ta = Date.parse(a.modifiedTime || a.createdTime || '') || 0;
      if (tb !== ta) return tb - ta;
      return naturalCompare(a.name, b.name);
    });
  }
  return list.sort((a, b) => naturalCompare(a.name, b.name));
}

/**
 * Bỏ phần đuôi mở rộng ảnh/video phổ biến (VD: "MXC09998.JPG" -> "mxc09998").
 * Giữ nguyên nếu chuỗi bắt đầu bằng dấu chấm (VD: ".jpg") hoặc không có đuôi hợp lệ.
 */
export function stripMediaExtension(name: string): string {
  const trimmed = name.trim().toLowerCase();
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx <= 0) return trimmed;
  const ext = trimmed.slice(dotIdx + 1);
  if (/^[a-z0-9]{2,5}$/.test(ext)) {
    return trimmed.slice(0, dotIdx);
  }
  return trimmed;
}

/**
 * Lọc danh sách ảnh/video theo từ khóa tìm kiếm:
 * - Ưu tiên khớp nguyên chuỗi (hỗ trợ tên file có dấu cách như "anh cuoi 01").
 * - Nếu không khớp nguyên chuỗi và có nhiều từ khóa (cách nhau bởi dấu cách, `,`, `;`, xuống dòng),
 *   tách thành nhiều mã theo logic HOẶC (OR) để hiển thị đồng thời các ảnh khớp.
 * - Bỏ qua phần đuôi mở rộng khi so khớp để nhập "MXC09998.JPG" vẫn khớp "MXC09998.PNG" / "MXC09998.ARW".
 */
export function filterMediaByQuery<T extends { name: string }>(items: T[], rawQuery: string): T[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return items;

  const qStem = stripMediaExtension(q);
  const directMatches = items.filter((item) => {
    const lower = item.name.toLowerCase();
    const stem = stripMediaExtension(lower);
    return lower.includes(q) || (qStem.length > 0 && stem.includes(qStem));
  });

  if (directMatches.length > 0) {
    return directMatches;
  }

  const tokens = Array.from(
    new Set(
      q
        .split(/[\s,;]+/)
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  );

  if (tokens.length <= 1) {
    return [];
  }

  const normalizedTokens = tokens.map((token) => ({
    raw: token,
    stem: stripMediaExtension(token),
  }));

  return items.filter((item) => {
    const lower = item.name.toLowerCase();
    const stem = stripMediaExtension(lower);
    return normalizedTokens.some(
      (t) => lower.includes(t.raw) || (t.stem.length > 0 && stem.includes(t.stem)),
    );
  });
}

function getCacheKey(folderId: string): string {
  return `${CACHE_PREFIX}${folderId}`;
}

function readCache(folderId: string): DriveFolderContentsUpdate | null {
  if (!folderId || typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(getCacheKey(folderId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DriveFolderContentsUpdate;
    if (!parsed || typeof parsed.fetchedAt !== 'number') return null;
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) {
      window.sessionStorage.removeItem(getCacheKey(folderId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(data: DriveFolderContentsUpdate): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(getCacheKey(data.folderId), JSON.stringify(data));
  } catch {
    // Bỏ qua nếu sessionStorage đầy
  }
}

export async function fetchDriveFolderContentsUpdate({
  folderId,
  apiKey,
  resourceKey,
  forceRefresh = false,
  fetchImpl = fetch,
}: {
  folderId: string;
  apiKey: string;
  resourceKey?: string;
  forceRefresh?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<DriveFolderContentsUpdate> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new DriveApiError(
      'Chưa cấu hình Google Drive API Key (drive_api_key trên Sheet Config hoặc VITE_DRIVE_API_KEY).',
      'NO_API_KEY',
    );
  }

  const cleanFolderId = folderId.trim();
  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(cleanFolderId)) {
    throw new DriveApiError('Folder ID Google Drive không hợp lệ.', 'NOT_FOUND');
  }
  if (!forceRefresh) {
    const cached = readCache(cleanFolderId);
    if (cached) return cached;
  } else if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(getCacheKey(cleanFolderId));
    } catch {
      // Bỏ qua
    }
  }

  const headers: Record<string, string> = {};
  if (resourceKey && resourceKey.trim()) {
    headers['X-Goog-Drive-Resource-Keys'] = `${cleanFolderId}/${resourceKey.trim()}`;
  }

  const metaParams = new URLSearchParams({
    fields: 'id,name',
    supportsAllDrives: 'true',
    key: cleanKey,
  });
  const metaRes = await fetchImpl(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cleanFolderId)}?${metaParams.toString()}`,
    { headers },
  );

  if (!metaRes.ok) {
    let errMsg: string | undefined;
    try {
      const errBody = (await metaRes.json()) as { error?: { message?: string } };
      errMsg = errBody?.error?.message;
    } catch {
      errMsg = undefined;
    }
    throw mapDriveHttpError(metaRes.status, errMsg);
  }

  const metaJson = (await metaRes.json()) as { id?: string; name?: string };
  const folderName = metaJson.name?.trim() || 'Album Google Drive';

  const rawFiles: DriveApiFileRaw[] = [];
  let pageToken: string | undefined;
  let hasMoreRemote = false;

  for (let page = 0; page < MAX_PAGES; page++) {
    const listParams = new URLSearchParams({
      q: `'${cleanFolderId}' in parents and trashed = false`,
      fields:
        'nextPageToken,files(id,name,mimeType,modifiedTime,createdTime,imageMediaMetadata(width,height,rotation),videoMediaMetadata(width,height,durationMillis))',
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
      key: cleanKey,
    });
    if (pageToken) listParams.set('pageToken', pageToken);

    const listRes = await fetchImpl(
      `https://www.googleapis.com/drive/v3/files?${listParams.toString()}`,
      { headers },
    );

    if (!listRes.ok) {
      let errMsg: string | undefined;
      try {
        const errBody = (await listRes.json()) as DriveFilesListResponse;
        errMsg = errBody?.error?.message;
      } catch {
        errMsg = undefined;
      }
      throw mapDriveHttpError(listRes.status, errMsg);
    }

    const pageJson = (await listRes.json()) as DriveFilesListResponse;
    if (Array.isArray(pageJson.files)) {
      rawFiles.push(...pageJson.files);
    }
    if (!pageJson.nextPageToken) {
      hasMoreRemote = false;
      break;
    }
    pageToken = pageJson.nextPageToken;
    hasMoreRemote = true;
  }

  const folders: DriveFolderItem[] = [];
  const media: DriveMediaItemUpdate[] = [];

  for (const f of rawFiles) {
    if (!f.id || !f.mimeType) continue;
    if (f.mimeType === FOLDER_MIME) {
      folders.push({ id: f.id, name: f.name || 'Thư mục' });
    } else if (f.mimeType.startsWith('image/')) {
      const rawW = f.imageMediaMetadata?.width;
      const rawH = f.imageMediaMetadata?.height;
      const rot = f.imageMediaMetadata?.rotation;
      const swap = isQuarterTurnRotation(rot);
      const effectiveW = swap && rawW && rawH ? rawH : rawW;
      const effectiveH = swap && rawW && rawH ? rawW : rawH;

      media.push({
        id: f.id,
        name: f.name || f.id,
        mimeType: f.mimeType,
        kind: 'image',
        width: effectiveW,
        height: effectiveH,
        rotation: rot,
        modifiedTime: f.modifiedTime,
        createdTime: f.createdTime,
      });
    } else if (f.mimeType.startsWith('video/')) {
      const durRaw = f.videoMediaMetadata?.durationMillis;
      const durNum = durRaw !== undefined ? Number(durRaw) : undefined;
      media.push({
        id: f.id,
        name: f.name || f.id,
        mimeType: f.mimeType,
        kind: 'video',
        width: f.videoMediaMetadata?.width,
        height: f.videoMediaMetadata?.height,
        durationMillis: durNum && Number.isFinite(durNum) ? durNum : undefined,
        modifiedTime: f.modifiedTime,
        createdTime: f.createdTime,
      });
    }
  }

  const result: DriveFolderContentsUpdate = {
    folderId: cleanFolderId,
    folderName,
    folders: sortByNaturalName(folders),
    media: sortByNaturalName(media),
    hasMoreRemote,
    fetchedAt: Date.now(),
  };

  writeCache(result);
  return result;
}
