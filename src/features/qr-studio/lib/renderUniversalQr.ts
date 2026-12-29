import QRCode from 'qrcode';

export type ErrorCorrection = 'L' | 'M' | 'Q' | 'H';
export type QrExportSize = 512 | 1024 | 2048;
export type QrCardMode = 'qr-only' | 'print-card';
export type PresetLogoId =
  | 'none'
  | 'wifi'
  | 'facebook'
  | 'tiktok'
  | 'zalo'
  | 'youtube'
  | 'instagram'
  | 'phone'
  | 'globe';

export interface PresetLogoMeta {
  id: Exclude<PresetLogoId, 'none'>;
  label: string;
  color: string;
  dataUrl: string;
}

const svgToDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export const PRESET_LOGOS: PresetLogoMeta[] = [
  {
    id: 'wifi',
    label: 'Wi-Fi',
    color: '#2563EB',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#2563EB"/><path d="M14 27a26 26 0 0 1 36 0M21 35a16 16 0 0 1 22 0M28 43a6 6 0 0 1 8 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="49" r="3.5" fill="#fff"/></svg>',
    ),
  },
  {
    id: 'facebook',
    label: 'Facebook',
    color: '#1877F2',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#1877F2"/><path d="M36 52V35h6l1-7h-7v-4c0-2 .8-3.5 3.6-3.5H43v-6.2C42.2 14.1 39.8 14 37.2 14c-5.7 0-9.2 3.4-9.2 9.5V28h-6v7h6v17h8z" fill="#fff"/></svg>',
    ),
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    color: '#0F172A',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0F172A"/><path d="M41 24c-3.5-1.1-6-4.2-6.4-8h-5.8v23.5a4.8 4.8 0 1 1-3.4-4.6v-6a10.6 10.6 0 1 0 9.2 10.5V27.6a14 14 0 0 0 8 2.5v-5.7c-.6 0-1.1-.2-1.6-.4z" fill="#fff"/></svg>',
    ),
  },
  {
    id: 'zalo',
    label: 'Zalo',
    color: '#0068FF',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0068FF"/><path fill="#fff" d="M32 9.98C47.28 9.98 57.99 18.87 57.99 30.5C57.99 42.13 47.28 51.02 32 51.02C28.58 51.02 25.27 50.56 22.31 49.77C18.09 52.39 13.53 54.33 10 54.9C8.63 55.12 7.72 53.87 8.63 52.73C10.68 50.22 12.16 47.71 12.73 45.21C8.4 41.33 6.01 36.31 6.01 30.5C6.01 18.87 16.72 9.98 32 9.98Z"/><path fill="#0068FF" d="M32.86 27.48v-0.79h2.36v11.06h-1.35a1.01 1.01 0 0 1-1.01-1a5.73 5.73 0 0 1-3.39 1.11c-3.17 0-5.75-2.57-5.75-5.74c0-3.17 2.57-5.74 5.75-5.74a5.73 5.73 0 0 1 3.39 1.11ZM23.11 23.13v0.36c0 0.67-0.09 1.22-0.52 1.86l-0.05 0.06c-0.09 0.11-0.32 0.36-0.42 0.5L14.54 35.4h8.57v1.34a1.01 1.01 0 0 1-1.01 1.01H11v-0.63c0-0.78 0.19-1.12 0.44-1.48L19.5 25.65H11.34V23.13h11.77Zm14.96 14.62a0.84 0.84 0 0 1-0.84-0.84v-13.78h2.52v14.62H38.07ZM47.21 26.3C50.41 26.3 53 28.89 53 32.08c0 3.19-2.59 5.79-5.79 5.79c-3.2 0-5.79-2.59-5.79-5.79c0-3.19 2.59-5.78 5.79-5.78Zm-17.75 9.19c1.87 0 3.38-1.51 3.38-3.38c0-1.86-1.51-3.38-3.38-3.38s-3.38 1.51-3.38 3.38c0 1.87 1.51 3.38 3.38 3.38Zm17.75-0.01c1.88 0 3.4-1.52 3.4-3.4c0-1.88-1.52-3.4-3.4-3.4c-1.88 0-3.4 1.52-3.4 3.4c0 1.88 1.52 3.4 3.4 3.4Z"/></svg>',
    ),
  },
  {
    id: 'youtube',
    label: 'YouTube',
    color: '#DC2626',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#DC2626"/><path d="M26 22l18 10-18 10V22z" fill="#fff"/></svg>',
    ),
  },
  {
    id: 'instagram',
    label: 'Instagram',
    color: '#E1306C',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="ig" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#F59E0B"/><stop offset="50%" stop-color="#E1306C"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#ig)"/><rect x="17" y="17" width="30" height="30" rx="8" fill="none" stroke="#fff" stroke-width="4"/><circle cx="32" cy="32" r="7" fill="none" stroke="#fff" stroke-width="4"/><circle cx="41.5" cy="22.5" r="2.5" fill="#fff"/></svg>',
    ),
  },
  {
    id: 'phone',
    label: 'Điện thoại',
    color: '#059669',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#059669"/><path d="M23 18h6l3 8-4 3a18 18 0 0 0 7 7l3-4 8 3v6a4 4 0 0 1-4 4C27 45 19 37 19 22a4 4 0 0 1 4-4z" fill="#fff"/></svg>',
    ),
  },
  {
    id: 'globe',
    label: 'Website',
    color: '#4F46E5',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#4F46E5"/><circle cx="32" cy="32" r="16" fill="none" stroke="#fff" stroke-width="3.5"/><ellipse cx="32" cy="32" rx="7.5" ry="16" fill="none" stroke="#fff" stroke-width="3.5"/><path d="M16 32h32M19 23h26M19 41h26" stroke="#fff" stroke-width="3"/></svg>',
    ),
  },
];

