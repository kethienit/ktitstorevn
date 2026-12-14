import { describe, expect, it } from 'vitest';
import type { DigitalProduct } from '../../../data/products';
import { DEFAULT_ORDER_COPY_TEMPLATE, formatOrderCopyText } from './orderTemplate';

const SAMPLE_PRODUCT: DigitalProduct = {
  stt: 6,
  category: 'entertainment',
  name: 'Youtube Premium',
  type: 'Family',
  duration: '12 THÁNG',
  price: 500_000,
  warranty: 'FULL-TIME',
  note: 'Gửi Gmail chính chủ Add Family',
  nameGroup: 2,
  typeGroup: 2,
  noteGroup: 2,
};

describe('Order Copy Template Formatter', () => {
  it('interpolates all Vietnamese & English variables case-insensitively and preserves multi-line breaks', () => {
    const tpl =
      'Shop: {SHOP}\nGói #{STT}: {ten} - {LOAI}\nKỳ hạn: {thoi_han} | Giá: {gia}\nBH: {bao_hanh}\nGhi chú: {ghi_chu}\nDanh mục: {danh_muc}\nQR: {link_qr}';

    const res = formatOrderCopyText(tpl, SAMPLE_PRODUCT, {
      shopName: 'KTIT Store',
      qrUrl: 'https://ktitstorevn.vercel.app/tao-ma-vietqr?amount=500000',
    });

    expect(res).toBe(
      [
        'Shop: KTIT Store',
        'Gói #6: Youtube Premium - Family',
        'Kỳ hạn: 12 Tháng | Giá: 500.000 đ',
        'BH: FULL-TIME',
        'Ghi chú: Gửi Gmail chính chủ Add Family',
        'Danh mục: Giải trí · Phim & Nhạc',
        'QR: https://ktitstorevn.vercel.app/tao-ma-vietqr?amount=500000',
      ].join('\n'),
    );
  });

  it('supports literal \\n sequences typed in a single-line Sheet cell', () => {
    const res = formatOrderCopyText('Mua #{stt}\\nGiá {price}', SAMPLE_PRODUCT, {
      shopName: 'KTIT Store',
    });
    expect(res).toBe('Mua #6\nGiá 500.000 đ');
  });

  it('falls back safely to DEFAULT_ORDER_COPY_TEMPLATE when template is empty and leaves unknown braces intact', () => {
    const emptyRes = formatOrderCopyText('   ', SAMPLE_PRODUCT, { shopName: 'KTIT Store' });
    expect(emptyRes).toBe(
      formatOrderCopyText(DEFAULT_ORDER_COPY_TEMPLATE, SAMPLE_PRODUCT, { shopName: 'KTIT Store' }),
    );
    expect(emptyRes).toContain('#6');
    expect(emptyRes).toContain('Youtube Premium (Family)');

    const unknownRes = formatOrderCopyText('Gói {ten} {khong_ton_tai}', SAMPLE_PRODUCT, {
      shopName: 'KTIT Store',
    });
    expect(unknownRes).toBe('Gói Youtube Premium {khong_ton_tai}');
  });
});
