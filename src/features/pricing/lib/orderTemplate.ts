import { PRODUCT_CATEGORIES, type DigitalProduct } from '../../../data/products';
import { formatInt } from '../../../lib/format';
import { removeVietnameseTones } from '../../vietqr/lib/vietqrPayload';
import { formatDurationPill } from './pricingGroups';

export const DEFAULT_ORDER_COPY_TEMPLATE = [
  'Chào {shop}, mình muốn mua gói:',
  '• Mã gói: #{stt}',
  '• Sản phẩm: {ten} ({loai})',
  '• Thời hạn: {thoi_han} – Giá: {gia}',
  '• Bảo hành: {bao_hanh}',
].join('\n');

export interface OrderTemplateOptions {
  shopName: string;
  qrUrl?: string;
}

function formatProductPrice(p: DigitalProduct): string {
  return p.price === null ? (p.priceLabel ?? 'Liên hệ') : `${formatInt(p.price)} đ`;
}

/**
 * Điền dữ liệu sản phẩm vào mẫu câu copy từ Google Sheet (Tab Config -> order_copy_template).
 * Hỗ trợ các biến không phân biệt chữ HOA/thường:
 * {stt}, {ten}/{name}, {loai}/{type}, {thoi_han}/{duration}, {gia}/{price},
 * {bao_hanh}/{warranty}, {ghi_chu}/{note}, {danh_muc}/{category}, {shop}, {link_qr}.
 */
export function formatOrderCopyText(
  rawTemplate: string | undefined,
  product: DigitalProduct,
  options: OrderTemplateOptions,
): string {
  const effectiveTemplate =
    rawTemplate && rawTemplate.trim().length > 0
      ? rawTemplate.replace(/\\n/g, '\n')
      : DEFAULT_ORDER_COPY_TEMPLATE;

  const vars: Record<string, string> = {
    stt: String(product.stt),
    ten: product.name,
    name: product.name,
    loai: product.type,
    type: product.type,
    thoi_han: formatDurationPill(product.duration),
    duration: formatDurationPill(product.duration),
    gia: formatProductPrice(product),
    price: formatProductPrice(product),
    bao_hanh: product.warranty || 'FULL-TIME',
    warranty: product.warranty || 'FULL-TIME',
    ghi_chu: product.note || '',
    note: product.note || '',
    danh_muc: PRODUCT_CATEGORIES[product.category]?.label ?? '',
    category: PRODUCT_CATEGORIES[product.category]?.label ?? '',
    shop: options.shopName,
    link_qr: options.qrUrl ?? '',
  };

  const interpolated = effectiveTemplate.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, rawKey: string) => {
    const key = rawKey.toLowerCase();
    return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : full;
  });

  // Dọn khoảng trắng thừa cuối mỗi dòng nhưng giữ nguyên cấu trúc xuống dòng
  return interpolated
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trim();
}

export const DEFAULT_VIETQR_MEMO_TEMPLATE = 'KTIT {stt} {ten} {thoi_han}';
export const DEFAULT_COMBO_VIETQR_MEMO_TEMPLATE = 'KTIT COMBO {ds_stt}';

/**
 * Tạo nội dung chuyển khoản cho đơn lẻ từ Google Sheet (Tab Config -> vietqr_memo_template).
 * Tự bỏ dấu tiếng Việt, gom khoảng trắng và giới hạn tối đa 50 ký tự chuẩn VietQR.
 * Biến hỗ trợ: {stt}, {ten}/{name}, {loai}/{type}, {thoi_han}/{duration}.
 */
