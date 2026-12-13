import { describe, expect, it } from 'vitest';
import { readEnglishNumber, readVietnameseNumber } from './numberToWords';

describe('readVietnameseNumber', () => {
  it.each([
    ['0', 'Không đồng'],
    ['5', 'Năm đồng'],
    ['15', 'Mười lăm đồng'],
    ['21', 'Hai mươi mốt đồng'],
    ['25', 'Hai mươi lăm đồng'],
    ['101', 'Một trăm lẻ một đồng'],
    ['105', 'Một trăm lẻ năm đồng'],
    ['1005', 'Một nghìn không trăm lẻ năm đồng'],
    ['1000000', 'Một triệu đồng'],
    ['1005000', 'Một triệu không trăm lẻ năm nghìn đồng'],
    ['1000005', 'Một triệu không trăm lẻ năm đồng'],
    ['120504015', 'Một trăm hai mươi triệu năm trăm lẻ bốn nghìn không trăm mười lăm đồng'],
    ['1000000000000', 'Một nghìn tỷ đồng'],
  ])('đọc đúng số %s -> %s', (num, expected) => {
    expect(readVietnameseNumber(num)).toBe(expected);
  });

  it('hỗ trợ tùy chọn "linh" (miền Bắc)', () => {
    expect(readVietnameseNumber('105', { zeroTen: 'linh' })).toBe('Một trăm linh năm đồng');
    expect(readVietnameseNumber('1000005', { zeroTen: 'linh' })).toBe('Một triệu không trăm linh năm đồng');
  });

  it('hỗ trợ đơn vị "đồng chẵn" chỉ thêm chẵn khi chia hết cho 1.000', () => {
    expect(readVietnameseNumber('1500000', { unit: 'dong_chan' })).toBe('Một triệu năm trăm nghìn đồng chẵn');
    expect(readVietnameseNumber('1500500', { unit: 'dong_chan' })).toBe('Một triệu năm trăm nghìn năm trăm đồng');
    expect(readVietnameseNumber('0', { unit: 'dong_chan' })).toBe('Không đồng');
  });

  it('hỗ trợ đơn vị VND, số thuần và tắt viết hoa chữ đầu', () => {
    expect(readVietnameseNumber('250000', { unit: 'vnd' })).toBe('Hai trăm năm mươi nghìn VND');
    expect(readVietnameseNumber('250000', { unit: 'none', capitalize: false })).toBe('hai trăm năm mươi nghìn');
  });

  it('xử lý chính xác số rất lớn 16-18 chữ số (hàng triệu tỷ)', () => {
    expect(readVietnameseNumber('1500000000000000')).toBe('Một triệu năm trăm nghìn tỷ đồng');
  });
});

describe('readEnglishNumber', () => {
  it('đọc chuẩn hóa đơn tiếng Anh', () => {
    expect(readEnglishNumber('1500000')).toBe('One million five hundred thousand Vietnam Dong');
    expect(readEnglishNumber('0')).toBe('Zero Vietnam Dong');
    expect(readEnglishNumber('25000', { unit: 'vnd' })).toBe('Twenty-five thousand VND');
    expect(readEnglishNumber('125', { unit: 'none' })).toBe('One hundred twenty-five');
  });
});
