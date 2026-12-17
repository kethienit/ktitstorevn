import { postAppsScript } from '../../admin/lib/adminApi';
import { DriveApiError } from './driveApi';

export type DriveHistoryMode = 'manual' | 'shared';

const DOUBLE_CLICK_GUARD_MS = 4000;
const recentLogs = new Map<string, number>();

export interface LogDriveAlbumParams {
  apiUrl: string;
  folderId?: string;
  albumTitle?: string;
  driveLink?: string;
  mediaCount?: number;
  mode: DriveHistoryMode;
  status: string;
  resourceKey?: string;
}

export function formatDriveErrorStatus(err: unknown): string {
  if (err instanceof DriveApiError) {
    switch (err.code) {
      case 'FORBIDDEN':
        return 'Lỗi 403 (Chưa mở công khai)';
      case 'NOT_FOUND':
        return 'Lỗi 404 (Không tìm thấy)';
      case 'RATE_LIMIT':
        return 'Lỗi 429 (Quá giới hạn)';
      case 'NOT_ALLOWED':
        return 'Bị chặn (Ngoài danh sách)';
      case 'NO_API_KEY':
        return 'Lỗi khác (Thiếu API Key)';
      default:
        return err.status ? `Lỗi khác (HTTP ${err.status})` : 'Lỗi khác (Mạng)';
    }
  }
  return 'Lỗi khác';
}

export function detectClientDevice(): string {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent || '';

  const isIpad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const isIphone = /iPhone|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isAndroidMobile = isAndroid && /Mobile/i.test(ua);

  const formFactor = isIpad || (isAndroid && !isAndroidMobile)
    ? 'Tablet'
    : isIphone || isAndroidMobile || /Mobi/i.test(ua)
      ? 'Mobile'
      : 'Desktop';

  const os = isIphone
    ? 'iPhone'
    : isIpad
      ? 'iPad'
      : isAndroid
        ? 'Android'
        : /Windows/i.test(ua)
          ? 'Windows'
          : /Mac OS X|Macintosh/i.test(ua)
            ? 'macOS'
            : /Linux/i.test(ua)
              ? 'Linux'
              : 'Other';

  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /CriOS|Chrome\//i.test(ua)
      ? 'Chrome'
      : /FxiOS|Firefox\//i.test(ua)
        ? 'Firefox'
        : /Safari\//i.test(ua)
          ? 'Safari'
          : 'Browser';

  const screenStr =
    typeof window !== 'undefined' && window.screen
      ? ` (${window.screen.width}x${window.screen.height})`
      : '';

  return `${formFactor} · ${os} (${browser})${screenStr}`;
}

/**
 * Ghi ngầm lịch sử mỗi lần bấm Mở album (hoặc mở link chia sẻ) về 2 tab trên Sheet Quản lý:
 * - mode === 'manual' -> tab `Drive_TuMo`
 * - mode === 'shared' -> tab `Drive_ChiaSe`
 *
 * Chỉ chống bấm đúp trong 4 giây, chạy hoàn toàn ở nền để không làm chậm khách xem ảnh.
 */
export function logDriveAlbumView({
  apiUrl,
  folderId = '',
  albumTitle = '',
  driveLink = '',
  mediaCount = 0,
  mode,
  status,
  resourceKey,
}: LogDriveAlbumParams): void {
  const cleanUrl = apiUrl.trim();
  const cleanId = folderId.trim();
  const resolvedLink =
    driveLink.trim() ||
    (cleanId
      ? resourceKey
        ? `https://drive.google.com/drive/folders/${cleanId}?resourcekey=${encodeURIComponent(resourceKey)}`
        : `https://drive.google.com/drive/folders/${cleanId}`
      : '');

  if (!cleanUrl || (!cleanId && !resolvedLink)) return;

  const guardKey = `${mode}|${cleanId || resolvedLink}|${status}`;
  const now = Date.now();
  const prevTs = recentLogs.get(guardKey) ?? 0;
  if (now - prevTs < DOUBLE_CLICK_GUARD_MS) return;
  recentLogs.set(guardKey, now);

  void postAppsScript(cleanUrl, {
    action: 'logDriveHistory',
    mode,
    folderId: cleanId || '—',
    albumTitle: albumTitle.trim() || '—',
    driveLink: resolvedLink,
    mediaCount,
    status,
    device: detectClientDevice(),
  }).catch(() => {
    // Im lặng để không làm gián đoạn trải nghiệm xem ảnh của khách
  });
}
