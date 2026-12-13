export type WifiEncryption = 'WPA' | 'WEP' | 'nopass';

export interface WifiInput {
  ssid: string;
  password: string;
  encryption: WifiEncryption;
  hidden: boolean;
}

export interface VCardInput {
  fullName: string;
  phone: string;
  email: string;
  company: string;
  title: string;
  website: string;
  address: string;
}

/**
 * Escape ký tự đặc biệt theo chuẩn QR Wi-Fi (`\`, `;`, `,`, `:`, `"`)
 * để iOS & Android quét kết nối không lỗi.
 */
export function escapeWifiField(raw: string): string {
  return raw.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiPayload(input: WifiInput): string {
  const ssid = input.ssid.trim();
  if (!ssid) return '';
  const escSsid = escapeWifiField(ssid);
  const hiddenFlag = input.hidden ? 'true' : 'false';

  if (input.encryption === 'nopass') {
    return `WIFI:T:nopass;S:${escSsid};H:${hiddenFlag};;`;
  }
  const escPass = escapeWifiField(input.password);
  return `WIFI:T:${input.encryption};S:${escSsid};P:${escPass};H:${hiddenFlag};;`;
}

/** Tự động thêm https:// nếu người dùng quên giao thức */
export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function escapeVCard(raw: string): string {
  return raw
    .trim()
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Sinh chuẩn vCard 3.0 hỗ trợ UTF-8 tiếng Việt có dấu trên cả iOS và Android.
 */
export function buildVCardPayload(input: VCardInput): string {
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();
  const email = input.email.trim();
  if (!fullName && !phone && !email) return '';

  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const lastName = nameParts.length > 1 ? nameParts[0] : '';
  const firstName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : fullName;

  const lines: string[] = ['BEGIN:VCARD', 'VERSION:3.0'];
  if (fullName) {
    lines.push(`N;CHARSET=UTF-8:${escapeVCard(lastName)};${escapeVCard(firstName)};;;`);
    lines.push(`FN;CHARSET=UTF-8:${escapeVCard(fullName)}`);
  }
  if (input.company.trim()) lines.push(`ORG;CHARSET=UTF-8:${escapeVCard(input.company)}`);
  if (input.title.trim()) lines.push(`TITLE;CHARSET=UTF-8:${escapeVCard(input.title)}`);
  if (phone) lines.push(`TEL;TYPE=CELL:${phone.replace(/[^\d+\s-]/g, '')}`);
  if (email) lines.push(`EMAIL;TYPE=INTERNET:${email}`);
  if (input.website.trim()) lines.push(`URL:${normalizeUrl(input.website)}`);
  if (input.address.trim()) lines.push(`ADR;TYPE=WORK;CHARSET=UTF-8:;;${escapeVCard(input.address)};;;;`);
  lines.push('END:VCARD');
  return lines.join('\n');
}

export function buildPhonePayload(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
}

export function buildEmailPayload(email: string, subject: string, body: string): string {
  const to = email.trim();
  if (!to) return '';
  const params = new URLSearchParams();
  if (subject.trim()) params.set('subject', subject.trim());
  if (body.trim()) params.set('body', body.trim());
  const q = params.toString();
  return q ? `mailto:${to}?${q}` : `mailto:${to}`;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const conv = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
}

/**
 * Tính tỷ lệ tương phản màu theo chuẩn WCAG (1.0 – 21.0) và cảnh báo nếu khó quét.
 */
export function evaluateQrContrast(fgHex: string, bgHex: string): {
  ratio: number;
  isLowContrast: boolean;
} {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return { ratio: 21, isLowContrast: false };

  const lFg = relativeLuminance(fg);
  const lBg = relativeLuminance(bg);
  const lighter = Math.max(lFg, lBg);
  const darker = Math.min(lFg, lBg);
  const ratio = (lighter + 0.05) / (darker + 0.05);
  // Tương phản < 3.5 hoặc màu chấm sáng hơn nền đều có nguy cơ khó quét trên điện thoại
  return { ratio, isLowContrast: ratio < 3.5 || lFg > lBg };
}
