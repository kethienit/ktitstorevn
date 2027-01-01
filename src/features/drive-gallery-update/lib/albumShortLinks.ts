import { SERVER_PROXY_SENTINEL } from '../../../lib/publicDataApi';
import { buildSheetTabGvizUrl } from '../../../lib/remoteConfig';
import { postAppsScript } from '../../admin/lib/adminApi';
import { removeVietnameseTones } from '../../vietqr/lib/vietqrPayload';
import { QR_TITLE_FONTS, type QrTitleFontId } from './qrCardRenderer';

const ADMIN_SESSION_STORAGE_KEY = 'ktit:admin-crm:session:v2';

function readOptionalAdminToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { token?: string; expiresAt?: number };
    if (parsed?.token && typeof parsed.expiresAt === 'number' && parsed.expiresAt > Date.now()) {
      return parsed.token;
    }
  } catch {
    // ignore
  }
  return '';
}

export interface AlbumShortLinkRecord {
  slug: string;
  folderId: string;
  title: string;
  coverId?: string;
  fontId?: QrTitleFontId;
  resourceKey?: string;
  updatedAt?: string;
}

const SESSION_CACHE_PREFIX = 'ktit_short_album_v1_';
const FOLDER_TO_SLUG_KEY = 'ktit_album_slug_by_folder_v1';

interface GvizCell {
  v?: string | number | boolean | null;
  f?: string | null;
}

interface GvizRow {
  c?: Array<GvizCell | null>;
}

interface GvizResponse {
  status?: string;
  table?: {
    rows?: GvizRow[];
  };
}

function cellStr(cell: GvizCell | null | undefined): string {
  if (!cell || (cell.v === null && cell.v === undefined && !cell.f)) return '';
  if (typeof cell.v === 'string') return cell.v.trim();
  if (typeof cell.v === 'number') return String(cell.v);
  if (typeof cell.v === 'boolean') return cell.v ? 'true' : 'false';
  if (typeof cell.f === 'string') return cell.f.trim();
  return '';
}

function normalizeFontId(raw: string | undefined): QrTitleFontId {
  const clean = (raw || '').trim();
  return QR_TITLE_FONTS.some((f) => f.id === clean)
    ? (clean as QrTitleFontId)
    : 'playfair-display';
}

/**
 * Chuẩn hóa tên album tiếng Việt hoặc chuỗi nhập tay thành slug URL sạch (a-z, 0-9, dấu gạch ngang).
 */
export function slugifyAlbumTitle(raw: string, fallbackFolderId?: string): string {
  const cleaned = removeVietnameseTones(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);

  if (cleaned.length >= 2) return cleaned;
  const suffix = (fallbackFolderId || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 6)
    .toLowerCase();
  return `album-${suffix || 'ktit'}`;
}

export function buildShortAlbumUrl(origin: string, slug: string): string {
  const base = origin.replace(/\/+$/, '');
  const cleanSlug = slugifyAlbumTitle(slug);
  return `${base}/album/${encodeURIComponent(cleanSlug)}`;
}

export function getRememberedSlugForFolder(folderId: string): string {
  if (!folderId || typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(FOLDER_TO_SLUG_KEY);
    if (!raw) return '';
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map?.[folderId] === 'string' ? map[folderId] : '';
  } catch {
    return '';
  }
}

