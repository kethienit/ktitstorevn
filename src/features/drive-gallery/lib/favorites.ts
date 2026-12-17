import type { DriveMediaItem } from '../types';

const FAV_PREFIX = 'ktit_drive_fav_';

export function getFavoritesStorageKey(rootFolderId: string): string {
  return `${FAV_PREFIX}${rootFolderId}`;
}

export function loadFavorites(rootFolderId: string): string[] {
  if (!rootFolderId) return [];
  try {
    const raw = window.localStorage.getItem(getFavoritesStorageKey(rootFolderId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string' && x.length > 0);
  } catch {
    return [];
  }
}

export function saveFavorites(rootFolderId: string, ids: string[]): void {
  if (!rootFolderId) return;
  try {
    if (ids.length === 0) {
      window.localStorage.removeItem(getFavoritesStorageKey(rootFolderId));
    } else {
      window.localStorage.setItem(getFavoritesStorageKey(rootFolderId), JSON.stringify(ids));
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
}

export function toggleFavoriteId(current: string[], fileId: string): string[] {
  if (current.includes(fileId)) {
    return current.filter((id) => id !== fileId);
  }
  return [...current, fileId];
}

/**
 * Trả về danh sách tên file đã đánh dấu yêu thích theo đúng thứ tự hiển thị hiện tại (mỗi tên 1 dòng).
 */
export function formatFavoriteFilenames(media: DriveMediaItem[], favIds: Set<string>): string {
  return media
    .filter((item) => favIds.has(item.id))
    .map((item) => item.name)
    .join('\n');
}
