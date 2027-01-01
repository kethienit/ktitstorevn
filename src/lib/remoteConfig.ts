import type { SITE_CONFIG } from '../data/siteConfig';
import {
  isValidDefaultThemeSetting,
  type DefaultThemeSetting,
  type ThemePolicyConfig,
} from '../hooks/useTheme';
import type { ToolDefinition } from '../registry/tools';
import { fetchPublicData, SERVER_PROXY_SENTINEL } from './publicDataApi';

export type RemoteFeatureStatus = 'active' | 'hidden' | 'maintenance' | 'coming_soon';

export interface RemoteFeatureOverride {
  slug: string;
  status?: RemoteFeatureStatus;
  /** undefined = giữ mặc định trong code; '' = ẩn nhãn; chuỗi khác = ghi đè nhãn */
  badge?: string;
  order?: number;
  notice?: string;
}

export type RemoteConfigMap = Record<string, string>;

export interface RemoteConfigPayload {
  features: Record<string, RemoteFeatureOverride>;
  config: RemoteConfigMap;
}

export interface ResolvedTool extends Omit<ToolDefinition, 'status'> {
  status: RemoteFeatureStatus;
  notice?: string;
  /** Nếu đặt price_list_url là link ngoài (https://...), mục Bảng giá sẽ mở sang link này */
  externalUrl?: string;
}

export interface ResolvedSiteConfig {
  pricingSheetUrl: string;
  priceListUrl: string;
  topBannerText: string;
  vietqrMemoTemplate: string;
  comboVietqrMemoTemplate: string;
  orderCopyTemplate: string;
  comboOrderCopyTemplate: string;
  renewalReminderTemplate: string;
  /** Bật/tắt tính năng Giỏ hàng (gộp nhiều gói) trên /bang-gia (mặc định true) */
  enablePricingCart: boolean;
  /** Cấu hình Ẩn/Hiện các bộ Theme và Theme mặc định khi truy cập web */
  themes: ThemePolicyConfig;
  adminPath: string;
  adminUser: string;
  adminApiUrl: string;
  /** Số phút không thao tác để tự động đăng xuất Admin (<= 0 hoặc trống = tắt) */
  adminIdleMinutes: number;
  /** Google Drive API v3 Key cho công cụ /drive-gallery (ưu tiên Sheet Config, fallback VITE_DRIVE_API_KEY) */
  driveApiKey: string;
  /** Danh sách ID folder gốc được phép xem (trống = cho phép mọi folder công khai) */
  driveAllowedFolders: string[];
  contacts: {
    zaloPhone: string;
    zaloUrl: string;
    facebookUrl: string;
    messengerUrl: string;
    telegramHandle: string;
    telegramUrl: string;
    supportHours: string;
  };
}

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
    cols?: Array<{ label?: string }>;
    rows?: GvizRow[];
  };
}

const VALID_STATUSES = new Set<RemoteFeatureStatus>([
  'active',
  'hidden',
  'maintenance',
  'coming_soon',
]);

export function isSafeUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isExternalHttpUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Tạo URL Google Visualization JSON theo tên Tab (VD: "Features", "Config").
 */
