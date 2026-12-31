import { sanitizeCustomerRecords } from './customerLogic';
import { isValidAdminRole, normalizeAllowedTabs } from './rbac';
import type {
  AdminRole,
  AdminSession,
  AdminTabPermission,
  AdminUserRecord,
  AdminUserStatus,
  CustomerRecord,
  ServiceTabName,
} from '../types';

interface ApiResponseBase {
  ok: boolean;
  code?: string;
  error?: string;
}

export class AdminApiError extends Error {
  code?: string;
  data?: unknown;
  constructor(message: string, code?: string, data?: unknown) {
    super(message);
    this.code = code;
    this.data = data;
  }
}

/**
 * Làm sạch URL Google Apps Script đọc từ Sheet Config:
 * - Bỏ khoảng trắng đầu/cuối và ký tự ẩn zero-width
 * - Chuẩn hóa link nhiều tài khoản (/macros/u/1/s/...) về /macros/s/... để không bị redirect sang trang login Google
 */
export function sanitizeAppsScriptUrl(rawUrl: string | undefined): string {
  if (!rawUrl) return '';
  const cleaned = rawUrl
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
  if (cleaned === 'server-proxy') return 'server-proxy';
  return cleaned.replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');
}

function parseJsonResponse<T extends ApiResponseBase>(rawText: string): T {
  let data: T;
  try {
    data = JSON.parse(rawText) as T;
  } catch {
    throw new AdminApiError(
      'Phản hồi từ Apps Script không phải JSON hợp lệ. Hãy kiểm tra quyền truy cập Web App đã đặt là "Bất kỳ ai (Anyone)".',
    );
  }
  if (!data.ok) {
    throw new AdminApiError(data.error || 'Yêu cầu thất bại.', data.code, data);
  }
  return data;
}

/**
 * Gửi POST tới Google Apps Script:
 * 1. Ưu tiên đi qua Same-Origin Proxy (/api/admin-proxy trên Vite Localhost & Vercel Serverless)
 *    -> Loại bỏ 100% lỗi CORS, redirect 302 chéo miền, cookie đa tài khoản Google trên Chrome và tiện ích chặn quảng cáo.
 * 2. Tự động fallback sang gọi trực tiếp Simple Request (không custom headers, body chuỗi thuần)
 *    nếu triển khai trên static hosting thuần không có /api/admin-proxy.
 */
const APPS_SCRIPT_TIMEOUT_MS = 25_000;

export function getAdminDeviceLabel(): string {
  if (typeof navigator === 'undefined') return '';
  const ua = navigator.userAgent || '';
  let os = 'Khác';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = '';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome|Chromium/i.test(ua)) browser = 'Safari';

  return browser ? `${os} · ${browser}` : os;
}

async function fetchWithTimeout(input: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), APPS_SCRIPT_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function postAppsScript<T extends ApiResponseBase>(
  apiUrl: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const cleanUrl = sanitizeAppsScriptUrl(apiUrl);
  if (!cleanUrl) {
    throw new AdminApiError(
      'Chưa cấu hình admin_api_url trên tab Config của Google Sheet.',
      'NO_API_URL',
    );
  }

  const enrichedPayload: Record<string, unknown> = {
    ...payload,
    clientDevice: payload.clientDevice ?? getAdminDeviceLabel(),
  };

  // Bước 1: Thử gọi qua Same-Origin Proxy (/api/admin-proxy) với timeout 25s
  try {
    const proxyRes = await fetchWithTimeout('/api/admin-proxy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        targetUrl: cleanUrl,
        payload: enrichedPayload,
      }),
    });

    const contentType = proxyRes.headers.get('content-type') || '';
    if (proxyRes.status !== 404 && contentType.includes('application/json')) {
      const rawText = await proxyRes.text();
      if (!proxyRes.ok && proxyRes.status >= 500) {
        let parsedErr: ApiResponseBase | null = null;
        try {
          parsedErr = JSON.parse(rawText) as ApiResponseBase;
        } catch {
          parsedErr = null;
        }
        if (parsedErr?.error) {
          throw new AdminApiError(parsedErr.error, parsedErr.code);
        }
      } else {
        return parseJsonResponse<T>(rawText);
      }
    }
  } catch (err) {
    if (err instanceof AdminApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new AdminApiError(
        'Kết nối Apps Script quá thời gian chờ (25 giây). Vui lòng thử lại.',
        'TIMEOUT',
      );
    }
    // Nếu /api/admin-proxy không tồn tại (static host), chuyển sang gọi trực tiếp bên dưới
  }

  // Nếu dùng chế độ ẩn URL trên server Vercel (`server-proxy`), chỉ đi qua `/api/admin-proxy`
  if (cleanUrl === 'server-proxy') {
    throw new AdminApiError(
      'Không kết nối được /api/admin-proxy. Hãy kiểm tra biến môi trường APPS_SCRIPT_URL trên Vercel.',
    );
  }

  // Bước 2: Fallback gọi trực tiếp chuẩn Simple Request (timeout 25s)
  let res: Response;
  try {
    res = await fetchWithTimeout(cleanUrl, {
      method: 'POST',
      redirect: 'follow',
      credentials: 'omit',
      body: JSON.stringify(enrichedPayload),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new AdminApiError(
        'Kết nối Apps Script quá thời gian chờ (25 giây). Vui lòng thử lại.',
        'TIMEOUT',
      );
    }
    throw new AdminApiError(
      'Không kết nối được tới Apps Script (CORS / Mạng). Hãy kiểm tra URL kết thúc bằng /exec và quyền Web App là "Anyone".',
    );
  }

  if (!res.ok) {
    throw new AdminApiError(`Lỗi kết nối máy chủ Apps Script (HTTP ${res.status}).`);
  }

  const rawText = await res.text();
  return parseJsonResponse<T>(rawText);
}

