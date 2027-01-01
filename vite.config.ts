import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const APPS_SCRIPT_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
const ALLOWED_REDIRECT_HOST = 'script.googleusercontent.com';
const MAX_BODY_BYTES = 256 * 1024; // 256 KB
const UPSTREAM_TIMEOUT_MS = 20_000; // 20s

function cleanAppsScriptUrl(raw: string | undefined): string {
  return String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');
}

function extractHtmlSummary(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
  const plain = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  return title ? `${title}${plain ? ` — ${plain}` : ''}` : plain || 'Phản hồi trống';
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function forwardToAppsScript(targetUrl: string, payload: Record<string, unknown>) {
  // Bước 1: POST thủ công không tự follow để khóa chặt 302 redirect sang script.googleusercontent.com
  const step1 = await fetchWithTimeout(targetUrl, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
      Accept: 'application/json, text/plain, */*',
    },
    body: JSON.stringify(payload),
  });

  if (step1.status >= 300 && step1.status < 400) {
    const location = step1.headers.get('location');
    if (location) {
      const resolved = new URL(location, targetUrl);
      if (resolved.protocol !== 'https:' || resolved.hostname !== ALLOWED_REDIRECT_HOST) {
        throw new Error('Redirect từ Apps Script trỏ sang host không được phép.');
      }
      const step2 = await fetchWithTimeout(resolved.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Accept: 'application/json, text/plain, */*',
        },
      });
      return {
        status: step2.status,
        text: await step2.text(),
      };
    }
  }

  return {
    status: step1.status,
    text: await step1.text(),
  };
}

