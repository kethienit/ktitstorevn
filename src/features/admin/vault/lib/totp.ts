/**
 * Bộ tạo mã 2FA (TOTP 6 số chuẩn RFC 6238 / HMAC-SHA1, chu kỳ 30 giây)
 * chạy 100% thuần Client bằng Web Crypto API — không gửi secret ra ngoài trình duyệt.
 */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Làm sạch chuỗi Secret 2FA:
 * - Hỗ trợ dán nguyên link `otpauth://totp/...?secret=XXXX`
 * - Bỏ khoảng trắng, dấu gạch ngang, tự chuyển IN HOA và bỏ ký tự padding `=`
 */
export function normalizeTotpSecret(raw: string | undefined): string {
  if (!raw) return '';
  let input = raw.trim();
  if (!input) return '';

  if (/^otpauth:\/\//i.test(input)) {
    try {
      const parsed = new URL(input);
      const sec = parsed.searchParams.get('secret');
      if (sec) input = sec;
    } catch {
      const m = input.match(/[?&]secret=([^&]+)/i);
      if (m) input = decodeURIComponent(m[1]);
    }
  }

  return input.replace(/[\s\-_=]+/g, '').toUpperCase();
}

/**
 * Giải mã chuỗi Base32 (RFC 4648) sang Uint8Array.
 * Trả về null nếu chuỗi trống hoặc chứa ký tự không hợp lệ.
 */
export function decodeBase32(rawSecret: string): Uint8Array | null {
  const cleaned = normalizeTotpSecret(rawSecret);
  if (!cleaned) return null;

  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  if (bytes.length === 0) return null;
  return new Uint8Array(bytes);
}

/**
 * Tính số giây còn lại trong chu kỳ TOTP 30 giây hiện tại (1..30).
 */
export function getTotpRemainingSeconds(nowMs: number = Date.now(), periodSec = 30): number {
  const elapsedInWindow = Math.floor(nowMs / 1000) % periodSec;
  return periodSec - elapsedInWindow;
}

/**
 * Định dạng mã 6 số thành `123 456` để dễ đọc.
 */
export function formatTotpCode(code: string): string {
  if (code.length !== 6) return code;
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

/**
 * Sinh mã TOTP 6 chữ số (SHA-1, 30s) từ secret Base32 bằng Web Crypto API.
 * Trả về null nếu secret trống hoặc không hợp lệ.
 */
export async function generateTotpCode(
  rawSecret: string,
  nowMs: number = Date.now(),
  periodSec = 30,
  digits = 6,
): Promise<string | null> {
  const keyBytes = decodeBase32(rawSecret);
  if (!keyBytes) return null;

  const counter = Math.floor(nowMs / 1000 / periodSec);
  const msg = new Uint8Array(8);
  let tmp = counter;
  for (let i = 7; i >= 0; i--) {
    msg[i] = tmp & 0xff;
    tmp = Math.floor(tmp / 256);
  }

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;

  const cryptoKey = await subtle.importKey(
    'raw',
    keyBytes.buffer as ArrayBuffer,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );

  const signature = await subtle.sign('HMAC', cryptoKey, msg);
  const hash = new Uint8Array(signature);
  const offset = hash[hash.length - 1] & 0x0f;
  const binary =
    ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff);

  const mod = 10 ** digits;
  return String(binary % mod).padStart(digits, '0');
}