/**
 * Gửi GET tới Google Apps Script:
 * - Tuyệt đối không gắn custom headers
 * - Truyền tham số qua query string thông thường, redirect: 'follow', credentials: 'omit'
 */
export async function getAppsScript<T extends ApiResponseBase>(
  apiUrl: string,
  params?: Record<string, string>,
): Promise<T> {
  const cleanUrl = sanitizeAppsScriptUrl(apiUrl);
  if (!cleanUrl) {
    throw new AdminApiError(
      'Chưa cấu hình admin_api_url trên tab Config của Google Sheet.',
      'NO_API_URL',
    );
  }

  const urlObj = new URL(cleanUrl);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      urlObj.searchParams.set(k, v);
    }
  }

  const res = await fetch(urlObj.toString(), {
    method: 'GET',
    redirect: 'follow',
    credentials: 'omit',
  });

  if (!res.ok) {
    throw new AdminApiError(`Lỗi kết nối máy chủ Apps Script (HTTP ${res.status}).`);
  }

  const rawText = await res.text();
  return parseJsonResponse<T>(rawText);
}

interface RawSessionPayload {
  token: string;
  username: string;
  displayName?: string;
  role?: string;
  allowedTabs?: string[];
  expiresAt: number;
}

function normalizeSessionPayload(data: RawSessionPayload): AdminSession {
  const role: AdminRole = isValidAdminRole(data.role) ? data.role : 'viewer';
  const username = String(data.username || '').trim().toLowerCase();
  return {
    token: data.token,
    username,
    displayName: String(data.displayName || username).trim() || username,
    role,
    allowedTabs: normalizeAllowedTabs(role, data.allowedTabs),
    expiresAt: data.expiresAt,
  };
}

export async function adminLogin(
  apiUrl: string,
  username: string,
  password: string,
): Promise<AdminSession> {
  const data = await postAppsScript<ApiResponseBase & RawSessionPayload>(apiUrl, {
    action: 'login',
    username: username.trim().toLowerCase(),
    password,
  });
  return normalizeSessionPayload(data);
}

export async function adminLogout(
  apiUrl: string,
  token: string,
  logKind: 'manual' | 'idle' = 'manual',
  idleMinutes = 0,
): Promise<void> {
  try {
    await postAppsScript(apiUrl, {
      action: 'logout',
      token,
      logKind,
      idleMinutes,
    });
  } catch {
    // Không chặn đăng xuất phía client nếu mạng lỗi
  }
}

let inFlightListKey: string | null = null;
let inFlightListPromise: Promise<{ items: CustomerRecord[]; fetchedAt: number }> | null = null;

