const APPS_SCRIPT_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
const ALLOWED_REDIRECT_HOST = 'script.googleusercontent.com';
const MAX_BODY_BYTES = 256 * 1024; // 256 KB
const UPSTREAM_TIMEOUT_MS = 20_000; // 20s

function cleanAppsScriptUrl(raw) {
  return String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');
}

function createHttpError(message, statusCode, code) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        reject(
          createHttpError(
            'Dung lượng dữ liệu gửi lên vượt quá giới hạn 256 KB.',
            413,
            'PAYLOAD_TOO_LARGE',
          ),
        );
        req.resume();
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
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

async function fetchWithTimeout(url, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function forwardToAppsScript(targetUrl, payload) {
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
        throw createHttpError(
          'Redirect từ Apps Script trỏ sang host không được phép.',
          502,
          'INVALID_REDIRECT',
        );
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

function extractClientMeta(req) {
  const vercelXff = String(req.headers['x-vercel-forwarded-for'] || '').trim();
  const realIp = String(req.headers['x-real-ip'] || '').trim();
  const xff = String(req.headers['x-forwarded-for'] || '').trim();
  const rawIp =
    (vercelXff ? vercelXff.split(',')[0].trim() : '') ||
    realIp ||
    (xff ? xff.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    '';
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

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  try {
    const contentLength = Number(req.headers['content-length'] || 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      res.status(413).json({
        ok: false,
        code: 'PAYLOAD_TOO_LARGE',
        error: 'Dung lượng dữ liệu gửi lên vượt quá giới hạn 256 KB.',
      });
      return;
    }

    let parsed = req.body;
    if (!parsed || typeof parsed !== 'object') {
      const raw = typeof req.body === 'string' ? req.body : await readRawBody(req);
      if (Buffer.byteLength(raw || '', 'utf8') > MAX_BODY_BYTES) {
        res.status(413).json({
          ok: false,
          code: 'PAYLOAD_TOO_LARGE',
          error: 'Dung lượng dữ liệu gửi lên vượt quá giới hạn 256 KB.',
        });
        return;
      }
      parsed = JSON.parse(raw || '{}');
    } else if (Buffer.byteLength(JSON.stringify(parsed), 'utf8') > MAX_BODY_BYTES) {
      res.status(413).json({
        ok: false,
        code: 'PAYLOAD_TOO_LARGE',
        error: 'Dung lượng dữ liệu gửi lên vượt quá giới hạn 256 KB.',
      });
      return;
    }

    // Khi APPS_SCRIPT_URL đã cài trên Vercel, ép dùng 100% biến môi trường (bỏ qua targetUrl từ client)
    const envTargetUrl = cleanAppsScriptUrl(process.env.APPS_SCRIPT_URL);
    const hasServerTarget = APPS_SCRIPT_URL_RE.test(envTargetUrl);
    let targetUrl = '';
    if (hasServerTarget) {
      targetUrl = envTargetUrl;
    } else {
      const rawTarget = String(parsed.targetUrl || '').trim();
      targetUrl = rawTarget && rawTarget !== 'server-proxy' ? cleanAppsScriptUrl(rawTarget) : '';
    }

    if (!APPS_SCRIPT_URL_RE.test(targetUrl)) {
      res.status(400).json({
        ok: false,
        error: 'URL Apps Script không hợp lệ hoặc chưa cấu hình biến môi trường APPS_SCRIPT_URL trên Vercel.',
      });
      return;
    }

    const { ip, geo } = extractClientMeta(req);
    const clientPayload =
      parsed.payload && typeof parsed.payload === 'object' ? { ...parsed.payload } : {};
    delete clientPayload._proxySecret;
    delete clientPayload._clientIp;
    delete clientPayload._clientGeo;

    const proxySecret = String(process.env.ADMIN_PROXY_SECRET || '').trim();
    const forwardedPayload = {
      ...clientPayload,
      _clientIp: ip,
      _clientGeo: geo,
      ...(proxySecret ? { _proxySecret: proxySecret } : {}),
    };

    const result = await forwardToAppsScript(targetUrl, forwardedPayload);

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
    if (err && err.name === 'AbortError') {
      res.status(504).json({
        ok: false,
        code: 'TIMEOUT',
        error: 'Kết nối tới Apps Script quá thời gian chờ (20 giây).',
      });
      return;
    }
    const status = err && typeof err.statusCode === 'number' ? err.statusCode : 502;
    res.status(status).json({
      ok: false,
      ...(err && err.code ? { code: err.code } : {}),
      error: err && err.message ? err.message : 'Lỗi kết nối proxy tới Apps Script.',
    });
  }
}