export const PRESET_LOGO_MAP = new Map(PRESET_LOGOS.map((l) => [l.id, l]));

export interface UniversalQrRenderOptions {
  payload: string;
  size: QrExportSize;
  fgColor: string;
  bgColor: string;
  bgTransparent: boolean;
  errorCorrection: ErrorCorrection;
  logoDataUrl: string | null;
  /** 15 – 25 (% chiều rộng mã QR) */
  logoScalePercent: number;
  cardMode: QrCardMode;
  caption: string;
  wifiInfoLines?: string[];
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderUniversalQrCanvas(opts: UniversalQrRenderOptions): Promise<HTMLCanvasElement> {
  const {
    payload,
    size,
    fgColor,
    bgColor,
    bgTransparent,
    errorCorrection,
    logoDataUrl,
    logoScalePercent,
    cardMode,
    caption,
    wifiInfoLines = [],
  } = opts;

  const hasLogo = Boolean(logoDataUrl);
  const ecl: ErrorCorrection = hasLogo ? 'H' : errorCorrection;
  const lightHex = bgTransparent && cardMode === 'qr-only' ? '#00000000' : bgColor;

  if (cardMode === 'qr-only') {
    const canvas = document.createElement('canvas');
    await QRCode.toCanvas(canvas, payload, {
      width: size,
      margin: 2,
      errorCorrectionLevel: ecl,
      color: { dark: fgColor, light: lightHex },
    });

    if (logoDataUrl) {
      const img = await loadImage(logoDataUrl);
      if (img) {
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const pct = Math.min(25, Math.max(15, logoScalePercent)) / 100;
        const badgeSize = Math.round(size * pct);
        const pad = Math.round(badgeSize * 0.14);
        const cx = size / 2;
        const cy = size / 2;

        roundRect(ctx, cx - badgeSize / 2, cy - badgeSize / 2, badgeSize, badgeSize, Math.round(badgeSize * 0.2));
        ctx.fillStyle = bgTransparent ? '#FFFFFF' : bgColor;
        ctx.fill();

        const inner = badgeSize - pad * 2;
        const ratio = Math.min(inner / img.naturalWidth, inner / img.naturalHeight);
        const dw = img.naturalWidth * ratio;
        const dh = img.naturalHeight * ratio;
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      }
    }
    return canvas;
  }

  // Chế độ Thẻ in có khung & tiêu đề
  const cardW = size;
  const qrSize = Math.round(cardW * 0.78);
  const padTop = Math.round(cardW * 0.08);
  const framePad = Math.round(cardW * 0.03);
  const captionText = caption.trim();
  const extraLines = wifiInfoLines.filter(Boolean);

  const captionH = captionText ? Math.round(cardW * 0.1) : 0;
  const wifiBlockH = extraLines.length > 0 ? Math.round(cardW * (0.065 * extraLines.length + 0.04)) : 0;
  const padBottom = Math.round(cardW * 0.07);
  const cardH = padTop + qrSize + framePad * 2 + captionH + wifiBlockH + padBottom;

  const canvas = document.createElement('canvas');
  canvas.width = cardW;
  canvas.height = cardH;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, cardW, cardH);