export async function adminListCustomers(
  apiUrl: string,
  token: string,
): Promise<{ items: CustomerRecord[]; fetchedAt: number }> {
  const key = `${sanitizeAppsScriptUrl(apiUrl)}::${token}`;
  if (inFlightListPromise && inFlightListKey === key) {
    return inFlightListPromise;
  }

  inFlightListKey = key;
  inFlightListPromise = (async () => {
    try {
      const data = await postAppsScript<
        ApiResponseBase & { items: CustomerRecord[]; fetchedAt: number }
      >(apiUrl, {
        action: 'list',
        token,
      });
      return {
        items: sanitizeCustomerRecords(data.items ?? []),
        fetchedAt: data.fetchedAt ?? Date.now(),
      };
    } finally {
      inFlightListKey = null;
      inFlightListPromise = null;
    }
  })();

  return inFlightListPromise;
}

export async function adminAddCustomer(
  apiUrl: string,
  token: string,
  payload: {
    tab: ServiceTabName;
    row: number;
    expectedOwner: string;
    customer: string;
    capacity?: string;
    plan: string;
    buyDate: string;
    expireDate: string;
    contact: string;
    price: number | null;
    note?: string;
    status?: boolean;
  },
): Promise<void> {
  await postAppsScript(apiUrl, { action: 'addCustomer', token, ...payload });
}

export async function adminUpdateCustomer(
  apiUrl: string,
  token: string,
  payload: {
    tab: ServiceTabName;
    row: number;
    expectedOwner: string;
    expectedCustomer: string;
    customer?: string;
    capacity?: string;
    plan?: string;
    buyDate?: string;
    expireDate?: string;
    contact?: string;
    price?: number | null;
    note?: string;
    status?: boolean;
  },
): Promise<void> {
  await postAppsScript(apiUrl, { action: 'updateCustomer', token, ...payload });
}

export async function adminRenewCustomer(
  apiUrl: string,
  token: string,
  payload: {
    tab: ServiceTabName;
    row: number;
    expectedOwner: string;
    expectedCustomer: string;
    plan: string;
    buyDate: string;
    expireDate: string;
    price: number | null;
  },
): Promise<void> {
  await postAppsScript(apiUrl, { action: 'renew', token, ...payload });
}

export async function adminClearSlot(
  apiUrl: string,
  token: string,
  payload: {
    tab: ServiceTabName;
    row: number;
    expectedOwner: string;
    expectedCustomer: string;
  },
): Promise<void> {
  await postAppsScript(apiUrl, { action: 'clearSlot', token, ...payload });
}

export async function adminMoveSlot(
  apiUrl: string,
  token: string,
  payload: {
    tab: ServiceTabName;
    fromRow: number;
    expectedFromOwner: string;
    expectedCustomer: string;
    toRow: number;
    expectedToOwner: string;
    capacity?: string;
  },
): Promise<void> {
  await postAppsScript(apiUrl, { action: 'moveSlot', token, ...payload });
}

export async function adminChangePassword(
  apiUrl: string,
  token: string,
  oldPassword: string,
  newPassword: string,
): Promise<AdminSession> {
  const data = await postAppsScript<ApiResponseBase & RawSessionPayload>(apiUrl, {
    action: 'changePassword',
    token,
    oldPassword,
    newPassword,
  });
  return normalizeSessionPayload(data);
}

function normalizeAdminUserList(raw: unknown): AdminUserRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const r = item as Partial<AdminUserRecord>;
      const role: AdminRole = isValidAdminRole(r.role) ? r.role : 'viewer';
      const status: AdminUserStatus = r.status === 'locked' ? 'locked' : 'active';
      const username = String(r.username || '').trim().toLowerCase();
      return {
        row: Number(r.row) || 0,
        username,
        displayName: String(r.displayName || username).trim() || username,
        role,
        allowedTabs: normalizeAllowedTabs(role, r.allowedTabs),
        status,
        createdAt: String(r.createdAt || ''),
        lastLogin: String(r.lastLogin || ''),
        tokenVersion: Number(r.tokenVersion) || 1,
      };
    })
    .filter((u) => u.row >= 2 && Boolean(u.username));
}

export interface AdminUserMutationResult {
  users: AdminUserRecord[];
  refreshedSession?: AdminSession;
}

export async function adminListUsers(
  apiUrl: string,
  token: string,
): Promise<{ users: AdminUserRecord[]; syncedAt: number }> {
  const data = await postAppsScript<
    ApiResponseBase & { users?: unknown[]; syncedAt?: number }
  >(apiUrl, {
    action: 'adminUsersList',
    token,
  });
  return {
    users: normalizeAdminUserList(data.users),
    syncedAt: typeof data.syncedAt === 'number' ? data.syncedAt : Date.now(),
  };
}

