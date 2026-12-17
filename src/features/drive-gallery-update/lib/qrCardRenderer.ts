import QRCode from 'qrcode';
import { removeVietnameseTones } from '../../vietqr/lib/vietqrPayload';

export type QrTemplateId = 'polaroid' | 'luxury' | 'ticket' | 'story' | 'cyber';

export type QrTitleFontId =
  | 'dancing-script'
  | 'playfair-display'
  | 'cormorant-garamond'
  | 'oswald'
  | 'be-vietnam-pro'
  | 'chakra-petch';

export interface QrTitleFontMeta {
  id: QrTitleFontId;
  label: string;
  cssFamily: string;
  loadFamily: string;
  weight: 600 | 700;
  sizeScale: number;
  isScript?: boolean;
}

export const QR_TITLE_FONTS: QrTitleFontMeta[] = [
  {
    id: 'dancing-script',
    label: 'Dancing Script',
    cssFamily: '"Dancing Script", cursive',
    loadFamily: '"Dancing Script"',
    weight: 700,
    sizeScale: 1.14,
    isScript: true,
  },
  {
    id: 'playfair-display',
    label: 'Playfair Display',
    cssFamily: '"Playfair Display", Georgia, serif',
    loadFamily: '"Playfair Display"',
    weight: 700,
    sizeScale: 1.0,
  },
  {
    id: 'cormorant-garamond',
    label: 'Cormorant Garamond',
    cssFamily: '"Cormorant Garamond", Georgia, serif',
    loadFamily: '"Cormorant Garamond"',
    weight: 700,
    sizeScale: 1.12,
  },
  {
    id: 'oswald',
    label: 'Oswald',
    cssFamily: '"Oswald", sans-serif',
    loadFamily: '"Oswald"',
    weight: 700,
    sizeScale: 1.04,
  },
  {
    id: 'be-vietnam-pro',
    label: 'Be Vietnam Pro',
    cssFamily: '"Be Vietnam Pro", system-ui, sans-serif',
    loadFamily: '"Be Vietnam Pro"',
    weight: 700,
    sizeScale: 0.96,
  },
  {
    id: 'chakra-petch',
    label: 'Chakra Petch',
    cssFamily: '"Chakra Petch", sans-serif',
    loadFamily: '"Chakra Petch"',
    weight: 700,
    sizeScale: 1.0,
  },
];

export function getTitleFontMeta(id?: QrTitleFontId): QrTitleFontMeta {
  return QR_TITLE_FONTS.find((f) => f.id === id) ?? QR_TITLE_FONTS[4];
}

export interface QrTemplateMeta {
  id: QrTemplateId;
  label: string;
  shortLabel: string;
  ratio: '3:4' | '9:16';
  width: number;
  height: number;
  defaultSubtitle: string;
  defaultFontId: QrTitleFontId;
  usesCover: boolean;
}

export const QR_TEMPLATES: QrTemplateMeta[] = [
  {
    id: 'polaroid',
    label: 'Polaroid / Cuộn phim',
    shortLabel: 'Polaroid',
    ratio: '3:4',
    width: 1200,
    height: 1600,
    defaultSubtitle: 'Quét để xem trọn bộ ảnh',
    defaultFontId: 'dancing-script',
    usesCover: true,
  },
  {
    id: 'luxury',
    label: 'Thiệp tiệc Luxury',
    shortLabel: 'Luxury',
    ratio: '3:4',
    width: 1200,
    height: 1600,
    defaultSubtitle: 'Quét mã để xem & tải ảnh',
    defaultFontId: 'playfair-display',
    usesCover: false,
  },
  {
    id: 'ticket',
    label: 'Cuống vé Triển lãm',
    shortLabel: 'Cuống vé',
    ratio: '3:4',
    width: 1200,
    height: 1600,
    defaultSubtitle: 'Quét mã để xem & tải ảnh',
    defaultFontId: 'oswald',
    usesCover: false,
  },
  {
    id: 'story',
    label: 'Story Kính mờ',
    shortLabel: 'Story 9:16',
    ratio: '9:16',
    width: 1080,
    height: 1920,
    defaultSubtitle: 'Quét mã để xem & tải ảnh',
    defaultFontId: 'playfair-display',
    usesCover: true,
  },
  {
    id: 'cyber',
    label: 'Cyber Viewfinder',
    shortLabel: 'Cyber',
    ratio: '3:4',
    width: 1200,
    height: 1600,
    defaultSubtitle: 'Quét mã để xem & tải ảnh',
    defaultFontId: 'chakra-petch',
    usesCover: false,
  },
];

export interface QrCardRenderOptions {
  templateId: QrTemplateId;
  url: string;
  albumTitle: string;
  subtitle: string;
  totalPhotos: number;
  titleFontId?: QrTitleFontId;
  coverImage?: HTMLImageElement | null;
  coverPosition?: number;
}

export function getTemplateMeta(id: QrTemplateId): QrTemplateMeta {
  return QR_TEMPLATES.find((t) => t.id === id) ?? QR_TEMPLATES[0];
}

