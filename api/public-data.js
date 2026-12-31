const APPS_SCRIPT_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

function cleanAppsScriptUrl(raw) {
  return String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');
}

async function fetchAppsScriptPublicData(targetUrl) {
  const step1 = await fetch(targetUrl, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
      Accept: 'application/json, text/plain, */*',
    },
    body: JSON.stringify({ action: 'publicData' }),
  });

  if (step1.status >= 300 && step1.status < 400) {
    const location = step1.headers.get('location');
    if (location) {
      const resolvedUrl = new URL(location, targetUrl).toString();
      const step2 = await fetch(resolvedUrl, {
        method: 'GET',
        redirect: 'follow',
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

  try {
    const result = await fetchAppsScriptPublicData(targetUrl);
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
    res.status(502).json({
      ok: false,
      error: err && err.message ? err.message : 'Không kết nối được Apps Script publicData.',
    });
  }
}