export function buildSingleVietQrMemo(
  product: DigitalProduct,
  rawTemplate?: string,
): string {
  const effectiveTemplate =
    rawTemplate && rawTemplate.trim().length > 0
      ? rawTemplate.trim()
      : DEFAULT_VIETQR_MEMO_TEMPLATE;

  const vars: Record<string, string> = {
    stt: String(product.stt),
    ten: product.name,
    name: product.name,
    loai: product.type,
    type: product.type,
    thoi_han: product.duration,
    duration: product.duration,
  };

  const interpolated = effectiveTemplate.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, rawKey: string) => {
    const key = rawKey.toLowerCase();
    return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : full;
  });

  return removeVietnameseTones(interpolated).replace(/\s+/g, ' ').trim().slice(0, 50);
}

/**
 * Tạo nội dung chuyển khoản ngắn gọn cho đơn gộp (Tab Config -> combo_vietqr_memo_template).
 * Tự bỏ dấu tiếng Việt, gom khoảng trắng và giới hạn tối đa 50 ký tự chuẩn VietQR.
 * Biến hỗ trợ: {ds_stt}/{ids}, {so_goi}/{count}. VD: "KTIT COMBO 1 12 25"
 */
export function buildComboMemo(items: DigitalProduct[], rawTemplate?: string): string {
  const effectiveTemplate =
    rawTemplate && rawTemplate.trim().length > 0
      ? rawTemplate.trim()
      : DEFAULT_COMBO_VIETQR_MEMO_TEMPLATE;

  const ids = items.map((p) => p.stt).join(' ');
  const vars: Record<string, string> = {
    ds_stt: ids,
    ids,
    so_goi: String(items.length),
    count: String(items.length),
  };

  const interpolated = effectiveTemplate.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, rawKey: string) => {
    const key = rawKey.toLowerCase();
    return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : full;
  });

  return removeVietnameseTones(interpolated).replace(/\s+/g, ' ').trim().slice(0, 50);
}

export const DEFAULT_COMBO_ORDER_COPY_TEMPLATE = [
  'Chào {shop}, mình muốn mua đơn gộp ({so_goi} gói):',
  '{danh_sach}',
  '────────────────────',
  'Tổng cộng: {tong_tien}',
  'Nội dung CK: {noi_dung_ck}',
].join('\n');

/**
 * Tạo mẫu tin nhắn đơn tổng từ Google Sheet (Tab Config -> combo_order_copy_template).
 * Biến hỗ trợ (không phân biệt HOA/thường):
 * {shop}, {so_goi}/{count}, {danh_sach}/{items}, {tong_tien}/{total}, {noi_dung_ck}/{memo}.
 */
export function formatComboOrderCopyText(
  rawTemplate: string | undefined,
  items: DigitalProduct[],
  options: { shopName: string; memo?: string },
): string {
  const effectiveTemplate =
    rawTemplate && rawTemplate.trim().length > 0
      ? rawTemplate.replace(/\\n/g, '\n')
      : DEFAULT_COMBO_ORDER_COPY_TEMPLATE;

  const pricedSum = items.reduce((sum, p) => sum + (p.price && p.price > 0 ? p.price : 0), 0);
  const contactCount = items.filter((p) => p.price === null).length;
  const memo = options.memo ?? buildComboMemo(items);

  const listText = items
    .map((p, idx) => {
      const dur = formatDurationPill(p.duration);
      const priceStr = formatProductPrice(p);
      return `${idx + 1}. #${p.stt} ${p.name} (${p.type}) – ${dur} – ${priceStr}`;
    })
    .join('\n');

  const totalText = `${pricedSum > 0 ? `${formatInt(pricedSum)} đ` : 'Liên hệ'}${
    contactCount > 0 ? ` (+ ${contactCount} gói báo giá riêng)` : ''
  }`;

  const vars: Record<string, string> = {
    shop: options.shopName,
    so_goi: String(items.length),
    count: String(items.length),
    danh_sach: listText,
    items: listText,
    tong_tien: totalText,
    total: totalText,
    noi_dung_ck: memo,
    memo,
  };

  const interpolated = effectiveTemplate.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, rawKey: string) => {
    const key = rawKey.toLowerCase();
    return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : full;
  });

  return interpolated
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trim();
}
