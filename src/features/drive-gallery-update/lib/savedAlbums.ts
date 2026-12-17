export interface SavedAlbumItem {
  id: string;
  title: string;
  count: number;
  resourceKey?: string;
}

const STORAGE_KEY = 'ktit_drive_saved_albums_v1';
export const MAX_SAVED_ALBUMS = 15;

export function loadSavedAlbums(): SavedAlbumItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedAlbumItem =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          item.id.trim().length > 0 &&
          typeof item.title === 'string',
      )
      .map((item) => ({
        id: item.id.trim(),
        title: item.title.trim() || 'Album Google Drive',
        count: typeof item.count === 'number' && Number.isFinite(item.count) ? item.count : 0,
        ...(typeof item.resourceKey === 'string' && item.resourceKey.trim()
          ? { resourceKey: item.resourceKey.trim() }
          : {}),
      }))
      .slice(0, MAX_SAVED_ALBUMS);
  } catch {
    return [];
  }
}

export function saveSavedAlbums(items: SavedAlbumItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_SAVED_ALBUMS)));
  } catch {
    // Bỏ qua nếu trình duyệt chặn hoặc đầy localStorage
  }
}

/**
 * Thêm mới hoặc cập nhật album trong danh sách lưu:
 * - Nếu id đã tồn tại: cập nhật title/count/resourceKey ngay tại vị trí cũ (giữ nguyên thứ tự người dùng đã sắp xếp).
 * - Nếu id mới: đưa lên đầu danh sách và giới hạn tối đa MAX_SAVED_ALBUMS.
 */
export function upsertSavedAlbum(
  list: SavedAlbumItem[],
  incoming: SavedAlbumItem,
): SavedAlbumItem[] {
  const cleanId = incoming.id.trim();
  if (!cleanId) return list;

  const normalized: SavedAlbumItem = {
    id: cleanId,
    title: incoming.title.trim() || 'Album Google Drive',
    count: Math.max(0, Math.floor(incoming.count || 0)),
    ...(incoming.resourceKey?.trim() ? { resourceKey: incoming.resourceKey.trim() } : {}),
  };

  const existingIdx = list.findIndex((item) => item.id === cleanId);
  if (existingIdx !== -1) {
    const next = [...list];
    next[existingIdx] = normalized;
    return next;
  }

  return [normalized, ...list].slice(0, MAX_SAVED_ALBUMS);
}

export function removeSavedAlbum(list: SavedAlbumItem[], id: string): SavedAlbumItem[] {
  return list.filter((item) => item.id !== id);
}

export function reorderSavedAlbums(
  list: SavedAlbumItem[],
  fromId: string,
  toId: string,
): SavedAlbumItem[] {
  if (fromId === toId) return list;
  const fromIdx = list.findIndex((item) => item.id === fromId);
  const toIdx = list.findIndex((item) => item.id === toId);
  if (fromIdx === -1 || toIdx === -1) return list;

  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}
