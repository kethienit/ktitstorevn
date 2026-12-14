import { PRODUCT_CATEGORIES, type DigitalProduct } from '../../../data/products';
import { formatInt } from '../../../lib/format';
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
