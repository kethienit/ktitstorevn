export interface ParsedDriveFolder {
  folderId: string;
  resourceKey?: string;
}

const RAW_FOLDER_ID_RE = /^[a-zA-Z0-9_-]{20,}$/;

/**
 * Tách Folder ID (và resourcekey nếu có) từ mọi dạng link Google Drive hoặc ID trần:
 * - https://drive.google.com/drive/folders/1AbC...
 * - https://drive.google.com/drive/u/0/folders/1AbC...?usp=sharing&resourcekey=0-xyz
 * - https://drive.google.com/open?id=1AbC...
 * - ID trần >= 20 ký tự
 */
export function parseDriveFolderInput(raw: string | undefined): ParsedDriveFolder | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (RAW_FOLDER_ID_RE.test(trimmed)) {
    return { folderId: trimmed };
  }

  let resourceKey: string | undefined;
  let folderId: string | null = null;

  // Thử parse dạng URL đầy đủ
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(candidate);
    const isDriveHost = /(^|\.)drive\.google\.com$/i.test(url.hostname) || /(^|\.)docs\.google\.com$/i.test(url.hostname);
    if (isDriveHost) {
      const rk = url.searchParams.get('resourcekey')?.trim();
      if (rk) resourceKey = rk;

      const folderMatch = url.pathname.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
      if (folderMatch) {
        folderId = folderMatch[1];
      } else {
        const queryId = url.searchParams.get('id')?.trim();
        if (queryId && /^[a-zA-Z0-9_-]{10,}$/.test(queryId)) {
          folderId = queryId;
        }
      }
    }
  } catch {
    // fallback regex bên dưới
  }

  if (!folderId) {
    const pathMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (pathMatch) {
      folderId = pathMatch[1];
    } else {
      const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
      if (idMatch) folderId = idMatch[1];
    }

    if (!resourceKey) {
      const rkMatch = trimmed.match(/[?&]resourcekey=([^&#]+)/i);
      if (rkMatch) resourceKey = decodeURIComponent(rkMatch[1]).trim() || undefined;
    }
  }

  if (!folderId) return null;
  return resourceKey ? { folderId, resourceKey } : { folderId };
}

/**
 * URL ảnh thumbnail qua lh3.googleusercontent.com (tránh lỗi 403/rate-limit của uc?export=view).
 */
export function buildThumbUrl(fileId: string, width = 600): string {
  return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w${width}`;
}

/**
 * URL ảnh nét cao cho Lightbox.
 */
export function buildLightboxImageUrl(fileId: string, width = 2000): string {
  return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w${width}`;
}

/**
 * URL nhúng trình phát video của Google Drive trong Lightbox.
 */
export function buildVideoPreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
}

/**
 * URL tải file gốc (ảnh hoặc video) từ Google Drive.
 */
export function buildOriginalDownloadUrl(fileId: string): string {
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
}

/**
 * Tạo link chia sẻ album trực tiếp (`/drive-gallery?id=...&title=...&clean=1`).
 */
export function buildShareableAlbumUrl(
  origin: string,
  folderId: string,
  title?: string,
  clean = true,
  resourceKey?: string,
): string {
  const params = new URLSearchParams();
  params.set('id', folderId);
  if (title && title.trim()) params.set('title', title.trim());
  if (resourceKey && resourceKey.trim()) params.set('rk', resourceKey.trim());
  if (clean) params.set('clean', '1');
  const base = origin.replace(/\/+$/, '');
  return `${base}/drive-gallery?${params.toString()}`;
}

/**
 * Định dạng thời lượng video từ millisecond sang `mm:ss` hoặc `h:mm:ss`.
 */
export function formatVideoDuration(durationMillis?: number): string {
  if (!durationMillis || !Number.isFinite(durationMillis) || durationMillis <= 0) return '';
  const totalSec = Math.round(durationMillis / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
