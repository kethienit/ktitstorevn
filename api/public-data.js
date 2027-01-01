const APPS_SCRIPT_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
const ALLOWED_REDIRECT_HOST = 'script.googleusercontent.com';
const UPSTREAM_TIMEOUT_MS = 20_000; // 20s

function cleanAppsScriptUrl(raw) {
  return String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');
}

async function fetchWithTimeout(url, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAppsScriptPublicData(targetUrl, proxySecret) {
  const payload = {
    action: 'publicData',
    ...(proxySecret ? { _proxySecret: proxySecret } : {}),
  };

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
        headers: { Accept: 'application/json, text/plain, */*' },
      });
      return { status: step2.status, text: await step2.text() };
    }
  }

  return { status: step1.status, text: await step1.text() };
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  const targetUrl = cleanAppsScriptUrl(process.env.APPS_SCRIPT_URL);
  if (!APPS_SCRIPT_URL_RE.test(targetUrl)) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(503).json({
      ok: false,
      code: 'NOT_CONFIGURED',
      error: 'Chưa cấu hình biến môi trường APPS_SCRIPT_URL trên Vercel.',
    });
    return;
  }

  const proxySecret = String(process.env.ADMIN_PROXY_SECRET || '').trim();

  try {
    const result = await fetchAppsScriptPublicData(targetUrl, proxySecret);
    const parsed = JSON.parse(result.text);

    if (!parsed || !parsed.ok) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(502).json({
        ok: false,
        error: parsed?.error || 'Apps Script trả về dữ liệu không hợp lệ.',
      });
      return;
    }

    const noCache =
      req.query?.nocache === '1' ||
      (typeof req.url === 'string' && req.url.includes('nocache=1'));

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      noCache ? 'no-store' : 'public, s-maxage=60, stale-while-revalidate=300',
    );
    res.status(200).json({
      ...parsed,
      serverProxyReady: true,
    });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    if (err && err.name === 'AbortError') {
      res.status(504).json({
        ok: false,
        code: 'TIMEOUT',
        error: 'Kết nối tới Apps Script publicData quá thời gian chờ (20 giây).',
      });
      return;
    }
    res.status(502).json({
      ok: false,
      error: err && err.message ? err.message : 'Không kết nối được Apps Script publicData.',
    });
  }
}