export function buildSheetTabGvizUrl(
  sheetUrl: string,
  tabName: string,
  bustCache = true,
): string | null {
  const match = sheetUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) return null;
  const id = match[1];
  const params = new URLSearchParams({
    tqx: 'out:json',
    sheet: tabName,
    headers: '1',
  });
  if (bustCache) params.set('_ts', String(Date.now()));
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?${params.toString()}`;
}

function cellToString(cell: GvizCell | null | undefined): string {
  if (!cell || (cell.v === null && cell.v === undefined && !cell.f)) return '';
  if (typeof cell.v === 'string') return cell.v.trim();
  if (typeof cell.v === 'number') return String(cell.v);
  if (typeof cell.v === 'boolean') return cell.v ? 'true' : 'false';
  if (typeof cell.f === 'string') return cell.f.trim();
  return '';
}

function parseGvizJson(rawText: string): GvizResponse {
  const start = rawText.indexOf('{');
  const end = rawText.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Phản hồi Google Sheet không đúng định dạng gviz JSON.');
  }
  const parsed = JSON.parse(rawText.slice(start, end + 1)) as GvizResponse;
  if (parsed.status !== 'ok' || !Array.isArray(parsed.table?.rows)) {
    throw new Error('Không đọc được dữ liệu bảng từ Google Sheet.');
  }
  return parsed;
}

/**
 * Parse tab `Features` (cột: slug | status | badge | order | notice).
 */
export function parseFeaturesGviz(rawText: string): Record<string, RemoteFeatureOverride> {
  const parsed = parseGvizJson(rawText);
  const rows = parsed.table?.rows ?? [];
  const result: Record<string, RemoteFeatureOverride> = {};

  for (const row of rows) {
    const cells = row.c ?? [];
    const slug = cellToString(cells[0]).toLowerCase();
    if (!slug || slug === 'slug') continue;

    const rawStatus = cellToString(cells[1]).toLowerCase().replace(/-/g, '_');
    const status = VALID_STATUSES.has(rawStatus as RemoteFeatureStatus)
      ? (rawStatus as RemoteFeatureStatus)
      : undefined;

    const rawBadge = cellToString(cells[2]);
    let badge: string | undefined;
    if (rawBadge) {
      badge = rawBadge.toLowerCase() === 'none' || rawBadge === '-' ? '' : rawBadge;
    }

    const rawOrder = cellToString(cells[3]);
    const parsedOrder = rawOrder !== '' ? Number(rawOrder) : NaN;
    const order = Number.isFinite(parsedOrder) ? parsedOrder : undefined;

    const notice = cellToString(cells[4]) || undefined;

    result[slug] = {
      slug,
      ...(status !== undefined ? { status } : {}),
      ...(badge !== undefined ? { badge } : {}),
      ...(order !== undefined ? { order } : {}),
      ...(notice !== undefined ? { notice } : {}),
    };
  }

  return result;
}

/**
 * Parse tab `Config` (cột: key | value | description).
 */
export function parseConfigGviz(rawText: string): RemoteConfigMap {
  const parsed = parseGvizJson(rawText);
  const rows = parsed.table?.rows ?? [];
  const result: RemoteConfigMap = {};

  for (const row of rows) {
    const cells = row.c ?? [];
    const key = cellToString(cells[0]).toLowerCase();
    if (!key || key === 'key') continue;
    const value = cellToString(cells[1]);
    result[key] = value;
  }

  return result;
}

export async function fetchRemoteConfigFromSheet(
  sheetUrl: string,
  force = false,
): Promise<RemoteConfigPayload> {
  // Ưu tiên đọc từ Vercel Edge Cache (/api/public-data -> Apps Script)
  const publicData = await fetchPublicData({ force });
  if (publicData) {
    const config: RemoteConfigMap = { ...(publicData.config || {}) };
    if (publicData.serverProxyReady && !config.admin_api_url) {
      config.admin_api_url = SERVER_PROXY_SENTINEL;
    }
    return {
      features: publicData.features || {},
      config,
    };
  }

  // Fallback sang gviz/tq nếu chưa cấu hình APPS_SCRIPT_URL trên server
  const featuresUrl = buildSheetTabGvizUrl(sheetUrl, 'Features', true);
  const configUrl = buildSheetTabGvizUrl(sheetUrl, 'Config', true);
  if (!featuresUrl || !configUrl) {
    throw new Error('Link Google Sheet Remote Config không hợp lệ.');
  }

  const [featuresRes, configRes] = await Promise.allSettled([
    fetch(featuresUrl, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    }),
    fetch(configUrl, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    }),
  ]);

  if (featuresRes.status === 'rejected' && configRes.status === 'rejected') {
    throw new Error('Không thể kết nối tới Google Sheet Remote Config.');
  }

  const features =
    featuresRes.status === 'fulfilled' ? parseFeaturesGviz(featuresRes.value) : {};
  const config =
    configRes.status === 'fulfilled' ? parseConfigGviz(configRes.value) : {};

  return { features, config };
}

function defaultStatusOf(tool: ToolDefinition): RemoteFeatureStatus {
  return tool.status === 'ready' ? 'active' : 'coming_soon';
}

/**
 * Hợp nhất danh bạ công cụ mặc định trong code với cấu hình từ Google Sheet.
 */
export function mergeToolsWithRemoteConfig(
  baseTools: ToolDefinition[],
  remoteFeatures: Record<string, RemoteFeatureOverride>,
  remoteConfig: RemoteConfigMap,
): {
  allTools: ResolvedTool[];
  visibleTools: ResolvedTool[];
  activeTools: ResolvedTool[];
} {
  const rawPriceListUrl = remoteConfig.price_list_url?.trim();
  const externalPriceUrl = isExternalHttpUrl(rawPriceListUrl) ? rawPriceListUrl : undefined;

  const indexed = baseTools.map((tool, baseIndex) => {
    const ov = remoteFeatures[tool.slug];
    const status: RemoteFeatureStatus = ov?.status ?? defaultStatusOf(tool);
    const badge = ov?.badge !== undefined ? (ov.badge || undefined) : tool.badge;
    const order = ov?.order !== undefined ? ov.order : 1000 + baseIndex;

    const resolved: ResolvedTool = {
      ...tool,
      status,
      badge,
      notice: ov?.notice,
      externalUrl: tool.slug === 'bang-gia' ? externalPriceUrl : undefined,
    };

    return { resolved, order, baseIndex };
  });

  indexed.sort((a, b) => (a.order !== b.order ? a.order - b.order : a.baseIndex - b.baseIndex));

  const allTools = indexed.map((x) => x.resolved);
  const visibleTools = allTools.filter((t) => t.status !== 'hidden');
  const activeTools = allTools.filter((t) => t.status === 'active');

  return { allTools, visibleTools, activeTools };
}

const RESERVED_ADMIN_PATHS = new Set([
  '/',
  '/gioi-thieu',
  '/bang-gia',
  '/bang-gia-update',
  '/album',
  '/tinh-so-dien',
  '/tinh-tien-nuoc',
  '/lich-am-duong',
  '/mo-phong-mach-dien',
  '/tao-ma-vietqr',
  '/doc-so-tien-ngoai-te',
  '/tinh-tra-gop',
  '/tinh-lai-kep',
  '/tao-ma-qr',
  '/so-sanh-gia',
  '/kiem-tra-go-phim',
  '/lay-ma-mau',
  '/drive-gallery',
  '/drive-gallery-update',
]);

export function normalizeAdminPath(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const cleaned = withSlash.replace(/\/+$/, '');
  if (!/^\/[a-zA-Z0-9_-]{2,60}$/.test(cleaned)) return fallback;
  if (RESERVED_ADMIN_PATHS.has(cleaned.toLowerCase())) return fallback;
  return cleaned;
}

function cleanConfigUrl(raw: string | undefined): string {
  if (!raw) return '';
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
}

/**
 * Đọc `admin_idle_minutes` từ tab Config:
 * - Trống, chưa khai báo, sai định dạng hoặc <= 0 -> trả về 0 (tắt tự động đăng xuất).
 * - Số dương > 0 -> trả về số phút tương ứng.
 */
export function parseAdminIdleMinutes(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num;
}

/**
 * Tách danh sách Folder ID được phép từ chuỗi cách nhau bằng dấu phẩy / khoảng trắng / xuống dòng.
 */
export function parseDriveAllowedFolders(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);
}

function parseConfigBool(raw: string | undefined, defaultValue: boolean): boolean {
  const cleaned = (raw ?? '').trim().toLowerCase();
  if (!cleaned) return defaultValue;
  if (['false', '0', 'off', 'no', 'tat', 'tắt'].includes(cleaned)) return false;
  if (['true', '1', 'on', 'yes', 'bat', 'bật'].includes(cleaned)) return true;
  return defaultValue;
}

/**
 * Hợp nhất cấu hình chung SITE_CONFIG với tab `Config` từ Google Sheet.
 */
export function mergeSiteConfig(
  base: typeof SITE_CONFIG,
  remoteConfig: RemoteConfigMap,
): ResolvedSiteConfig {
  const cleanPricingSheet = cleanConfigUrl(remoteConfig.pricing_sheet_url);
  const pricingSheetUrl = isExternalHttpUrl(cleanPricingSheet)
    ? cleanPricingSheet
    : base.pricingSheetUrl;

  const cleanPriceList = cleanConfigUrl(remoteConfig.price_list_url);
  const priceListUrl = isSafeUrl(cleanPriceList) ? cleanPriceList : '';

  const topBannerText = remoteConfig.top_banner_text?.trim() ?? '';
  const vietqrMemoTemplate = remoteConfig.vietqr_memo_template?.trim() ?? '';
  const comboVietqrMemoTemplate = remoteConfig.combo_vietqr_memo_template?.trim() ?? '';
  const orderCopyTemplate = remoteConfig.order_copy_template?.trim() ?? '';
  const comboOrderCopyTemplate = remoteConfig.combo_order_copy_template?.trim() ?? '';
  const renewalReminderTemplate = remoteConfig.renewal_reminder_template?.trim() ?? '';
  const enablePricingCart = parseConfigBool(remoteConfig.enable_pricing_cart, true);

  const rawDefaultTheme = (remoteConfig.theme_default ?? '').trim().toLowerCase();
  const defaultTheme: DefaultThemeSetting = isValidDefaultThemeSetting(rawDefaultTheme)
    ? rawDefaultTheme
    : 'system';

  const themes: ThemePolicyConfig = {
    enableLight: parseConfigBool(remoteConfig.theme_enable_light, true),
    enableDark: parseConfigBool(remoteConfig.theme_enable_dark, true),
    enableCyber: parseConfigBool(remoteConfig.theme_enable_cyber, true),
    enableTet2027: parseConfigBool(remoteConfig.theme_enable_tet_2027, true),
    enableNoel2026: parseConfigBool(remoteConfig.theme_enable_noel_2026, false),
    defaultTheme,
  };
  const adminPath = normalizeAdminPath(remoteConfig.admin_path, base.admin.path);
  const adminUser = remoteConfig.admin_user?.trim() || base.admin.user;
  const cleanAdminApi = cleanConfigUrl(remoteConfig.admin_api_url);
  const adminApiUrl =
    cleanAdminApi === SERVER_PROXY_SENTINEL || isExternalHttpUrl(cleanAdminApi)
      ? cleanAdminApi
      : base.admin.apiUrl;
  const adminIdleMinutes = parseAdminIdleMinutes(remoteConfig.admin_idle_minutes);
  const envDriveKey =
    (typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string | undefined> }).env
        ?.VITE_DRIVE_API_KEY) ||
    '';
  const driveApiKey = remoteConfig.drive_api_key?.trim() || envDriveKey.trim();
  const driveAllowedFolders = parseDriveAllowedFolders(remoteConfig.drive_allowed_folders);

  return {
    pricingSheetUrl,
    priceListUrl,
    topBannerText,
    vietqrMemoTemplate,
    comboVietqrMemoTemplate,
    orderCopyTemplate,
    comboOrderCopyTemplate,
    renewalReminderTemplate,
    enablePricingCart,
    themes,
    adminPath,
    adminUser,
    adminApiUrl,
    adminIdleMinutes,
    driveApiKey,
    driveAllowedFolders,
    contacts: {
      zaloPhone: base.contacts.zaloPhone,
      zaloUrl: isExternalHttpUrl(remoteConfig.zalo_url)
        ? remoteConfig.zalo_url.trim()
        : base.contacts.zaloUrl,
      facebookUrl: isExternalHttpUrl(remoteConfig.facebook_url)
        ? remoteConfig.facebook_url.trim()
        : base.contacts.facebookUrl,
      messengerUrl: isExternalHttpUrl(remoteConfig.messenger_url)
        ? remoteConfig.messenger_url.trim()
        : base.contacts.messengerUrl,
      telegramHandle: base.contacts.telegramHandle,
      telegramUrl: isExternalHttpUrl(remoteConfig.telegram_url)
        ? remoteConfig.telegram_url.trim()
        : base.contacts.telegramUrl,
      supportHours: remoteConfig.support_hours?.trim() || base.contacts.supportHours,
    },
  };
}