/**
 * Mức căn khung mặc định (%) cho ảnh bìa:
 * - Ảnh dọc đặt trong khung ngang Polaroid mặc định dịch lên 20% từ mép trên để không cắt mất đầu.
 * - Các trường hợp còn lại căn giữa (50%).
 */
export function getDefaultCoverPosition(
  templateId: QrTemplateId,
  imgWidth?: number,
  imgHeight?: number,
): number {
  if (
    templateId === 'polaroid' &&
    imgWidth &&
    imgHeight &&
    imgHeight > imgWidth
  ) {
    return 20;
  }
  return 50;
}

/**
 * Chủ động nạp Google Font đúng weight + ký tự tiếng Việt trước khi vẽ Canvas,
 * tránh hiện tượng lần mở đầu bị vẽ bằng font hệ thống mặc định.
 */
export async function ensureTitleFontLoaded(
  fontId: QrTitleFontId,
  sampleText?: string,
): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  const meta = getTitleFontMeta(fontId);
  const sample = `${(sampleText || 'KỶ YẾU ẢNH CƯỚI').trim()} ĂÂĐÊÔƠƯăâđêôơư`;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`700 64px ${meta.loadFamily}`, sample),
        document.fonts.load(`600 48px ${meta.loadFamily}`, sample),
        document.fonts.ready,
      ]),
      new Promise<void>((resolve) => window.setTimeout(resolve, 3000)),
    ]);
  } catch {
    // Fallback sang font dự phòng nếu mạng offline hoặc font bị chặn
  }
}

/**
 * Tải ảnh bìa có crossOrigin='anonymous' để vẽ lên Canvas không bị tainted khi xuất PNG.
 * Nếu bị chặn CORS hoặc lỗi tải, trả về null (tự fallback sang nền gradient).
 */
export function loadCorsImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    let settled = false;
    const finish = (val: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(val);
    };

    const timer = window.setTimeout(() => finish(null), 8000);
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
    }
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  blurPx = 0,
  positionPct = 50,
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  const t = Math.min(1, Math.max(0, positionPct / 100));

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) * t;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * t;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (blurPx > 0) {
    ctx.filter = `blur(${blurPx}px)`;
    // Vẽ dư nhẹ ra ngoài để viền blur không bị tối
    ctx.drawImage(img, sx, sy, sw, sh, x - blurPx, y - blurPx, w + blurPx * 2, h + blurPx * 2);
  } else {
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  ctx.restore();
}