export function rememberSlugForFolder(folderId: string, slug: string): void {
  if (!folderId || !slug || typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(FOLDER_TO_SLUG_KEY);
    const map: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[folderId] = slug;
    window.localStorage.setItem(FOLDER_TO_SLUG_KEY, JSON.stringify(map));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

function writeSessionRecord(record: AlbumShortLinkRecord): void {
  if (typeof window === 'undefined' || !record.slug) return;
  try {
    window.sessionStorage.setItem(
      `${SESSION_CACHE_PREFIX}${record.slug.toLowerCase()}`,
      JSON.stringify(record),
    );
  } catch {
    // Bỏ qua
  }
}

function readSessionRecord(slug: string): AlbumShortLinkRecord | null {
  if (typeof window === 'undefined' || !slug) return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${slug.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AlbumShortLinkRecord;
    return parsed?.folderId ? parsed : null;
  } catch {
    return null;
  }
}

interface SaveAlbumLinkResponse {
  ok: boolean;
  slug?: string;
  record?: {
    slug: string;
    folderId: string;
    title: string;
    coverId?: string;
    fontId?: string;
    resourceKey?: string;
    updatedAt?: string;
  };
  error?: string;
}

/**
 * Lưu hoặc cập nhật link rút gọn `/album/:slug` lên tab `Album_Links` của Google Sheet qua Apps Script.
 */
export async function saveShortAlbumLink({
  apiUrl,
  slug,
  folderId,
  title,
  coverId,
  fontId = 'playfair-display',
  resourceKey,
}: {
  apiUrl: string;
  slug?: string;
  folderId: string;
  title: string;
  coverId?: string;
  fontId?: QrTitleFontId;
  resourceKey?: string;
}): Promise<AlbumShortLinkRecord> {
  const cleanApiUrl = apiUrl.trim();
  if (!cleanApiUrl) {
    throw new Error('Chưa cấu hình admin_api_url trên tab Config của Google Sheet.');
  }

  const desiredSlug = slugifyAlbumTitle(slug || title, folderId);
  const adminToken = readOptionalAdminToken();
  const res = await postAppsScript<SaveAlbumLinkResponse>(cleanApiUrl, {
    action: 'saveAlbumLink',
    ...(adminToken ? { token: adminToken } : {}),
    slug: desiredSlug,
    folderId: folderId.trim(),
    title: title.trim() || 'Album Ảnh',
    coverId: coverId?.trim() || '',
    fontId,
    resourceKey: resourceKey?.trim() || '',
  });

  if (!res?.ok || !res.slug) {
    throw new Error(res?.error || 'Không thể lưu link rút gọn lên Google Sheet.');
  }

  const record: AlbumShortLinkRecord = {
    slug: res.slug,
    folderId: res.record?.folderId || folderId.trim(),
    title: res.record?.title || title.trim() || 'Album Ảnh',
    coverId: res.record?.coverId || coverId?.trim() || undefined,
    fontId: normalizeFontId(res.record?.fontId || fontId),
    resourceKey: res.record?.resourceKey || resourceKey?.trim() || undefined,
    updatedAt: res.record?.updatedAt,
  };

  writeSessionRecord(record);
  rememberSlugForFolder(record.folderId, record.slug);
  return record;
}

/**
 * Đọc nhanh cấu hình album từ `slug`:
 * 1. Kiểm tra sessionStorage (0ms nếu vừa tạo trong phiên).
 * 2. Đọc trực tiếp từ Google Sheet CDN (`gviz/tq?sheet=Album_Links`) siêu nhanh (~120ms, không bị trễ cold-start).
 * 3. Nếu chưa kịp đồng bộ trên CDN thì fallback sang Apps Script `getAlbumLink`.
 */
export async function resolveShortAlbumLink({
  slug,
  sheetUrl,
  apiUrl,
}: {
  slug: string;
  sheetUrl: string;
  apiUrl?: string;
}): Promise<AlbumShortLinkRecord | null> {
  const cleanSlug = decodeURIComponent(slug || '')
    .trim()
    .toLowerCase();
  if (!cleanSlug) return null;

  const cached = readSessionRecord(cleanSlug);
  if (cached) return cached;

  const cleanApi = (apiUrl || '').trim();

  // Bước 2: Nếu KHÔNG chạy qua server-proxy (chế độ Sheet công khai cũ), thử đọc nhanh qua gviz/tq.
  // Khi đã bật server-proxy (Sheet Hạn chế), bỏ qua gviz/tq để tránh lỗi CORS thừa và gọi thẳng getAlbumLink.
  if (cleanApi !== SERVER_PROXY_SENTINEL) {
    const gvizUrl = buildSheetTabGvizUrl(sheetUrl, 'Album_Links', true);
    if (gvizUrl) {
      try {
        const resp = await fetch(gvizUrl, { cache: 'no-store' });
        if (resp.ok) {
          const text = await resp.text();
          const start = text.indexOf('{');
          const end = text.lastIndexOf('}');
          if (start !== -1 && end > start) {
            const parsed = JSON.parse(text.slice(start, end + 1)) as GvizResponse;
            const rows = parsed.table?.rows ?? [];
            for (const row of rows) {
              const cells = row.c ?? [];
              const rowSlug = cellStr(cells[0]).toLowerCase();
              const rowFolderId = cellStr(cells[1]);
              if (rowSlug === cleanSlug && rowFolderId) {
                const found: AlbumShortLinkRecord = {
                  slug: rowSlug,
                  folderId: rowFolderId,
                  title: cellStr(cells[2]) || 'Album Ảnh',
                  coverId: cellStr(cells[3]) || undefined,
                  fontId: normalizeFontId(cellStr(cells[4])),
                  resourceKey: cellStr(cells[5]) || undefined,
                  updatedAt: cellStr(cells[6]) || undefined,
                };
                writeSessionRecord(found);
                return found;
              }
            }
          }
        }
      } catch {
        // Chuyển sang fallback Apps Script bên dưới
      }
    }
  }

  // Bước 3: Tra cứu trực tiếp qua Apps Script getAlbumLink (hoạt động ngay cả khi Sheet đã khóa Hạn chế)
  if (cleanApi) {
    try {
      const res = await postAppsScript<SaveAlbumLinkResponse>(cleanApi, {
        action: 'getAlbumLink',
        slug: cleanSlug,
      });
      if (res?.ok && res.record?.folderId) {
        const found: AlbumShortLinkRecord = {
          slug: res.record.slug || cleanSlug,
          folderId: res.record.folderId,
          title: res.record.title || 'Album Ảnh',
          coverId: res.record.coverId || undefined,
          fontId: normalizeFontId(res.record.fontId),
          resourceKey: res.record.resourceKey || undefined,
          updatedAt: res.record.updatedAt,
        };
        writeSessionRecord(found);
        return found;
      }
    } catch {
      // Bỏ qua
    }
  }

  return null;
}