export async function adminCreateUser(
  apiUrl: string,
  token: string,
  payload: {
    username: string;
    displayName: string;
    password: string;
    role: AdminRole;
    allowedTabs: AdminTabPermission[];
  },
): Promise<AdminUserMutationResult> {
  const data = await postAppsScript<ApiResponseBase & { users?: unknown[] }>(apiUrl, {
    action: 'adminUserCreate',
    token,
    username: payload.username.trim().toLowerCase(),
    displayName: payload.displayName.trim(),
    password: payload.password,
    role: payload.role,
    allowedTabs: payload.allowedTabs,
  });
  return { users: normalizeAdminUserList(data.users) };
}

export async function adminUpdateUser(
  apiUrl: string,
  token: string,
  payload: {
    row: number;
    targetUsername: string;
    username: string;
    displayName: string;
    role: AdminRole;
    allowedTabs: AdminTabPermission[];
    status: AdminUserStatus;
  },
): Promise<AdminUserMutationResult> {
  const data = await postAppsScript<
    ApiResponseBase & { users?: unknown[]; refreshedSession?: RawSessionPayload }
  >(apiUrl, {
    action: 'adminUserUpdate',
    token,
    row: payload.row,
    targetUsername: payload.targetUsername.trim().toLowerCase(),
    username: payload.username.trim().toLowerCase(),
    displayName: payload.displayName.trim(),
    role: payload.role,
    allowedTabs: payload.allowedTabs,
    status: payload.status,
  });
  return {
    users: normalizeAdminUserList(data.users),
    refreshedSession: data.refreshedSession
      ? normalizeSessionPayload(data.refreshedSession)
      : undefined,
  };
}

export async function adminResetUserPassword(
  apiUrl: string,
  token: string,
  row: number,
  newPassword: string,
): Promise<AdminUserMutationResult> {
  const data = await postAppsScript<
    ApiResponseBase & { users?: unknown[]; refreshedSession?: RawSessionPayload }
  >(apiUrl, {
    action: 'adminUserResetPassword',
    token,
    row,
    newPassword,
  });
  return {
    users: normalizeAdminUserList(data.users),
    refreshedSession: data.refreshedSession
      ? normalizeSessionPayload(data.refreshedSession)
      : undefined,
  };
}

export async function adminToggleUserStatus(
  apiUrl: string,
  token: string,
  row: number,
): Promise<AdminUserMutationResult> {
  const data = await postAppsScript<ApiResponseBase & { users?: unknown[] }>(apiUrl, {
    action: 'adminUserToggleStatus',
    token,
    row,
  });
  return { users: normalizeAdminUserList(data.users) };
}

export async function adminDeleteUser(
  apiUrl: string,
  token: string,
  row: number,
): Promise<AdminUserMutationResult> {
  const data = await postAppsScript<ApiResponseBase & { users?: unknown[] }>(apiUrl, {
    action: 'adminUserDelete',
    token,
    row,
  });
  return { users: normalizeAdminUserList(data.users) };
}

export interface AdminLogEntry {
  time: string;
  user: string;
  category: string;
  action: string;
  target: string;
  detail: string;
  device: string;
}

export async function adminFetchLogs(
  apiUrl: string,
  token: string,
  limit = 200,
): Promise<{ logs: AdminLogEntry[]; total: number; syncedAt: number }> {
  const data = await postAppsScript<
    ApiResponseBase & { logs?: AdminLogEntry[]; total?: number; syncedAt?: number }
  >(apiUrl, {
    action: 'adminLogList',
    token,
    limit,
  });
  return {
    logs: Array.isArray(data.logs) ? data.logs : [],
    total: typeof data.total === 'number' ? data.total : 0,
    syncedAt: typeof data.syncedAt === 'number' ? data.syncedAt : Date.now(),
  };
}

export async function adminLogActivity(
  apiUrl: string,
  token: string,
  payload: {
    category: 'Bảo mật' | 'Khách hàng' | 'Tài khoản gốc';
    action: string;
    target: string;
    detail: string;
  },
): Promise<void> {
  try {
    await postAppsScript(apiUrl, {
      action: 'adminLogEvent',
      token,
      category: payload.category,
      logAction: payload.action,
      target: payload.target,
      detail: payload.detail,
    });
  } catch {
    // Không chặn thao tác người dùng nếu ghi log phụ thất bại
  }
}
