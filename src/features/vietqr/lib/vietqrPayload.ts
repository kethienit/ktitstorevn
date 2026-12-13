/**
 * Bỏ dấu tiếng Việt và ký tự không phải ASCII để mọi app ngân hàng đọc mượt nội dung chuyển khoản.
 */
export function removeVietnameseTones(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Chuẩn hóa số tài khoản / biệt danh (nickname) ngân hàng:
 * Chỉ giữ chữ cái Latin và chữ số, cắt tối đa 19 ký tự theo đặc tả NAPAS 247.
 */
export function sanitizeAccountNo(raw: string): string {
  return removeVietnameseTones(raw)
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 19);
}

/**
 * Chuẩn hóa nội dung chuyển khoản: tối đa 50 ký tự để tránh bị cắt trên app ngân hàng.
 */
export function sanitizeMemo(raw: string, stripDiacritics = true): string {
  const cleaned = stripDiacritics ? removeVietnameseTones(raw) : raw.replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, 50);
}

/**
 * Mã kiểm tra CRC-16/CCITT-FALSE (Poly 0x1021, Init 0xFFFF) theo tiêu chuẩn EMVCo.
 */
export function crc16CcittFalse(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(id: string, value: string): string {
  const byteLen = new TextEncoder().encode(value).length;
  return `${id}${String(byteLen).padStart(2, '0')}${value}`;
}

export interface VietQrParams {
  /** Mã BIN 6 chữ số của ngân hàng thụ hưởng (VD: '970418' cho BIDV) */
  bankBin: string;
  /** Số tài khoản hoặc nickname ngân hàng */
  accountNo: string;
  /** Số tiền VNĐ (0 hoặc không truyền = QR tĩnh) */
  amount?: number;
  /** Nội dung chuyển khoản */
  memo?: string;
  /** Có tự động bỏ dấu tiếng Việt ở nội dung không (mặc định: true) */
  stripDiacritics?: boolean;
}

/**
 * Sinh chuỗi VietQR chuẩn EMVCo / NAPAS 247 (dịch vụ QRIBFTTA – chuyển nhanh 24/7 đến tài khoản).
 * Trả về chuỗi rỗng nếu thiếu BIN hoặc số tài khoản.
 */
export function buildVietQrPayload(params: VietQrParams): string {
  const bin = params.bankBin.replace(/\D/g, '').slice(0, 6);
  const acc = sanitizeAccountNo(params.accountNo);
  if (bin.length !== 6 || acc.length < 3) return '';

  const amountInt = params.amount && Number.isFinite(params.amount) && params.amount > 0 ? Math.round(params.amount) : 0;
  const memo = params.memo ? sanitizeMemo(params.memo, params.stripDiacritics ?? true) : '';

  // Tag 38: Merchant Account Information (NAPAS VietQR)
  const beneficiary = tlv('00', bin) + tlv('01', acc);
  const napasField = tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA');

  let payload = '';
  payload += tlv('00', '01'); // Payload Format Indicator
  payload += tlv('01', amountInt > 0 ? '12' : '11'); // 11 = tĩnh, 12 = động (có sẵn số tiền)
  payload += tlv('38', napasField);
  payload += tlv('53', '704'); // VND
  if (amountInt > 0) {
    payload += tlv('54', String(amountInt));
  }
  payload += tlv('58', 'VN');
  if (memo.length > 0) {
    payload += tlv('62', tlv('08', memo));
  }

  payload += '6304';
  return payload + crc16CcittFalse(payload);
}