  // Vẽ mã QR vào giữa khung
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, payload, {
    width: qrSize,
    margin: 2,
    errorCorrectionLevel: ecl,
    color: { dark: fgColor, light: bgColor },
  });

  const qrBoxX = (cardW - (qrSize + framePad * 2)) / 2;
  const qrBoxY = padTop;
  roundRect(ctx, qrBoxX, qrBoxY, qrSize + framePad * 2, qrSize + framePad * 2, Math.round(cardW * 0.04));
  ctx.strokeStyle = fgColor;
  ctx.lineWidth = Math.max(2, Math.round(cardW * 0.005));
  ctx.stroke();

  const qrX = qrBoxX + framePad;
  const qrY = qrBoxY + framePad;
  ctx.drawImage(qrCanvas, qrX, qrY);

  if (logoDataUrl) {
    const img = await loadImage(logoDataUrl);
    if (img) {
      const pct = Math.min(25, Math.max(15, logoScalePercent)) / 100;
      const badgeSize = Math.round(qrSize * pct);
      const pad = Math.round(badgeSize * 0.14);
      const cx = qrX + qrSize / 2;
      const cy = qrY + qrSize / 2;
      roundRect(ctx, cx - badgeSize / 2, cy - badgeSize / 2, badgeSize, badgeSize, Math.round(badgeSize * 0.2));
      ctx.fillStyle = bgColor;
      ctx.fill();
      const inner = badgeSize - pad * 2;
      const ratio = Math.min(inner / img.naturalWidth, inner / img.naturalHeight);
      const dw = img.naturalWidth * ratio;
      const dh = img.naturalHeight * ratio;
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    }
  }

  let curY = qrBoxY + qrSize + framePad * 2 + Math.round(cardW * 0.06);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (captionText) {
    ctx.font = `800 ${Math.round(cardW * 0.052)}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = fgColor;
    ctx.fillText(captionText, cardW / 2, curY, cardW * 0.86);
    curY += Math.round(cardW * 0.07);
  }

  if (extraLines.length > 0) {
    ctx.font = `600 ${Math.round(cardW * 0.036)}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#475569';
    for (const line of extraLines) {
      ctx.fillText(line, cardW / 2, curY, cardW * 0.86);
      curY += Math.round(cardW * 0.055);
    }
  }

  return canvas;
}

/**
 * Xuất chuỗi SVG Vector thuần (sắc nét tuyệt đối cho in ấn, kèm nhúng logo nếu bật).
 */
export async function renderUniversalQrSvg(opts: UniversalQrRenderOptions): Promise<string> {
  const { payload, fgColor, bgColor, bgTransparent, errorCorrection, logoDataUrl, logoScalePercent } = opts;
  const hasLogo = Boolean(logoDataUrl);
  const ecl: ErrorCorrection = hasLogo ? 'H' : errorCorrection;
  const lightHex = bgTransparent ? '#00000000' : bgColor;

  const rawSvg = await QRCode.toString(payload, {
    type: 'svg',
    margin: 2,
    errorCorrectionLevel: ecl,
    color: { dark: fgColor, light: lightHex },
  });

  if (!logoDataUrl) return rawSvg;

  const vbMatch = rawSvg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
  const dim = vbMatch ? Number(vbMatch[1]) : 100;
  const pct = Math.min(25, Math.max(15, logoScalePercent)) / 100;
  const badge = dim * pct;
  const pad = badge * 0.14;
  const x = (dim - badge) / 2;
  const rx = badge * 0.2;
  const bgFill = bgTransparent ? '#FFFFFF' : bgColor;
  const safeHref = logoDataUrl.replace(/"/g, '&quot;');

  const overlay = `<rect x="${x}" y="${x}" width="${badge}" height="${badge}" rx="${rx}" fill="${bgFill}"/><image x="${x + pad}" y="${x + pad}" width="${badge - pad * 2}" height="${badge - pad * 2}" href="${safeHref}" preserveAspectRatio="xMidYMid meet"/>`;
  return rawSvg.replace('</svg>', `${overlay}</svg>`);
}
