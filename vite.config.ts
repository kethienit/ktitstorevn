import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const APPS_SCRIPT_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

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

async function forwardToAppsScript(targetUrl: string, payload: Record<string, unknown>) {
  // Bước 1: POST thủ công không tự follow để kiểm soát sạch 302 redirect sang script.googleusercontent.com
  const step1 = await fetch(targetUrl, {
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
      const resolvedUrl = new URL(location, targetUrl).toString();
      const step2 = await fetch(resolvedUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          Accept: 'application/json, text/plain, */*',
        },
      });
      return {
        status: step2.status,
        text: await step2.text(),
        finalUrl: step2.url,
      };
    }
  }

  return {
    status: step1.status,
    text: await step1.text(),
    finalUrl: step1.url,
  };
}

function attachAdminProxy(middlewares: {
  use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
}) {
  middlewares.use((req, res, next) => {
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

    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', async () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(raw || '{}') as {
          targetUrl?: string;
          payload?: Record<string, unknown>;
        };
        const targetUrl = String(parsed.targetUrl || '')
          .replace(/[\u200B-\u200D\uFEFF]/g, '')
          .trim()
          .replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');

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

        const payload = parsed.payload ?? {};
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
          console.error(
            `[admin-proxy] action=${action} HTTP=${result.status} non-JSON from ${result.finalUrl}: ${summary}`,
          );
          res.statusCode = 502;
          res.end(
            JSON.stringify({
              ok: false,
              error: `Apps Script trả về HTML thay vì JSON (HTTP ${result.status}): ${summary}`,
            }),
          );
        }
      } catch (err) {
        console.error('[admin-proxy] error:', err);
        res.statusCode = 502;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            ok: false,
            error: err instanceof Error ? err.message : 'Lỗi kết nối proxy tới Apps Script.',
          }),
        );
      }
    });
  });
}

function appsScriptProxyPlugin(): Plugin {
  return {
    name: 'ktit-apps-script-proxy',
    configureServer(server) {
      attachAdminProxy(server.middlewares);
    },
    configurePreviewServer(server) {
      attachAdminProxy(server.middlewares);
    },
  };
}

// base '/' chuẩn cho tên miền gốc trên Vercel / cPanel (public_html) với nhiều đường dẫn con (/bang-gia, /tinh-so-dien...)
export default defineConfig({
  base: '/',
  plugins: [react(), appsScriptProxyPlugin()],
});
