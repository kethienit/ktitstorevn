import { describe, expect, it } from 'vitest';
import { BANKS, findBank } from '../data/banks';
import {
  buildVietQrPayload,
  crc16CcittFalse,
  removeVietnameseTones,
  sanitizeAccountNo,
  sanitizeMemo,
} from './vietqrPayload';

describe('vietqrPayload (EMVCo / NAPAS 247)', () => {
  it('tính đúng vector chuẩn CRC-16/CCITT-FALSE', () => {
    expect(crc16CcittFalse('123456789')).toBe('29B1');
  });

  it('bỏ dấu tiếng Việt chuẩn xác kể cả chữ đ/Đ', () => {
    expect(removeVietnameseTones('Chuyển tiền gói Điện & YouTube 12 tháng – Đã thanh toán')).toBe(
      'Chuyen tien goi Dien & YouTube 12 thang Da thanh toan',
    );
  });

  it('sinh đúng chuỗi VietQR tĩnh cho BIDV 8893911905', () => {
    const qr = buildVietQrPayload({ bankBin: '970418', accountNo: '8893911905' });
    expect(qr.startsWith('00020101021138540010A00000072701240006970418011088939119050208QRIBFTTA53037045802VN6304')).toBe(true);
    const body = qr.slice(0, -4);
    const crc = qr.slice(-4);
    expect(crc).toBe(crc16CcittFalse(body));
  });

  it('sinh đúng chuỗi VietQR động khi có số tiền và nội dung chuyển khoản', () => {
    const qr = buildVietQrPayload({
      bankBin: '970418',
      accountNo: '8893911905',
      amount: 500_000,
      memo: 'Mua gói YouTube 12 tháng',
    });
    expect(qr).toContain('010212'); // QR động
    expect(qr).toContain('5406500000'); // 500000 (6 ký tự)
    expect(qr).toContain('62280824Mua goi YouTube 12 thang'); // 24 ký tự -> 0824... -> tổng 28
    expect(qr.slice(-4)).toBe(crc16CcittFalse(qr.slice(0, -4)));
  });

  it('trả về rỗng nếu thiếu BIN hoặc STK quá ngắn', () => {
    expect(buildVietQrPayload({ bankBin: '970418', accountNo: '' })).toBe('');
    expect(buildVietQrPayload({ bankBin: '123', accountNo: '8893911905' })).toBe('');
  });

  it('hỗ trợ tài khoản biệt danh (nickname) như KETHIENIT', () => {
    expect(sanitizeAccountNo('KETHIENIT')).toBe('KETHIENIT');
    const qr = buildVietQrPayload({ bankBin: '970418', accountNo: 'KETHIENIT' });
    expect(qr).toContain('0109KETHIENIT');
  });

  it('cắt memo giữ dấu tiếng Việt an toàn <= 91 bytes để Tag 62 luôn <= 99 bytes chuẩn EMVCo (#5)', () => {
    const longVietnamese = 'Nguyễn Thị Hồng Nhung chuyển khoản tiền điện nước tháng mười hai năm 2026';
    const memo = sanitizeMemo(longVietnamese, false);
    const memoBytes = new TextEncoder().encode(memo).length;
    expect(memo.length).toBeLessThanOrEqual(50);
    expect(memoBytes).toBeLessThanOrEqual(91);

    // Trường hợp toàn ký tự 3-byte UTF-8 (VD: 50 chữ "ệ" = 150 bytes nếu không cắt theo byte)
    const heavyUtf8 = 'ệ'.repeat(50);
    const safeHeavy = sanitizeMemo(heavyUtf8, false);
    const heavyBytes = new TextEncoder().encode(safeHeavy).length;
    expect(heavyBytes).toBeLessThanOrEqual(91);

    const qr = buildVietQrPayload({
      bankBin: '970418',
      accountNo: '8893911905',
      amount: 120_000,
      memo: heavyUtf8,
      stripDiacritics: false,
    });
    // Tag 62 có độ dài 2 chữ số (<= 99 bytes), theo sau ngay bằng sub-tag 08 + 2 chữ số
    const tag62Match = qr.match(/62(\d{2})08(\d{2})/);
    expect(tag62Match).not.toBeNull();
    expect(Number(tag62Match![1])).toBeLessThanOrEqual(99);
    expect(Number(tag62Match![2])).toBe(heavyBytes);
    expect(qr.slice(-4)).toBe(crc16CcittFalse(qr.slice(0, -4)));
  });

  it('giới hạn số tiền tối đa 13 chữ số chuẩn Tag 54 EMVCo (#5)', () => {
    const qr = buildVietQrPayload({
      bankBin: '970418',
      accountNo: '8893911905',
      amount: 1e21,
    });
    expect(qr).toContain('54139999999999999');
    expect(qr).not.toContain('e+');
    expect(qr.slice(-4)).toBe(crc16CcittFalse(qr.slice(0, -4)));
  });

  it('danh bạ ngân hàng có mã BIN 6 số hợp lệ và tra cứu được các ngân hàng, ví điện tử lớn', () => {
    expect(BANKS.length).toBeGreaterThanOrEqual(58);
    for (const b of BANKS) {
      expect(b.bin).toMatch(/^\d{6}$/);
    }
    expect(findBank('BIDV')?.bin).toBe('970418');
    expect(findBank('970436')?.code).toBe('VCB');
    expect(findBank('MOMO')?.bin).toBe('971025');
    expect(findBank('ZALOPAY')?.bin).toBe('971101');
    expect(findBank('VIKKI')?.bin).toBe('970406');
  });
});