function drawFittedTitle(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  opts: {
    cx: number;
    centerY: number;
    maxWidth: number;
    baseFontSize: number;
    minFontSize: number;
    fontMeta: QrTitleFontMeta;
    letterSpacingPx?: number;
    maxLines?: number;
    lineHeightRatio?: number;
  },
): number {
  const text = (rawText.trim() || 'Album Ảnh Google Drive').normalize('NFC');
  const maxLines = opts.maxLines ?? 2;
  const lineHeightRatio = opts.lineHeightRatio ?? 1.18;
  const spacing = opts.fontMeta.isScript ? 0 : (opts.letterSpacingPx ?? 0);
  const startSize = Math.round(opts.baseFontSize * opts.fontMeta.sizeScale);
  const singleLineFloor = Math.max(opts.minFontSize, Math.round(startSize * 0.72));

  const ctxWithSpacing = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  const hasLetterSpacing = typeof ctxWithSpacing.letterSpacing === 'string';
  const prevSpacing = hasLetterSpacing ? ctxWithSpacing.letterSpacing : undefined;

  const setFont = (size: number) => {
    ctx.font = `${opts.fontMeta.weight} ${size}px ${opts.fontMeta.cssFamily}`;
  };

  const wrapWords = (words: string[], maxW: number): { lines: string[]; overflowed: boolean } => {
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxW) {
        current = test;
      } else {
        if (current) {
          lines.push(current);
          current = word;
        } else {
          lines.push(word);
          current = '';
        }
      }
    }
    if (current) lines.push(current);
    const overflowed =
      lines.length > maxLines || lines.some((line) => ctx.measureText(line).width > maxW);
    return { lines, overflowed };
  };

  try {
    if (hasLetterSpacing) {
      ctxWithSpacing.letterSpacing = `${spacing}px`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 1. Ưu tiên vừa khít 1 dòng bằng cách co nhẹ cỡ chữ nếu hơi dài
    for (let size = startSize; size >= singleLineFloor; size -= 2) {
      setFont(size);
      if (ctx.measureText(text).width <= opts.maxWidth) {
        ctx.fillText(text, opts.cx, opts.centerY);
        return opts.centerY + size * 0.5;
      }
    }

    // 2. Nếu quá dài cho 1 dòng, ngắt tối đa maxLines dòng và tự co cỡ chữ cho vừa khung
    const words = text.split(/\s+/);
    let chosenSize = opts.minFontSize;
    let chosenLines: string[] = [];

    if (maxLines >= 2) {
      const multiStart = Math.max(opts.minFontSize, Math.round(startSize * 0.92));
      for (let size = multiStart; size >= opts.minFontSize; size -= 2) {
        setFont(size);
        const { lines, overflowed } = wrapWords(words, opts.maxWidth);
        if (!overflowed) {
          chosenSize = size;
          chosenLines = lines;
          break;
        }
      }
    }

    // 3. Fallback ở minFontSize nếu chuỗi vẫn vượt quá maxLines / không có khoảng trắng
    if (chosenLines.length === 0) {
      chosenSize = opts.minFontSize;
      setFont(chosenSize);
      const { lines } = wrapWords(words, opts.maxWidth);
      if (lines.length > maxLines) {
        chosenLines = [
          ...lines.slice(0, maxLines - 1),
          lines.slice(maxLines - 1).join(' '),
        ];
      } else {
        chosenLines = lines;
      }
      if (chosenLines.length > 0) {
        const lastIdx = chosenLines.length - 1;
        let last = chosenLines[lastIdx];
        while (ctx.measureText(last).width > opts.maxWidth && last.length > 3) {
          last = `${last.slice(0, -2)}…`;
        }
        chosenLines[lastIdx] = last;
      }
    }

    const lineHeight = Math.round(chosenSize * lineHeightRatio);
    const totalH = (chosenLines.length - 1) * lineHeight;
    const firstY = opts.centerY - totalH / 2;

    chosenLines.forEach((line, i) => {
      ctx.fillText(line, opts.cx, firstY + i * lineHeight, opts.maxWidth);
    });

    return firstY + totalH + chosenSize * 0.5;
  } finally {
    if (hasLetterSpacing && prevSpacing !== undefined) {
      ctxWithSpacing.letterSpacing = prevSpacing;
    }
  }
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  spacing: number,
  maxWidth: number,
) {
  const normalized = text.normalize('NFC');
  const ctxWithSpacing = ctx as CanvasRenderingContext2D & { letterSpacing?: string };

  if (typeof ctxWithSpacing.letterSpacing === 'string') {
    const prevSpacing = ctxWithSpacing.letterSpacing;
    ctxWithSpacing.letterSpacing = `${spacing}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(normalized, cx, y, maxWidth);
    ctxWithSpacing.letterSpacing = prevSpacing;
    return;
  }

  const SegmenterCtor = (
    Intl as typeof Intl & {
      Segmenter?: new (
        locales?: string,
        options?: { granularity: 'grapheme' },
      ) => { segment: (input: string) => Iterable<{ segment: string }> };
    }
  ).Segmenter;

  const chars = SegmenterCtor
    ? Array.from(new SegmenterCtor('vi', { granularity: 'grapheme' }).segment(normalized), (s) => s.segment)
    : Array.from(normalized);

  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((sum, w) => sum + w, 0) + spacing * Math.max(0, chars.length - 1);

  if (totalW > maxWidth) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(normalized, cx, y, maxWidth);
    return;
  }

  let cursor = cx - totalW / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + spacing;
  }
}

function isFinderModule(r: number, c: number, size: number): boolean {
  if (r < 7 && c < 7) return true;
  if (r < 7 && c >= size - 7) return true;
  if (r >= size - 7 && c < 7) return true;
  return false;
}

function drawRoundedFinder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  fgColor: string,
  bgColor: string,
) {
  const outer = cell * 7;
  const innerHole = cell * 5;
  const centerDot = cell * 3;

  ctx.fillStyle = fgColor;
  roundRectPath(ctx, x, y, outer, outer, cell * 1.8);
  ctx.fill();

  ctx.fillStyle = bgColor;
  roundRectPath(ctx, x + cell, y + cell, innerHole, innerHole, cell * 1.2);
  ctx.fill();

  ctx.fillStyle = fgColor;
  roundRectPath(ctx, x + cell * 2, y + cell * 2, centerDot, centerDot, cell * 0.85);
  ctx.fill();
}

function drawMinimalCameraIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  badgeSize: number,
  fgColor: string,
  bgColor: string,
) {
  ctx.save();
  ctx.fillStyle = bgColor;
  roundRectPath(ctx, cx - badgeSize / 2, cy - badgeSize / 2, badgeSize, badgeSize, badgeSize * 0.24);
  ctx.fill();

  ctx.strokeStyle = fgColor;
  ctx.lineWidth = Math.max(2.5, badgeSize * 0.055);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const bw = badgeSize * 0.62;
  const bh = badgeSize * 0.44;
  const bx = cx - bw / 2;
  const by = cy - bh / 2 + badgeSize * 0.04;

  // Thân máy ảnh
  roundRectPath(ctx, bx, by, bw, bh, badgeSize * 0.08);
  ctx.stroke();

  // Gù ống ngắm phía trên
  const bumpW = bw * 0.36;
  const bumpH = bh * 0.22;
  ctx.beginPath();
  ctx.moveTo(cx - bumpW / 2 - bw * 0.08, by);
  ctx.lineTo(cx - bumpW / 2, by - bumpH);
  ctx.lineTo(cx + bumpW / 2, by - bumpH);
  ctx.lineTo(cx + bumpW / 2 + bw * 0.08, by);
  ctx.stroke();

  // Ống kính giữa
  ctx.beginPath();
  ctx.arc(cx, by + bh / 2, bh * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  // Điểm lấy nét nhỏ
  ctx.fillStyle = fgColor;
  ctx.beginPath();
  ctx.arc(bx + bw * 0.82, by + bh * 0.26, Math.max(2, badgeSize * 0.03), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawQrMatrix(
  ctx: CanvasRenderingContext2D,
  url: string,
  boxX: number,
  boxY: number,
  boxSize: number,
  opts: {
    style: 'rounded' | 'square';
    fgColor: string;
    bgColor: string;
    quietZoneModules?: number;
    centerCameraIcon?: boolean;
  },
) {
  const qr = QRCode.create(url || 'https://ktitstorevn.vercel.app/drive-gallery', {
    errorCorrectionLevel: opts.centerCameraIcon ? 'H' : 'M',
  });
  const size = qr.modules.size;
  const quiet = opts.quietZoneModules ?? 3;
  const totalModules = size + quiet * 2;
  const cell = boxSize / totalModules;
  const offsetX = boxX + quiet * cell;
  const offsetY = boxY + quiet * cell;

  // Vùng nền an toàn
  ctx.fillStyle = opts.bgColor;
  ctx.fillRect(boxX, boxY, boxSize, boxSize);

  // Vùng khoét ở tâm cho icon máy ảnh (<= 19% bề rộng ma trận để EC High đọc chuẩn 100%)
  const centerCutRadiusModules = opts.centerCameraIcon ? Math.ceil(size * 0.115) : -1;
  const mid = (size - 1) / 2;

  if (opts.style === 'rounded') {
    drawRoundedFinder(ctx, offsetX, offsetY, cell, opts.fgColor, opts.bgColor);
    drawRoundedFinder(
      ctx,
      offsetX + (size - 7) * cell,
      offsetY,
      cell,
      opts.fgColor,
      opts.bgColor,
    );
    drawRoundedFinder(
      ctx,
      offsetX,
      offsetY + (size - 7) * cell,
      cell,
      opts.fgColor,
      opts.bgColor,
    );

    ctx.fillStyle = opts.fgColor;
    const dotRadius = cell * 0.43;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!qr.modules.get(r, c) || isFinderModule(r, c, size)) continue;
        if (
          opts.centerCameraIcon &&
          Math.abs(r - mid) <= centerCutRadiusModules &&
          Math.abs(c - mid) <= centerCutRadiusModules
        ) {
          continue;
        }
        const cx = offsetX + (c + 0.5) * cell;
        const cy = offsetY + (r + 0.5) * cell;
        ctx.beginPath();
        ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (opts.centerCameraIcon) {
      const badgeSize = (centerCutRadiusModules * 2 + 1) * cell;
      drawMinimalCameraIcon(
        ctx,
        offsetX + (size * cell) / 2,
        offsetY + (size * cell) / 2,
        badgeSize,
        opts.fgColor,
        opts.bgColor,
      );
    }
  } else {
    ctx.fillStyle = opts.fgColor;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!qr.modules.get(r, c)) continue;
        const px = offsetX + c * cell;
        const py = offsetY + r * cell;
        ctx.fillRect(px, py, cell + 0.45, cell + 0.45);
      }
    }
  }
}

function renderPolaroidCard(ctx: CanvasRenderingContext2D, opts: QrCardRenderOptions) {
  const W = 1200;
  const H = 1600;

  // Nền giấy trắng ngà ấm
  ctx.fillStyle = '#F7F4EE';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#E5DEC9';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  // Dải lỗ cuộn phim nhẹ phía mép trên
  ctx.fillStyle = '#262320';
  roundRectPath(ctx, 76, 56, W - 152, 68, 12);
  ctx.fill();

  ctx.fillStyle = '#F7F4EE';
  for (let x = 104; x <= W - 144; x += 64) {
    roundRectPath(ctx, x, 74, 34, 32, 6);
    ctx.fill();
  }

  // Khung ảnh bìa Polaroid (nửa trên)
  const photoX = 76;
  const photoY = 140;
  const photoW = W - 152;
  const photoH = 650;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(24, 24, 27, 0.08)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRectPath(ctx, photoX - 14, photoY - 14, photoW + 28, photoH + 28, 14);
  ctx.fill();
  ctx.restore();

  if (opts.coverImage && opts.coverImage.naturalWidth > 0) {
    const pos =
      opts.coverPosition ??
      getDefaultCoverPosition(
        'polaroid',
        opts.coverImage.naturalWidth,
        opts.coverImage.naturalHeight,
      );
    drawCoverImage(ctx, opts.coverImage, photoX, photoY, photoW, photoH, 0, pos);
  } else {
    const grad = ctx.createLinearGradient(photoX, photoY, photoX + photoW, photoY + photoH);
    grad.addColorStop(0, '#D6C7B2');
    grad.addColorStop(0.5, '#C4B199');
    grad.addColorStop(1, '#9E8970');
    ctx.fillStyle = grad;
    ctx.fillRect(photoX, photoY, photoW, photoH);

    drawMinimalCameraIcon(ctx, W / 2, photoY + photoH / 2 - 20, 140, '#FFFFFF', 'rgba(255,255,255,0.2)');
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '600 26px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MEMORIES · 35MM FILM', W / 2, photoY + photoH / 2 + 86);
  }

  // Nửa dưới: Khung trắng đựng mã QR chấm tròn + tên album + chú thích
  const qrBoxSize = 400;
  const qrX = (W - qrBoxSize) / 2;
  const qrY = 842;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(24, 24, 27, 0.07)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, qrX - 24, qrY - 24, qrBoxSize + 48, qrBoxSize + 48, 28);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#E7E0D3';
  ctx.lineWidth = 2;
  roundRectPath(ctx, qrX - 24, qrY - 24, qrBoxSize + 48, qrBoxSize + 48, 28);
  ctx.stroke();

  drawQrMatrix(ctx, opts.url, qrX, qrY, qrBoxSize, {
    style: 'rounded',
    fgColor: '#18181B',
    bgColor: '#FFFFFF',
    quietZoneModules: 2.5,
  });

  // Tên album dùng font người dùng chọn (tăng cỡ nổi bật + tự co giãn chống tràn viền)
  const fontMeta = getTitleFontMeta(
    opts.titleFontId ?? getTemplateMeta(opts.templateId).defaultFontId,
  );
  ctx.fillStyle = '#1C1917';
  const bottomY = drawFittedTitle(ctx, opts.albumTitle, {
    cx: W / 2,
    centerY: 1368,
    maxWidth: W - 140,
    baseFontSize: 72,
    minFontSize: 38,
    fontMeta,
    letterSpacingPx: 0,
    maxLines: 2,
  });

  // Dòng chú thích dưới (tăng cỡ rõ nét để dễ đọc trên điện thoại / bản in)
  ctx.fillStyle = '#57534E';
  ctx.font = '600 37px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    opts.subtitle || 'Quét để xem trọn bộ ảnh',
    W / 2,
    Math.min(1532, Math.max(1494, bottomY + 52)),
    W - 140,
  );
}

function renderLuxuryCard(ctx: CanvasRenderingContext2D, opts: QrCardRenderOptions) {
  const W = 1200;
  const H = 1600;
  const gold = '#C5A46D';
  const espresso = '#2D1F14';

  // Nền kem ấm
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, W, H);

  // 2 đường viền đôi mảnh vàng đồng champagne bo góc nhẹ
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  roundRectPath(ctx, 44, 44, W - 88, H - 88, 22);
  ctx.stroke();

  ctx.lineWidth = 1.5;
  roundRectPath(ctx, 64, 64, W - 128, H - 128, 16);
  ctx.stroke();

  // Điểm nhấn góc tinh tế
  const corners = [
    [64, 64],
    [W - 64, 64],
    [64, H - 64],
    [W - 64, H - 64],
  ];
  ctx.fillStyle = gold;
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nhãn nhỏ trên cùng
  ctx.fillStyle = gold;
  ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif';
  drawTrackedText(ctx, 'PHOTO ALBUM INVITATION', W / 2, 148, 6, W - 240);

  // Tên album kiểu thiệp mời (nếu font viết tay giữ nguyên hoa thường, còn lại IN HOA)
  const fontMeta = getTitleFontMeta(
    opts.titleFontId ?? getTemplateMeta(opts.templateId).defaultFontId,
  );
  const luxuryTitle = fontMeta.isScript
    ? opts.albumTitle || 'Album Ảnh'
    : (opts.albumTitle || 'ALBUM ẢNH').toUpperCase();
  ctx.fillStyle = espresso;
  drawFittedTitle(ctx, luxuryTitle, {
    cx: W / 2,
    centerY: 256,
    maxWidth: W - 180,
    baseFontSize: 72,
    minFontSize: 38,
    fontMeta,
    letterSpacingPx: 4,
    maxLines: 2,
  });

  // Đường kẻ hoa văn mảnh ở giữa
  const divY = 364;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, divY);
  ctx.lineTo(W / 2 - 26, divY);
  ctx.moveTo(W / 2 + 26, divY);
  ctx.lineTo(W - 220, divY);
  ctx.stroke();

  ctx.save();
  ctx.translate(W / 2, divY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = gold;
  ctx.fillRect(-8, -8, 16, 16);
  ctx.restore();

  // Mã QR chấm tròn nâu sẫm ở chính giữa + icon máy ảnh ở tâm
  const qrSize = 660;
  const qrX = (W - qrSize) / 2;
  const qrY = 468;

  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, qrX - 32, qrY - 32, qrSize + 64, qrSize + 64, 32);
  ctx.fill();
  ctx.strokeStyle = 'rgba(197, 164, 109, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawQrMatrix(ctx, opts.url, qrX, qrY, qrSize, {
    style: 'rounded',
    fgColor: espresso,
    bgColor: '#FFFFFF',
    quietZoneModules: 3,
    centerCameraIcon: true,
  });

  // Dòng kẻ mảnh phía dưới
  ctx.strokeStyle = 'rgba(197, 164, 109, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(360, 1270);
  ctx.lineTo(W - 360, 1270);
  ctx.stroke();

  // Chú thích phía dưới
  ctx.fillStyle = '#5C4532';
  ctx.font = '600 38px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.subtitle || 'Quét mã để xem & tải ảnh', W / 2, 1362, W - 180);
}

function renderTicketCard(ctx: CanvasRenderingContext2D, opts: QrCardRenderOptions) {
  const W = 1200;
  const H = 1600;
  const splitY = 550;
  const notchR = 44;

  // Vẽ nửa trên than đậm + nửa dưới trắng ngà
  ctx.save();
  ctx.fillStyle = '#181A1E';
  ctx.fillRect(0, 0, W, splitY);

  ctx.fillStyle = '#F8F7F4';
  ctx.fillRect(0, splitY, W, H - splitY);

  // Khoét 2 vết bán nguyệt hai bên hông ngay ranh giới 2 nửa
  ctx.fillStyle = '#090B0E';
  ctx.beginPath();
  ctx.arc(0, splitY, notchR, -Math.PI / 2, Math.PI / 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(W, splitY, notchR, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.fill();
  ctx.restore();

  // Đường nét đứt xé vé nối giữa 2 khuyết
  ctx.save();
  ctx.strokeStyle = '#9CA3AF';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 14]);
  ctx.beginPath();
  ctx.moveTo(notchR + 18, splitY);
  ctx.lineTo(W - notchR - 18, splitY);
  ctx.stroke();
  ctx.restore();

  // Viền khung mảnh chạy quanh thẻ (phía trên sáng mờ, phía dưới tối mảnh)
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, splitY - 60);

  ctx.strokeStyle = '#D6D3CD';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, splitY + 24, W - 72, H - splitY - 60);

  // Nội dung nửa trên (#181A1E)
  ctx.fillStyle = '#9CA3AF';
  ctx.font = '700 22px monospace';
  drawTrackedText(ctx, 'EXHIBITION PASS · GALLERY ACCESS', W / 2, 128, 4, W - 180);

  const fontMeta = getTitleFontMeta(
    opts.titleFontId ?? getTemplateMeta(opts.templateId).defaultFontId,
  );
  ctx.fillStyle = '#FFFFFF';
  drawFittedTitle(ctx, opts.albumTitle, {
    cx: W / 2,
    centerY: 266,
    maxWidth: W - 150,
    baseFontSize: 84,
    minFontSize: 42,
    fontMeta,
    letterSpacingPx: 2,
    maxLines: 2,
  });

  // Badge viền trắng hiển thị tổng số ảnh
  const badgeLabel = opts.totalPhotos > 0 ? `${opts.totalPhotos} PHOTOS` : 'GALLERY ACCESS';
  ctx.font = '700 24px monospace';
  const badgeW = Math.max(240, ctx.measureText(badgeLabel).width + 72);
  const badgeH = 56;
  const badgeX = (W - badgeW) / 2;
  const badgeY = 415;

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 28);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeLabel, W / 2, badgeY + badgeH / 2 + 1);

  // Nửa dưới: Mã QR đen sắc nét
  const qrSize = 680;
  const qrX = (W - qrSize) / 2;
  const qrY = 670;

  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 24);
  ctx.fill();
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawQrMatrix(ctx, opts.url, qrX, qrY, qrSize, {
    style: 'square',
    fgColor: '#111827',
    bgColor: '#FFFFFF',
    quietZoneModules: 3,
  });

  // Dòng chú thích dưới
  ctx.fillStyle = '#181A1E';
  ctx.font = '700 40px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.subtitle || 'Quét mã để xem & tải ảnh', W / 2, 1465, W - 140);
}

function renderStoryCard(ctx: CanvasRenderingContext2D, opts: QrCardRenderOptions) {
  const W = 1080;
  const H = 1920;
  const hasCover = Boolean(opts.coverImage && opts.coverImage.naturalWidth > 0);
  const pos = opts.coverPosition ?? 50;

  // Lớp nền ngoài: độ mờ nhẹ (~7px) + phủ tối nhẹ để vẫn nhìn rõ không khí & dáng người
  if (hasCover && opts.coverImage) {
    drawCoverImage(ctx, opts.coverImage, 0, 0, W, H, 7, pos);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(0, 0, W, H);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#0F172A');
    bgGrad.addColorStop(0.5, '#1E293B');
    bgGrad.addColorStop(1, '#0E7490');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.42, 620);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
    glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  // Lớp thẻ kính mờ thật ở giữa (Layered Glassmorphism: clip theo khung bo góc + blur mạnh 28px)
  const cardW = 880;
  const cardH = 1190;
  const cardX = (W - cardW) / 2;
  const cardY = (H - cardH) / 2;

  // Đổ bóng mềm tách lớp dưới thẻ kính
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 54;
  ctx.shadowOffsetY = 22;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.fill();
  ctx.restore();

  // Cắt clip đúng khung bo góc thẻ và vẽ lại ảnh nền với độ mờ mạnh (28px)
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.clip();

  if (hasCover && opts.coverImage) {
    drawCoverImage(ctx, opts.coverImage, 0, 0, W, H, 28, pos);
  }

  // Lớp tint kính mờ bán trong suốt giúp chữ trắng nổi rõ mà vẫn giữ chiều sâu ảnh phía sau
  const glassTint = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
  glassTint.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
  glassTint.addColorStop(0.5, 'rgba(15, 23, 42, 0.22)');
  glassTint.addColorStop(1, 'rgba(15, 23, 42, 0.32)');
  ctx.fillStyle = glassTint;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.restore();

  // Viền sáng mảnh mô phỏng cạnh kính
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.stroke();

  // Tên album chữ trắng đậm
  const fontMeta = getTitleFontMeta(
    opts.titleFontId ?? getTemplateMeta(opts.templateId).defaultFontId,
  );
  ctx.fillStyle = '#FFFFFF';
  drawFittedTitle(ctx, opts.albumTitle, {
    cx: W / 2,
    centerY: cardY + 138,
    maxWidth: cardW - 90,
    baseFontSize: 74,
    minFontSize: 40,
    fontMeta,
    letterSpacingPx: 0,
    maxLines: 2,
  });

  // Hộp vuông bo góc trắng chứa QR sắc nét
  const qrSize = 620;
  const qrX = (W - qrSize) / 2;
  const qrY = cardY + 298;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
  ctx.shadowBlur = 24;
  roundRectPath(ctx, qrX - 28, qrY - 28, qrSize + 56, qrSize + 56, 36);
  ctx.fill();
  ctx.restore();

  drawQrMatrix(ctx, opts.url, qrX, qrY, qrSize, {
    style: 'square',
    fgColor: '#0F172A',
    bgColor: '#FFFFFF',
    quietZoneModules: 3,
  });

  // Dòng chú thích dưới
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.font = '600 39px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.subtitle || 'Quét mã để xem & tải ảnh', W / 2, cardY + cardH - 102, cardW - 90);
}

function renderCyberCard(ctx: CanvasRenderingContext2D, opts: QrCardRenderOptions) {
  const W = 1200;
  const H = 1600;

  // Nền navy-đen sâu
  ctx.fillStyle = '#080D14';
  ctx.fillRect(0, 0, W, H);

  // Ánh sáng tỏa màu cyan-tím trung tâm
  const cyanGlow = ctx.createRadialGradient(W * 0.45, H * 0.48, 30, W * 0.45, H * 0.48, 560);
  cyanGlow.addColorStop(0, 'rgba(6, 182, 212, 0.22)');
  cyanGlow.addColorStop(0.55, 'rgba(139, 92, 246, 0.12)');
  cyanGlow.addColorStop(1, 'rgba(8, 13, 20, 0)');
  ctx.fillStyle = cyanGlow;
  ctx.fillRect(0, 0, W, H);

  // Lưới ô vuông mảnh mờ
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Thông số máy ảnh giả lập
  ctx.fillStyle = '#22D3EE';
  ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  drawTrackedText(ctx, 'ISO 100 · f/1.8 · RAW', W / 2, 132, 3, W - 160);

  // Tên album phát sáng nhẹ cyan
  const fontMeta = getTitleFontMeta(
    opts.titleFontId ?? getTemplateMeta(opts.templateId).defaultFontId,
  );
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(34, 211, 238, 0.55)';
  ctx.shadowBlur = 18;
  drawFittedTitle(ctx, opts.albumTitle, {
    cx: W / 2,
    centerY: 238,
    maxWidth: W - 150,
    baseFontSize: 82,
    minFontSize: 42,
    fontMeta,
    letterSpacingPx: 2,
    maxLines: 2,
  });
  ctx.restore();

  // Hộp QR + vòng chia vạch + 4 ngoặc ống ngắm máy ảnh
  const qrSize = 620;
  const qrX = (W - qrSize) / 2;
  const qrY = 460;
  const framePad = 56;
  const fx = qrX - framePad;
  const fy = qrY - framePad;
  const fw = qrSize + framePad * 2;
  const fh = qrSize + framePad * 2;

  // Vòng chia vạch mỏng quanh QR
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 12]);
  ctx.beginPath();
  ctx.arc(W / 2, qrY + qrSize / 2, qrSize * 0.57, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 4 ngoặc ống ngắm máy ảnh
  const bLen = 78;
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 7;
  ctx.lineCap = 'square';
  ctx.beginPath();
  // Trên trái
  ctx.moveTo(fx, fy + bLen);
  ctx.lineTo(fx, fy);
  ctx.lineTo(fx + bLen, fy);
  // Trên phải
  ctx.moveTo(fx + fw - bLen, fy);
  ctx.lineTo(fx + fw, fy);
  ctx.lineTo(fx + fw, fy + bLen);
  // Dưới trái
  ctx.moveTo(fx, fy + fh - bLen);
  ctx.lineTo(fx, fy + fh);
  ctx.lineTo(fx + bLen, fy + fh);
  // Dưới phải
  ctx.moveTo(fx + fw - bLen, fy + fh);
  ctx.lineTo(fx + fw, fy + fh);
  ctx.lineTo(fx + fw, fy + fh - bLen);
  ctx.stroke();

  // Hộp trắng chứa QR đen
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 24);
  ctx.fill();

  drawQrMatrix(ctx, opts.url, qrX, qrY, qrSize, {
    style: 'square',
    fgColor: '#080D14',
    bgColor: '#FFFFFF',
    quietZoneModules: 3,
  });

  // Dòng chú thích dưới
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 38px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.subtitle || 'Quét mã để xem & tải ảnh', W / 2, 1320, W - 150);

  // Badge KTIT GALLERY
  const badgeW = 280;
  const badgeH = 54;
  const badgeX = (W - badgeW) / 2;
  const badgeY = 1412;
  ctx.fillStyle = 'rgba(34, 211, 238, 0.12)';
  roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 27);
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#67E8F9';
  ctx.font = '800 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  drawTrackedText(ctx, 'KTIT GALLERY', W / 2, badgeY + badgeH / 2 + 1, 3, badgeW - 32);
}

export function renderQrCardToCanvas(
  canvas: HTMLCanvasElement,
  options: QrCardRenderOptions,
): void {
  const normalizedOpts: QrCardRenderOptions = {
    ...options,
    albumTitle: (options.albumTitle || '').normalize('NFC'),
    subtitle: (options.subtitle || '').normalize('NFC'),
  };
  const meta = getTemplateMeta(normalizedOpts.templateId);
  canvas.width = meta.width;
  canvas.height = meta.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, meta.width, meta.height);

  switch (normalizedOpts.templateId) {
    case 'polaroid':
      renderPolaroidCard(ctx, normalizedOpts);
      break;
    case 'luxury':
      renderLuxuryCard(ctx, normalizedOpts);
      break;
    case 'ticket':
      renderTicketCard(ctx, normalizedOpts);
      break;
    case 'story':
      renderStoryCard(ctx, normalizedOpts);
      break;
    case 'cyber':
      renderCyberCard(ctx, normalizedOpts);
      break;
  }
}

export async function renderQrCardToCanvasAsync(
  canvas: HTMLCanvasElement,
  options: QrCardRenderOptions,
): Promise<void> {
  const fontId = options.titleFontId ?? getTemplateMeta(options.templateId).defaultFontId;
  await ensureTitleFontLoaded(fontId, options.albumTitle);
  renderQrCardToCanvas(canvas, options);
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Không thể tạo file PNG từ Canvas.'));
      }, 'image/png');
    } catch (err) {
      reject(err);
    }
  });
}

export interface ExportQrCardPngResult {
  blob: Blob;
  usedFallbackCover: boolean;
}

/**
 * Xuất file PNG độ phân giải cao kèm trạng thái có phải fallback sang nền gradient do CORS hay không.
 */
export async function exportQrCardPngResult(
  options: QrCardRenderOptions,
): Promise<ExportQrCardPngResult> {
  const fontId = options.titleFontId ?? getTemplateMeta(options.templateId).defaultFontId;
  await ensureTitleFontLoaded(fontId, options.albumTitle);
  const offscreen = document.createElement('canvas');
  renderQrCardToCanvas(offscreen, options);
  try {
    const blob = await canvasToPngBlob(offscreen);
    return { blob, usedFallbackCover: false };
  } catch {
    const safeCanvas = document.createElement('canvas');
    renderQrCardToCanvas(safeCanvas, { ...options, coverImage: null });
    const blob = await canvasToPngBlob(safeCanvas);
    return { blob, usedFallbackCover: Boolean(options.coverImage) };
  }
}

/**
 * Xuất file PNG độ phân giải cao (wrapper tương thích ngược).
 */
export async function exportQrCardPngBlob(options: QrCardRenderOptions): Promise<Blob> {
  const { blob } = await exportQrCardPngResult(options);
  return blob;
}

export function buildQrExportFilename(albumTitle: string, templateId: QrTemplateId): string {
  const ascii = removeVietnameseTones(albumTitle || 'Album')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const templateNames: Record<QrTemplateId, string> = {
    polaroid: 'Polaroid',
    luxury: 'Luxury',
    ticket: 'Ticket',
    story: 'Story',
    cyber: 'Cyber',
  };
  return `QR-${ascii || 'Album'}-${templateNames[templateId]}.png`;
}