function attachAdminProxy(
  middlewares: {
    use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
  },
  serverAppsScriptUrl: string,
  serverProxySecret: string,
) {
  middlewares.use((req, res, next) => {
    if (req.url?.startsWith('/api/public-data')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
        return;
      }
      if (!APPS_SCRIPT_URL_RE.test(serverAppsScriptUrl)) {
        res.statusCode = 503;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, code: 'NOT_CONFIGURED' }));
        return;
      }
      void (async () => {
        try {
          const result = await forwardToAppsScript(serverAppsScriptUrl, {
            action: 'publicData',
            ...(serverProxySecret ? { _proxySecret: serverProxySecret } : {}),
          });
          const parsed = JSON.parse(result.text) as Record<string, unknown>;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          if (!parsed || !parsed.ok) {
            res.statusCode = 502;
            res.end(JSON.stringify({ ok: false, error: parsed?.error || 'Invalid Apps Script response' }));
            return;
          }
          res.statusCode = 200;
          res.end(JSON.stringify({ ...parsed, serverProxyReady: true }));
        } catch (err) {
          const isTimeout = err instanceof Error && err.name === 'AbortError';
          res.statusCode = isTimeout ? 504 : 502;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              ...(isTimeout ? { code: 'TIMEOUT' } : {}),
              error: isTimeout
                ? 'Kết nối tới Apps Script publicData quá thời gian chờ (20 giây).'
                : err instanceof Error
                  ? err.message
                  : 'Proxy error',
            }),
          );
        }
      })();
      return;
    }

    if (!req.url?.startsWith('/api/admin-proxy')) {
      next();
      return;
    }

    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
      return;
    }

    const contentLength = Number(req.headers['content-length'] || 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      res.statusCode = 413;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          ok: false,
          code: 'PAYLOAD_TOO_LARGE',
          error: 'Dung lượng dữ liệu gửi lên vượt quá giới hạn 256 KB.',
        }),
      );
      return;
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let rejectedTooLarge = false;

    req.on('data', (chunk: Buffer) => {
      if (rejectedTooLarge) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        rejectedTooLarge = true;
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            ok: false,
            code: 'PAYLOAD_TOO_LARGE',
            error: 'Dung lượng dữ liệu gửi lên vượt quá giới hạn 256 KB.',
          }),
        );
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', async () => {
      if (rejectedTooLarge) return;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(raw || '{}') as {
          targetUrl?: string;
          payload?: Record<string, unknown>;
        };

        // Khi đã cấu hình APPS_SCRIPT_URL ở máy chủ, ép dùng 100% URL này (bỏ qua targetUrl từ client)
        const hasServerTarget = APPS_SCRIPT_URL_RE.test(serverAppsScriptUrl);
        let targetUrl = '';
        if (hasServerTarget) {
          targetUrl = serverAppsScriptUrl;
        } else {
          const rawTarget = String(parsed.targetUrl || '').trim();
          targetUrl = rawTarget && rawTarget !== 'server-proxy' ? cleanAppsScriptUrl(rawTarget) : '';
        }

        if (!APPS_SCRIPT_URL_RE.test(targetUrl)) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              error: 'URL Apps Script không hợp lệ (phải có dạng https://script.google.com/macros/s/.../exec).',
            }),
          );
          return;
        }

        const vercelXff = String(req.headers['x-vercel-forwarded-for'] || '').trim();
        const realIp = String(req.headers['x-real-ip'] || '').trim();
        const xff = String(req.headers['x-forwarded-for'] || '').trim();
        const rawIp =
          (vercelXff ? vercelXff.split(',')[0].trim() : '') ||
          realIp ||
          (xff ? xff.split(',')[0].trim() : '') ||
          req.socket?.remoteAddress ||
          '';
        const cleanIp = rawIp.replace(/^::ffff:/, '').trim();

        const clientPayload =
          parsed.payload && typeof parsed.payload === 'object' ? { ...parsed.payload } : {};
        delete clientPayload._proxySecret;
        delete clientPayload._clientIp;
        delete clientPayload._clientGeo;

        const payload: Record<string, unknown> = {
          ...clientPayload,
          _clientIp: cleanIp === '::1' || cleanIp === '127.0.0.1' ? 'localhost' : cleanIp,
          _clientGeo: '',
          ...(serverProxySecret ? { _proxySecret: serverProxySecret } : {}),
        };
        const action = String(payload.action || 'unknown');
        const result = await forwardToAppsScript(targetUrl, payload);

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');

        // Kiểm tra chắc chắn phản hồi là JSON hợp lệ trước khi trả về frontend
        try {
          JSON.parse(result.text);
          res.statusCode = result.status;
          res.end(result.text);
        } catch {
          const summary = extractHtmlSummary(result.text);
          console.error(`[admin-proxy] action=${action} HTTP=${result.status} non-JSON: ${summary}`);
          res.statusCode = 502;
          res.end(
            JSON.stringify({
              ok: false,
              error: `Apps Script trả về HTML thay vì JSON (HTTP ${result.status}): ${summary}`,
            }),
          );
        }
      } catch (err) {
        const isTimeout = err instanceof Error && err.name === 'AbortError';
        console.error('[admin-proxy] error:', err instanceof Error ? err.message : err);
        res.statusCode = isTimeout ? 504 : 502;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            ok: false,
            ...(isTimeout ? { code: 'TIMEOUT' } : {}),
            error: isTimeout
              ? 'Kết nối tới Apps Script quá thời gian chờ (20 giây).'
              : err instanceof Error
                ? err.message
                : 'Lỗi kết nối proxy tới Apps Script.',
          }),
        );
      }
    });
  });
}

function appsScriptProxyPlugin(serverAppsScriptUrl: string, serverProxySecret: string): Plugin {
  return {
    name: 'ktit-apps-script-proxy',
    configureServer(server) {
      attachAdminProxy(server.middlewares, serverAppsScriptUrl, serverProxySecret);
    },
    configurePreviewServer(server) {
      attachAdminProxy(server.middlewares, serverAppsScriptUrl, serverProxySecret);
    },
  };
}

// base '/' chuẩn cho tên miền gốc trên Vercel / cPanel (public_html) với nhiều đường dẫn con (/bang-gia, /tinh-so-dien...)
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const serverAppsScriptUrl = cleanAppsScriptUrl(env.APPS_SCRIPT_URL);
  const serverProxySecret = String(env.ADMIN_PROXY_SECRET || '').trim();
  return {
    base: '/',
    plugins: [react(), appsScriptProxyPlugin(serverAppsScriptUrl, serverProxySecret)],
  };
});
