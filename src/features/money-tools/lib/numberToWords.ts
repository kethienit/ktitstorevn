export type ZeroTenStyle = 'le' | 'linh';
export type MoneyUnit = 'dong' | 'dong_chan' | 'vnd' | 'none';

export interface ReadVietnameseOptions {
  zeroTen?: ZeroTenStyle;
  unit?: MoneyUnit;
  capitalize?: boolean;
}

const VI_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function normalizeDigits(input: string | number | bigint): string {
  const raw = typeof input === 'string' ? input : String(input);
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return digits || '0';
}

function readViTriplet(h: number, t: number, u: number, isFirstGroup: boolean, zeroWord: string): string {
  if (h === 0 && t === 0 && u === 0) return '';
  const parts: string[] = [];

  if (!isFirstGroup || h > 0) {
    parts.push(`${VI_DIGITS[h]} trăm`);
  }

  if (t === 0) {
    if (u > 0) {
      if (!isFirstGroup || h > 0) {
        parts.push(zeroWord);
      }
      parts.push(VI_DIGITS[u]);
    }
  } else if (t === 1) {
    parts.push('mười');
    if (u === 5) parts.push('lăm');
    else if (u > 0) parts.push(VI_DIGITS[u]);
  } else {
    parts.push(`${VI_DIGITS[t]} mươi`);
    if (u === 1) parts.push('mốt');
    else if (u === 5) parts.push('lăm');
    else if (u > 0) parts.push(VI_DIGITS[u]);
  }

  return parts.join(' ');
}

function viScaleUnit(groupIdx: number, hasLowerInBillionCycle: boolean): string {
  if (groupIdx === 0) return '';
  const mod = groupIdx % 3;
  const billionLevel = Math.floor(groupIdx / 3);
  const sub = mod === 1 ? 'nghìn' : mod === 2 ? 'triệu' : '';

  if (billionLevel === 0) return sub;
  if (mod === 0) return 'tỷ'.repeat(billionLevel).replace(/(tỷ)(tỷ)/g, '$1 $2');
  // Nếu phía dưới trong cùng chu kỳ tỷ (VD: 1.002.000.000.000) đã có nhóm khác 0 thì không lặp chữ "tỷ"
  if (hasLowerInBillionCycle) return sub;
  const tyPart = Array.from({ length: billionLevel }, () => 'tỷ').join(' ');
  return `${sub} ${tyPart}`;
}

/**
 * Đọc số tiền thành chữ tiếng Việt chuẩn hóa đơn / hợp đồng (hỗ trợ tới 18 chữ số — hàng triệu tỷ).
 */
export function readVietnameseNumber(input: string | number | bigint, opts: ReadVietnameseOptions = {}): string {
  const { zeroTen = 'le', unit = 'dong', capitalize = true } = opts;
  const digits = normalizeDigits(input).slice(0, 18);
  const zeroWord = zeroTen === 'linh' ? 'linh' : 'lẻ';

  let text = '';
  if (digits === '0') {
    text = 'không';
  } else {
    // Tách thành các nhóm 3 chữ số từ phải sang trái
    const groups: number[][] = [];
    for (let i = digits.length; i > 0; i -= 3) {
      const chunk = digits.slice(Math.max(0, i - 3), i).padStart(3, '0');
      groups.push([Number(chunk[0]), Number(chunk[1]), Number(chunk[2])]);
    }

    const parts: string[] = [];
    let isFirst = true;
    for (let idx = groups.length - 1; idx >= 0; idx--) {
      const [h, t, u] = groups[idx];
      if (h === 0 && t === 0 && u === 0) continue;

      const cycleStart = Math.floor(idx / 3) * 3;
      let hasLowerInCycle = false;
      for (let j = idx - 1; j >= cycleStart; j--) {
        if (groups[j][0] + groups[j][1] + groups[j][2] > 0) {
          hasLowerInCycle = true;
          break;
        }
      }

      const chunkText = readViTriplet(h, t, u, isFirst, zeroWord);
      const scale = viScaleUnit(idx, hasLowerInCycle);
      parts.push(scale ? `${chunkText} ${scale}` : chunkText);
      isFirst = false;
    }
    text = parts.join(' ');
  }

  // Gắn đơn vị tiền
  if (unit === 'dong') {
    text = `${text} đồng`;
  } else if (unit === 'dong_chan') {
    const divisibleBy1000 = digits !== '0' && digits.length >= 4 && digits.endsWith('000');
    text = divisibleBy1000 ? `${text} đồng chẵn` : `${text} đồng`;
  } else if (unit === 'vnd') {
    text = `${text} VND`;
  }

  if (capitalize && text.length > 0) {
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }
  return text;
}

const EN_ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const EN_TEENS = [
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion'];

function readEnTriplet(n: number): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h > 0) parts.push(`${EN_ONES[h]} hundred`);
  if (rem >= 10 && rem < 20) {
    parts.push(EN_TEENS[rem - 10]);
  } else {
    const t = Math.floor(rem / 10);
    const u = rem % 10;
    if (t > 0 && u > 0) parts.push(`${EN_TENS[t]}-${EN_ONES[u]}`);
    else if (t > 0) parts.push(EN_TENS[t]);
    else if (u > 0) parts.push(EN_ONES[u]);
  }
  return parts.join(' ');
}

/**
 * Đọc số tiền thành chữ tiếng Anh chuẩn hóa đơn/chứng từ quốc tế.
 */
export function readEnglishNumber(
  input: string | number | bigint,
  opts: { unit?: MoneyUnit; capitalize?: boolean } = {},
): string {
  const { unit = 'dong', capitalize = true } = opts;
  const digits = normalizeDigits(input).slice(0, 18);

  let text = '';
  if (digits === '0') {
    text = 'zero';
  } else {
    const groups: number[] = [];
    for (let i = digits.length; i > 0; i -= 3) {
      groups.push(Number(digits.slice(Math.max(0, i - 3), i)));
    }
    const parts: string[] = [];
    for (let idx = groups.length - 1; idx >= 0; idx--) {
      const val = groups[idx];
      if (val === 0) continue;
      const chunk = readEnTriplet(val);
      const scale = EN_SCALES[idx] ?? '';
      parts.push(scale ? `${chunk} ${scale}` : chunk);
    }
    text = parts.join(' ');
  }

  if (unit === 'dong' || unit === 'dong_chan') {
    text = `${text} Vietnam Dong`;
  } else if (unit === 'vnd') {
    text = `${text} VND`;
  }

  if (capitalize && text.length > 0) {
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }
  return text;
}
