import { classifyProductCategory, FALLBACK_NOTICE, type DigitalProduct } from '../data/products';
import { fetchPublicData, type PublicPricingRow } from './publicDataApi';

export interface SheetPricingPayload {
  products: DigitalProduct[];
  notice: string;
}

interface GvizCell {
  v?: string | number | boolean | null;
  f?: string | null;
}

interface GvizRow {
  c?: Array<GvizCell | null>;
}

interface GvizResponse {
  status?: string;
  table?: {
    rows?: GvizRow[];
  };
}

/**
 * Chuyển mọi dạng link Google Sheet (edit, view, có hoặc không có #gid=...)
 * sang endpoint Google Visualization JSON hỗ trợ CORS trực tiếp trên trình duyệt.
 */
export function buildGoogleSheetGvizUrl(sheetUrl: string, bustCache = true): string | null {
  const match = sheetUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) return null;
  const id = match[1];
  const gidMatch = sheetUrl.match(/[?#&]gid=(\d+)/);
  const params = new URLSearchParams({ tqx: 'out:json' });
  if (gidMatch) params.set('gid', gidMatch[1]);
  if (bustCache) params.set('_ts', String(Date.now()));
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?${params.toString()}`;
}

function cleanText(raw: string): string {
  return raw
    .replace(/\r?\n+/g, ' · ')
    .replace(/\s{3,}/g, ' · ')
    .replace(/\s{2}/g, ' ')
    .trim();
}

function cellText(cell: GvizCell | null | undefined): string {
  if (!cell) return '';
  if (typeof cell.v === 'boolean') return cell.v ? 'TRUE' : 'FALSE';
  if (typeof cell.v === 'string') return cleanText(cell.v);
  if (typeof cell.f === 'string') return cleanText(cell.f);
  if (typeof cell.v === 'number') return String(cell.v);
  return '';
}

type VisibilityParse =
  | { kind: 'visible' }
  | { kind: 'hidden' }
  | { kind: 'empty' }
  | { kind: 'highlight'; label: string };

/**
 * Đọc cột H (ẨN/HIỆN):
 * - T / TRUE / 1 / Hiện -> Hiện sản phẩm
 * - F / FALSE / 0 / Ẩn -> Ẩn sản phẩm
 * - Trống -> Kế thừa trạng thái của ô gộp phía trên (mặc định Hiện)
 * - Chuỗi khác -> Hiện kèm nhãn highlight
 */
function parseVisibilityCell(cell: GvizCell | null | undefined): VisibilityParse {
  if (!cell) return { kind: 'empty' };
  if (typeof cell.v === 'boolean') {
    return cell.v ? { kind: 'visible' } : { kind: 'hidden' };
  }
  const txt = cellText(cell);
  if (!txt) return { kind: 'empty' };
  if (/^(t|true|1|hiện|hien|show|yes|y)$/i.test(txt)) {
    return { kind: 'visible' };
  }
  if (/^(f|false|0|ẩn|an|hide|hidden|no|n)$/i.test(txt)) {
    return { kind: 'hidden' };
  }
  return { kind: 'highlight', label: txt };
}

function parsePrice(cell: GvizCell | null | undefined): { price: number | null; priceLabel?: string } {
  if (!cell || (cell.v === null && !cell.f)) return { price: null };
  if (typeof cell.v === 'number' && Number.isFinite(cell.v)) {
    return cell.v > 0 ? { price: Math.round(cell.v) } : { price: null };
  }
  const txt = cellText(cell);
  if (!txt) return { price: null };
  if (/liên hệ|lien he|inbox|báo giá|bao gia/i.test(txt)) {
    return { price: null, priceLabel: 'Liên hệ' };
  }
  const digits = txt.replace(/[^\d]/g, '');
  if (digits.length >= 4) {
    return { price: Number(digits) };
  }
  return { price: null, priceLabel: txt };
}

/**
 * Đọc phản hồi `google.visualization.Query.setResponse(...)` từ Google Sheet.
 * Tự động điền kế thừa các ô gộp dọc (Tên sản phẩm, Loại, Bảo hành, Ghi chú)
 * đồng thời giữ nguyên ranh giới gộp ô (`nameGroup`, `typeGroup`, `noteGroup`) 1:1 với Sheet.
 */
export function parseGoogleSheetGviz(rawText: string): SheetPricingPayload {
  const start = rawText.indexOf('{');
  const end = rawText.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Phản hồi Google Sheet không đúng định dạng JSON.');
  }

  const parsed = JSON.parse(rawText.slice(start, end + 1)) as GvizResponse;
  if (parsed.status !== 'ok' || !Array.isArray(parsed.table?.rows)) {
    throw new Error('Không đọc được bảng dữ liệu từ Google Sheet.');
  }

  const products: DigitalProduct[] = [];
  let notice = '';

  let lastName = '';
  let lastType = '';
  let lastWarranty = 'FULL-TIME';
  let lastNote = '';
  let lastVisible = true;
  let lastHighlight: string | undefined;
  let lastShowSavings = false;
  let lastFeatured = false;

  let nameGroup = 0;
  let typeGroup = 0;
  let noteGroup = 0;
  let autoStt = 0;

  for (const row of parsed.table.rows) {
    const c = row.c ?? [];
    const rawSttVal = c[0]?.v;
    const rawSttText = cellText(c[0]);
    const rawName = cellText(c[1]);
    const rawType = cellText(c[2]);
    const rawDuration = cellText(c[3]);
    const { price, priceLabel } = parsePrice(c[4]);
    const rawWarranty = cellText(c[5]);
    const rawNote = cellText(c[6]);
    const visibility = parseVisibilityCell(c[7]); // Cột H: T/TRUE hiện, F/FALSE ẩn, kế thừa theo ô gộp dọc
    const savingsToggle = parseVisibilityCell(c[8]); // Cột I: T/TRUE bật giá/tháng & tiết kiệm X%, F/FALSE tắt
    const featuredToggle = parseVisibilityCell(c[9]); // Cột J: T/TRUE hiện ở mục Gói sản phẩm tiêu biểu (Ctrl K)

    // Bỏ qua dòng tiêu đề nếu lọt xuống rows
    if (
      /^stt$/i.test(rawSttText) ||
      /tên sản phẩm/i.test(rawName)
    ) {
      continue;
    }

    const numericStt =
      typeof rawSttVal === 'number' && Number.isFinite(rawSttVal)
        ? Math.round(rawSttVal)
        : /^\d+$/.test(rawSttText)
          ? Number(rawSttText)
          : NaN;

    const hasValidStt = Number.isFinite(numericStt) && numericStt > 0;
    const looksLikeProductWithoutStt =
      !hasValidStt &&
      rawDuration.length > 0 &&
      !/facebook|messenger|telegram|zalo/i.test(`${rawType} ${rawDuration} ${rawWarranty}`) &&
      (price !== null || /full|tháng|năm|ngày|bh/i.test(rawWarranty));

    if (!hasValidStt && !looksLikeProductWithoutStt) {
      // Kiểm tra xem có phải dòng thông báo cuối bảng không (VD: "CÓ NHIỀU SẢN PHẨM KHÔNG UP INBOX MÌNH BÁO GIÁ NHÉ")
      if (
        rawName &&
        !rawDuration &&
        !/thông tin liên hệ|facebook|messenger|telegram/i.test(`${rawName} ${rawType}`)
      ) {
        notice = rawName;
      }
      continue;
    }

    if (rawName) {
      lastName = rawName;
      nameGroup++;
      // Sang sản phẩm mới -> reset trạng thái hiển thị về mặc định Hiện trước khi đọc cột H của dòng này
      lastVisible = true;
      lastHighlight = undefined;
      lastShowSavings = false;
      lastFeatured = false;
    }
    if (rawType) {
      lastType = rawType;
      typeGroup++;
    }
    if (rawWarranty) {
      lastWarranty = rawWarranty;
    }
    if (rawNote) {
      lastNote = rawNote;
      noteGroup++;
    }

    if (visibility.kind === 'visible') {
      lastVisible = true;
      lastHighlight = undefined;
    } else if (visibility.kind === 'hidden') {
      lastVisible = false;
      lastHighlight = undefined;
    } else if (visibility.kind === 'highlight') {
      lastVisible = true;
      lastHighlight = visibility.label;
    }

    if (savingsToggle.kind === 'visible' || savingsToggle.kind === 'highlight') {
      lastShowSavings = true;
    } else if (savingsToggle.kind === 'hidden') {
      lastShowSavings = false;
    }

    if (featuredToggle.kind === 'visible' || featuredToggle.kind === 'highlight') {
      lastFeatured = true;
    } else if (featuredToggle.kind === 'hidden') {
      lastFeatured = false;
    }

    // Ẩn sản phẩm khi cột H là F / FALSE / Ẩn (bao gồm các dòng con trong khối ô gộp dọc)
    if (!lastVisible) {
      continue;
    }

    if (!lastName) continue;

    autoStt = hasValidStt ? numericStt : autoStt + 1;
    const highlight =
      lastHighlight ||
      (rawDuration.includes('+') ? 'Tặng thêm tháng' : undefined);

    products.push({
      stt: autoStt,
      category: classifyProductCategory(lastName),
      name: lastName,
      type: lastType || 'Tiêu chuẩn',
      duration: rawDuration || 'Liên hệ',
      price,
      priceLabel,
      warranty: lastWarranty,
      note: lastNote,
      highlight,
      showSavings: lastShowSavings,
      featured: lastFeatured,
      nameGroup,
      typeGroup,
      noteGroup,
    });
  }

  if (products.length === 0) {
    throw new Error('Bảng giá trên Google Sheet hiện chưa có dòng sản phẩm hợp lệ.');
  }

  return {
    products,
    notice: notice || FALLBACK_NOTICE,
  };
}

export function mapPublicPricingRows(rows: PublicPricingRow[], notice?: string): SheetPricingPayload {
  const products: DigitalProduct[] = [];
  let nameGroup = 0;
  let typeGroup = 0;
  let noteGroup = 0;
  let prevName = '';
  let prevType = '';
  let prevNote = '';

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const name = cleanText(String(r.name || ''));
    if (!name) continue;
    const type = cleanText(String(r.type || '')) || 'Tiêu chuẩn';
    const duration = cleanText(String(r.duration || '')) || 'Liên hệ';
    const warranty = cleanText(String(r.warranty || ''));
    const note = cleanText(String(r.note || ''));
    const rawPrimary =
      r.price !== null && r.price !== undefined && String(r.price).trim() !== ''
        ? String(r.price)
        : String(r.priceText || '');
    const rawPriceStr = cleanText(rawPrimary);

    let price: number | null = null;
    let priceLabel: string | undefined;
    if (rawPriceStr) {
      if (/liên hệ|lien he|inbox|báo giá|bao gia/i.test(rawPriceStr)) {
        price = null;
        priceLabel = /liên hệ|lien he/i.test(rawPriceStr) && rawPriceStr.length <= 10 ? 'Liên hệ' : rawPriceStr;
      } else {
        const digitsOnly = rawPriceStr.replace(/[^\d]/g, '');
        if (digitsOnly && /^\d[\d.,\s]*$/.test(rawPriceStr)) {
          const n = Math.round(Number(digitsOnly));
          if (Number.isFinite(n) && n > 0) {
            price = n;
            priceLabel = undefined;
          } else {
            priceLabel = rawPriceStr;
          }
        } else {
          priceLabel = rawPriceStr;
        }
      }
    }

    if (name !== prevName) {
      nameGroup += 1;
      prevName = name;
      prevType = '';
      prevNote = '';
    }
    if (type !== prevType) {
      typeGroup += 1;
      prevType = type;
    }
    if (note !== prevNote) {
      noteGroup += 1;
      prevNote = note;
    }

    const highlight = duration.includes('+') ? 'Tặng thêm tháng' : undefined;

    products.push({
      stt: Number(r.stt) || i + 1,
      category: classifyProductCategory(name),
      name,
      type,
      duration,
      price,
      priceLabel,
      warranty,
      note,
      highlight,
      showSavings: Boolean(r.showSavings),
      featured: Boolean(r.featured),
      nameGroup,
      typeGroup,
      noteGroup,
    });
  }

  return {
    products,
    notice: notice && notice.trim() ? notice.trim() : FALLBACK_NOTICE,
  };
}

export async function fetchGoogleSheetPricing(sheetUrl: string, signal?: AbortSignal): Promise<SheetPricingPayload> {
  // Ưu tiên đọc từ Vercel Edge Cache (/api/public-data -> Apps Script) để bảo mật Sheet Hạn chế & tốc độ ~50-150ms
  const publicData = await fetchPublicData({ signal });
  if (publicData && publicData.pricing.products.length > 0) {
    const mapped = mapPublicPricingRows(publicData.pricing.products, publicData.pricing.notice);
    if (mapped.products.length > 0) {
      return mapped;
    }
  }

  // Fallback sang gviz/tq công khai nếu chưa cấu hình APPS_SCRIPT_URL trên server
  const endpoint = buildGoogleSheetGvizUrl(sheetUrl, true);
  if (!endpoint) {
    throw new Error('Đường dẫn Google Sheet trong cấu hình không hợp lệ.');
  }
  const res = await fetch(endpoint, { signal, cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Không thể tải Google Sheet (HTTP ${res.status}). Hãy kiểm tra quyền chia sẻ hoặc cấu hình APPS_SCRIPT_URL.`);
  }
  const text = await res.text();
  return parseGoogleSheetGviz(text);
}
