import QRCode from 'qrcode';
import { formatVnd } from '../../../lib/format';
import { bankLogoUrl, type BankInfo } from '../data/banks';
import { removeVietnameseTones } from './vietqrPayload';

export type QrTemplate = 'full' | 'compact' | 'qr-only';

export interface RenderQrCardOptions {
  payload: string;
  bank: BankInfo;
  accountNo: string;
  accountName: string;
  amount: number;
  memo: string;
  template: QrTemplate;
  showBranding: boolean;
}

const LOGO_VIETQR = '/logos/vietqr.png';
const LOGO_VIETQR_ICON = '/logos/vietqr_icon.png';
const LOGO_NAPAS247 = '/logos/napas247.png';
const WATERMARK_TEXT = 'KTITSTOREVN';

/** Bộ nhớ đệm ảnh logo để render real-time tức thì không nhấp nháy */
const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadLogo(src: string): Promise<HTMLImageElement | null> {
  const existing = imageCache.get(src);
  if (existing) return existing;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imageCache.set(src, p);
  return p;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Vẽ ảnh vừa khít vào khung chữ nhật (object-fit: contain) giữ nguyên tỷ lệ chuẩn */
function drawContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  align: 'center' | 'left' | 'right' = 'center',
) {
  const ratio = Math.min(boxW / img.naturalWidth, boxH / img.naturalHeight);
  const w = img.naturalWidth * ratio;
  const h = img.naturalHeight * ratio;
  const x = align === 'left' ? boxX : align === 'right' ? boxX + boxW - w : boxX + (boxW - w) / 2;
  const y = boxY + (boxH - h) / 2;
  ctx.drawImage(img, x, y, w, h);
}

