const APPS_SCRIPT_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function extractHtmlSummary(html) {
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

async function forwardToAppsScript(targetUrl, payload) {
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
      };
    }
  }

  return {
    status: step1.status,
    text: await step1.text(),
  };
}

function extractClientMeta(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').trim();
  const realIp = String(req.headers['x-real-ip'] || '').trim();
  const rawIp = (xff ? xff.split(',')[0].trim() : '') || realIp || req.socket?.remoteAddress || '';
  const ip = rawIp.replace(/^::ffff:/, '').trim();

  let city = String(req.headers['x-vercel-ip-city'] || '').trim();
  try {
    city = city ? decodeURIComponent(city) : '';
  } catch {
    // keep raw city string
  }
  const country = String(req.headers['x-vercel-ip-country'] || '').trim();
  const geo = [city, country].filter(Boolean).join(', ');
  return { ip, geo };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  try {
    let parsed = req.body;
    if (!parsed || typeof parsed !== 'object') {
      const raw = typeof req.body === 'string' ? req.body : await readRawBody(req);
      parsed = JSON.parse(raw || '{}');
    }

    const rawTarget = String(parsed.targetUrl || '').trim();
    const resolvedRaw =
      !rawTarget || rawTarget === 'server-proxy'
        ? String(process.env.APPS_SCRIPT_URL || '')
        : rawTarget;

    const targetUrl = resolvedRaw
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .trim()
      .replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');

    if (!APPS_SCRIPT_URL_RE.test(targetUrl)) {
      res.status(400).json({
        ok: false,
        error: 'URL Apps Script không hợp lệ hoặc chưa cấu hình biến môi trường APPS_SCRIPT_URL trên Vercel.',
      });
      return;
    }

    const { ip, geo } = extractClientMeta(req);
    const forwardedPayload = {
      ...(parsed.payload && typeof parsed.payload === 'object' ? parsed.payload : {}),
      _clientIp: ip,
      _clientGeo: geo,
    };

    const result = await forwardToAppsScript(targetUrl, forwardedPayload);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    try {
      JSON.parse(result.text);
      res.status(result.status).send(result.text);
    } catch {
      const summary = extractHtmlSummary(result.text);
      res.status(502).json({
        ok: false,
        error: `Apps Script trả về HTML thay vì JSON (HTTP ${result.status}): ${summary}`,
      });
    }
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err && err.message ? err.message : 'Lỗi kết nối proxy tới Apps Script.',
    });
  }
}
