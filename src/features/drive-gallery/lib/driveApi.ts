import type { DriveFolderContents, DriveFolderItem, DriveMediaItem } from '../types';
import { sortByNaturalName } from './naturalSort';

export type DriveApiErrorCode =
  | 'NO_API_KEY'
  | 'NOT_ALLOWED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMIT'
  | 'NETWORK';

export class DriveApiError extends Error {
  status?: number;
  code: DriveApiErrorCode;

  constructor(message: string, code: DriveApiErrorCode, status?: number) {
    super(message);
    this.name = 'DriveApiError';
    this.code = code;
    this.status = status;
  }
}

export const CACHE_TTL_MS = 10 * 60 * 1000; // 10 phút
const CACHE_PREFIX = 'ktit_drive_cache_v1_';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const MAX_PAGES = 10;

interface DriveApiFileRaw {
  id: string;
  name: string;
  mimeType: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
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

export function getFolderCacheKey(folderId: string): string {
  return `${CACHE_PREFIX}${folderId}`;
}

/**
 * Kiểm tra Folder gốc có nằm trong danh sách cho phép (`drive_allowed_folders`) hay không.
 * Nếu danh sách trống -> mở cho tất cả folder công khai.
 */
export function isRootFolderAllowed(rootFolderId: string, allowedFolders: string[]): boolean {
  if (!allowedFolders || allowedFolders.length === 0) return true;
  return allowedFolders.includes(rootFolderId.trim());
}

export function mapDriveHttpError(status: number, bodyMessage?: string): DriveApiError {
  if (status === 403) {
    return new DriveApiError(
      "Không thể truy cập thư mục (403). Hãy kiểm tra folder đã bật chia sẻ 'Bất kỳ ai có đường liên kết' và API Key đã bật Google Drive API.",
      'FORBIDDEN',
      403,
    );
  }
  if (status === 404) {
    return new DriveApiError(
      'Không tìm thấy thư mục Google Drive (404). Vui lòng kiểm tra lại link hoặc Folder ID.',
      'NOT_FOUND',
      404,
    );
  }
  if (status === 429) {
    return new DriveApiError(
      'Vượt quá giới hạn truy cập tạm thời (429). Vui lòng chờ vài chục giây rồi bấm Làm mới.',
      'RATE_LIMIT',
      429,
    );
  }
  return new DriveApiError(
    bodyMessage
      ? `Lỗi Google Drive API (${status}): ${bodyMessage}`
      : `Không đọc được thư mục Google Drive (HTTP ${status}).`,
    'NETWORK',
    status,
  );
}

export function clearFolderCache(folderId: string): void {
  if (!folderId || typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(getFolderCacheKey(folderId));
  } catch {
    // Bỏ qua
  }
}

function readFolderCache(folderId: string, nowMs = Date.now()): DriveFolderContents | null {
  if (!folderId || typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(getFolderCacheKey(folderId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DriveFolderContents;
    if (!parsed || typeof parsed.fetchedAt !== 'number') return null;
    if (nowMs - parsed.fetchedAt > CACHE_TTL_MS) {
      window.sessionStorage.removeItem(getFolderCacheKey(folderId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeFolderCache(data: DriveFolderContents): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(getFolderCacheKey(data.folderId), JSON.stringify(data));
  } catch {
    // sessionStorage đầy thì bỏ qua cache
  }
}

export interface FetchDriveFolderOptions {
  folderId: string;
  apiKey: string;
  resourceKey?: string;
  forceRefresh?: boolean;
  fetchImpl?: typeof fetch;
}

export async function fetchDriveFolderContents({
  folderId,
  apiKey,
  resourceKey,
  forceRefresh = false,
  fetchImpl = fetch,
}: FetchDriveFolderOptions): Promise<DriveFolderContents> {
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
    const cached = readFolderCache(cleanFolderId);
    if (cached) return cached;
  } else {
    clearFolderCache(cleanFolderId);
  }

  const headers: Record<string, string> = {};
  if (resourceKey && resourceKey.trim()) {
    headers['X-Goog-Drive-Resource-Keys'] = `${cleanFolderId}/${resourceKey.trim()}`;
  }

  // Lấy tên thư mục hiện tại (bắt 404/403 sớm)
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

  // Đọc toàn bộ các trang bằng nextPageToken (tối đa 10 trang = 10.000 mục)
  const rawFiles: DriveApiFileRaw[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const listParams = new URLSearchParams({
      q: `'${cleanFolderId}' in parents and trashed = false`,
      fields:
        'nextPageToken,files(id,name,mimeType,imageMediaMetadata(width,height),videoMediaMetadata(width,height,durationMillis))',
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
    if (!pageJson.nextPageToken) break;
    pageToken = pageJson.nextPageToken;
  }

  const folders: DriveFolderItem[] = [];
  const media: DriveMediaItem[] = [];

  for (const f of rawFiles) {
    if (!f.id || !f.mimeType) continue;
    if (f.mimeType === FOLDER_MIME) {
      folders.push({ id: f.id, name: f.name || 'Thư mục' });
    } else if (f.mimeType.startsWith('image/')) {
      media.push({
        id: f.id,
        name: f.name || f.id,
        mimeType: f.mimeType,
        kind: 'image',
        width: f.imageMediaMetadata?.width,
        height: f.imageMediaMetadata?.height,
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
      });
    }
  }

  const result: DriveFolderContents = {
    folderId: cleanFolderId,
    folderName,
    folders: sortByNaturalName(folders),
    media: sortByNaturalName(media),
    fetchedAt: Date.now(),
  };

  writeFolderCache(result);
  return result;
}
