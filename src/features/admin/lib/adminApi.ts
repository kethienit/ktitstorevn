import { sanitizeCustomerRecords } from './customerLogic';
import type { AdminSession, CustomerRecord, ServiceTabName } from '../types';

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
  return rawUrl
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');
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

  // Bước 1: Thử gọi qua Same-Origin Proxy (/api/admin-proxy) với timeout 25s
  try {
    const proxyRes = await fetchWithTimeout('/api/admin-proxy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        targetUrl: cleanUrl,
        payload,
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

  // Bước 2: Fallback gọi trực tiếp chuẩn Simple Request (timeout 25s)
  let res: Response;
  try {
    res = await fetchWithTimeout(cleanUrl, {
      method: 'POST',
      redirect: 'follow',
      credentials: 'omit',
      body: JSON.stringify(payload),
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

export async function adminLogin(
  apiUrl: string,
  username: string,
  password: string,
  expectedUser: string,
): Promise<AdminSession> {
  const data = await postAppsScript<
    ApiResponseBase & { token: string; username: string; expiresAt: number }
  >(apiUrl, {
    action: 'login',
    username,
    password,
    expectedUser,
  });
  return {
    token: data.token,
    username: data.username,
    expiresAt: data.expiresAt,
  };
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
): Promise<{ token: string; expiresAt: number }> {
  const data = await postAppsScript<ApiResponseBase & { token: string; expiresAt: number }>(
    apiUrl,
    {
      action: 'changePassword',
      token,
      oldPassword,
      newPassword,
    },
  );
  return { token: data.token, expiresAt: data.expiresAt };
}