function drawCenterVietQrIcon(
  ctx: CanvasRenderingContext2D,
  vietqrIcon: HTMLImageElement | null,
  cx: number,
  cy: number,
  badgeSize: number,
) {
  const radius = Math.round(badgeSize * 0.17);
  roundRectPath(ctx, cx - badgeSize / 2, cy - badgeSize / 2, badgeSize, badgeSize, radius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#F1F5F9';
  ctx.lineWidth = 4;
  ctx.stroke();

  if (vietqrIcon) {
    const iconBox = Math.round(badgeSize * 0.72);
    drawContain(ctx, vietqrIcon, cx - iconBox / 2, cy - iconBox / 2, iconBox, iconBox, 'center');
  }
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 2): string[] {
  const words = text.split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';
  let truncated = false;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else if (lines.length < maxLines - 1) {
      if (current) lines.push(current);
      current = w;
    } else {
      truncated = true;
      break;
    }
  }
  if (current) lines.push(current);

  const result = lines.slice(0, maxLines);
  if (truncated && result.length > 0) {
    let last = result[result.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    result[result.length - 1] = `${last}…`;
  }
  return result;
}

/**
 * Vẽ thẻ VietQR chất lượng cao (tối thiểu 1600px) bằng 100% logo gốc
 * VietQR, biểu tượng V giữa mã QR, NAPAS 247 và logo ngân hàng chính thức.
 */
export async function renderQrCardToCanvas(opts: RenderQrCardOptions): Promise<HTMLCanvasElement> {
  const { payload, bank, accountNo, accountName, amount, memo, template, showBranding } = opts;

  // Mẫu "Chỉ mã QR": 1600x1600 nền trắng, chỉ có mã QR + logo chữ V VietQR ở chính giữa tâm
  if (template === 'qr-only') {
    const out = document.createElement('canvas');
    out.width = 1600;
    out.height = 1600;
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, out.width, out.height);

    const qrSize = 1460;
    const qrCanvas = document.createElement('canvas');
    const [vietqrIcon] = await Promise.all([
      loadLogo(LOGO_VIETQR_ICON),
      QRCode.toCanvas(qrCanvas, payload, {
        width: qrSize,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#0F172A', light: '#FFFFFF' },
      }),
    ]);
    ctx.drawImage(qrCanvas, 70, 70);
    drawCenterVietQrIcon(ctx, vietqrIcon, out.width / 2, out.height / 2, 210);
    return out;
  }

  // Tải song song toàn bộ logo chính thức và sinh mã QR độ phân giải cao
  const qrSize = 1040;
  const qrCanvas = document.createElement('canvas');
  const [vietqrLogo, vietqrIcon, napasLogo, bankLogo] = await Promise.all([
    loadLogo(LOGO_VIETQR),
    loadLogo(LOGO_VIETQR_ICON),
    loadLogo(LOGO_NAPAS247),
    loadLogo(bankLogoUrl(bank)),
    QRCode.toCanvas(qrCanvas, payload, {
      width: qrSize,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#0F172A', light: '#FFFFFF' },
    }),
  ]);

  const width = 1600;
  const cleanName = accountName ? removeVietnameseTones(accountName).toUpperCase() : '';
  const accountLine = cleanName ? `${accountNo} - ${cleanName}` : accountNo;
  const hasAmount = amount > 0;
  const hasMemo = memo.trim().length > 0;

  let infoBoxHeight = 0;
  let memoLines: string[] = [];

  if (template === 'full') {
    const measureCanvas = document.createElement('canvas');
    const mctx = measureCanvas.getContext('2d')!;
    mctx.font = '500 44px "Be Vietnam Pro", system-ui, sans-serif';
    if (hasMemo) memoLines = wrapLines(mctx, `ND: ${memo}`, width - 320, 2);

    infoBoxHeight = 88;
    infoBoxHeight += 90; // Dòng STK - Chủ tài khoản
    if (hasAmount) infoBoxHeight += 96;
    if (memoLines.length > 0) infoBoxHeight += memoLines.length * 60 + 20;
  }

  const headerTop = 32;
  const headerH = 220;
  const qrFramePad = 28;
  const qrBlockH = qrSize + qrFramePad * 2;
  const qrYTop = headerTop + headerH + 8;
  const logoRowH = 200;
  const logoRowY = qrYTop + qrBlockH + 34;

  // Mẫu "Gọn nhẹ" chỉ có VietQR + mã QR (tâm có V) + napas 247 | Logo ngân hàng (không ghi STK/CTK)
  const bottomAreaH = template === 'compact' ? 42 : infoBoxHeight + 24 + (showBranding ? 105 : 60);
  const totalHeight = logoRowY + logoRowH + bottomAreaH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Nền trắng tinh (không vẽ dải gradient phía trên)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, totalHeight);

  // 1. Logo VietQR chính thức ở đỉnh thẻ
  if (vietqrLogo) {
    drawContain(ctx, vietqrLogo, (width - 620) / 2, headerTop, 620, headerH, 'center');
  } else {
    ctx.font = '800 96px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillStyle = '#1E3A8A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VIETQR', width / 2, headerTop + headerH / 2);
  }

  // 2. Khung mã QR chuẩn nét cao + viền xanh đậm giống chuẩn VietQR
  const qrX = (width - qrSize) / 2;
  const qrY = qrYTop + qrFramePad;
  roundRectPath(ctx, qrX - qrFramePad, qrYTop, qrBlockH, qrBlockH, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.drawImage(qrCanvas, qrX, qrY);

  // Biểu tượng chữ V đỏ VietQR chính thức giữa mã QR
  drawCenterVietQrIcon(ctx, vietqrIcon, width / 2, qrY + qrSize / 2, 152);

  // 3. Hàng logo NAPAS 247 | Logo Ngân hàng chính thức
  const dividerX = width / 2;
  const dividerCenterY = logoRowY + logoRowH / 2;
  const logoSlotW = 510;
  const logoSlotH = 185;
  const dividerGap = 44;

  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(dividerX, dividerCenterY - 56);
  ctx.lineTo(dividerX, dividerCenterY + 56);
  ctx.stroke();

  if (napasLogo) {
    drawContain(
      ctx,
      napasLogo,
      dividerX - dividerGap - logoSlotW,
      dividerCenterY - logoSlotH / 2,
      logoSlotW,
      logoSlotH,
      'right',
    );
  }

  if (bankLogo) {
    drawContain(
      ctx,
      bankLogo,
      dividerX + dividerGap,
      dividerCenterY - logoSlotH / 2,
      logoSlotW,
      logoSlotH,
      'left',
    );
  } else {
    ctx.font = '800 68px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillStyle = bank.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(bank.shortName, dividerX + dividerGap, dividerCenterY);
  }

  // 4. Thông tin tài khoản, số tiền & nội dung (chỉ hiển thị ở mẫu "Thẻ Đầy Đủ")
  if (template === 'full') {
    const boxX = 110;
    const boxY = logoRowY + logoRowH + 20;
    const boxW = width - 220;
    roundRectPath(ctx, boxX, boxY, boxW, infoBoxHeight, 36);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 4;
    ctx.stroke();

    let curY = boxY + 44;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Tự co nhẹ cỡ chữ nếu STK + Tên chủ tài khoản dài để luôn nằm gọn trên 1 dòng
    let accountFontSize = cleanName ? 58 : 68;
    const maxAccountWidth = boxW - 80;
    ctx.font = `800 ${accountFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    while (accountFontSize > 36 && ctx.measureText(accountLine).width > maxAccountWidth) {
      accountFontSize -= 2;
      ctx.font = `800 ${accountFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    }
    ctx.fillStyle = '#0F172A';
    ctx.fillText(accountLine, width / 2, curY + 45);
    curY += 90;

    if (hasAmount) {
      ctx.font = '800 68px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#DC2626';
      ctx.fillText(formatVnd(amount), width / 2, curY + 36);
      curY += 96;
    }

    if (memoLines.length > 0) {
      curY += 14;
      ctx.font = '500 44px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#475569';
      for (const line of memoLines) {
        ctx.fillText(line, width / 2, curY + 24);
        curY += 60;
      }
    }

    if (showBranding) {
      ctx.font = '700 34px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(WATERMARK_TEXT, width / 2, totalHeight - 50);
    }
  }

  return canvas;
}
