export type ProductCategoryId =
  | 'entertainment'
  | 'ai'
  | 'design'
  | 'cloud-office'
  | 'education'
  | 'vpn'
  | 'other';

export interface ProductCategoryMeta {
  id: ProductCategoryId;
  label: string;
  shortLabel: string;
  accent: string;
  tagline: string;
}

export interface DigitalProduct {
  /** STT hiển thị trên bảng giá */
  stt: number;
  category: ProductCategoryId;
  /** Tên sản phẩm (đã tự điền kế thừa nếu ô bị gộp trên Google Sheet) */
  name: string;
  /** Phân loại / hình thức nâng cấp */
  type: string;
  /** Thời hạn gói */
  duration: string;
  /** Giá VNĐ; null = Liên hệ / nhãn tùy chỉnh */
  price: number | null;
  /** Nhãn hiển thị khi price === null (mặc định: "Liên hệ") */
  priceLabel?: string;
  /** Thời hạn bảo hành */
  warranty: string;
  /** Ghi chú bàn giao / nâng cấp */
  note: string;
  /** Nhãn phụ nổi bật (VD: "Tặng +1 tháng", "Hot") */
  highlight?: string;
  /** Cột I trên Sheet: bật/tắt hiển thị giá chia theo tháng & nhãn Tiết kiệm X% */
  showSavings?: boolean;
  /** Cột J trên Sheet: bật/tắt hiển thị trong mục "Gói sản phẩm tiêu biểu" ở hộp tìm kiếm Ctrl K */
  featured?: boolean;
  /**
   * Mã khối gộp ô gốc trên Google Sheet:
   * Chỉ những dòng liên tiếp có cùng groupId mới gộp rowSpan với nhau (tái hiện 1:1 bảng Sheet).
   */
  nameGroup: number;
  typeGroup: number;
  noteGroup: number;
}

export const PRODUCT_CATEGORIES: Record<ProductCategoryId, ProductCategoryMeta> = {
  entertainment: {
    id: 'entertainment',
    label: 'Giải trí · Phim & Nhạc',
    shortLabel: 'Giải trí',
    accent: '#EF4444',
    tagline: 'YouTube Premium, Netflix 4K, Spotify không quảng cáo',
  },
  ai: {
    id: 'ai',
    label: 'Công cụ AI',
    shortLabel: 'AI Pro',
    accent: '#7C3AED',
    tagline: 'ChatGPT Plus/Pro, Gemini AI, Claude, Cursor, SuperGrok',
  },
  design: {
    id: 'design',
    label: 'Thiết kế & Dựng video',
    shortLabel: 'Thiết kế',
    accent: '#EC4899',
    tagline: 'Canva Pro, Canva Edu, CapCut Pro đầy đủ tính năng',
  },
  'cloud-office': {
    id: 'cloud-office',
    label: 'Lưu trữ & Văn phòng',
    shortLabel: 'Cloud & Office',
    accent: '#2563EB',
    tagline: 'Google One, iCloud+, Microsoft 365 & OneDrive',
  },
  education: {
    id: 'education',
    label: 'Học tập & Ngoại ngữ',
    shortLabel: 'Học tập',
    accent: '#10B981',
    tagline: 'Elsa Speak Pro/Premium, Duolingo Super & Max',
  },
  vpn: {
    id: 'vpn',
    label: 'VPN & Bảo mật',
    shortLabel: 'VPN',
    accent: '#F59E0B',
    tagline: 'NordVPN, HMA VPN tốc độ cao, bảo mật kết nối',
  },
  other: {
    id: 'other',
    label: 'Sản phẩm số khác',
    shortLabel: 'Khác',
    accent: '#64748B',
    tagline: 'Các gói phần mềm & tài khoản bản quyền khác',
  },
};

export const CATEGORY_ORDER: ProductCategoryId[] = [
  'entertainment',
  'ai',
  'design',
  'cloud-office',
  'education',
  'vpn',
  'other',
];

/** Tự động phân nhóm dựa theo tên sản phẩm (hỗ trợ cả sản phẩm mới thêm trên Google Sheet) */
export function classifyProductCategory(name: string): ProductCategoryId {
  const s = name.toLowerCase();
  if (/youtube|netflix|spotify|locket|vieon|disney|apple\s*music|fpt\s*play|tidal/.test(s)) return 'entertainment';
  if (/google\s*one|icloud|office|microsoft\s*365|one\s*drive|onedrive|dropbox|windows/.test(s)) return 'cloud-office';
  if (/chat\s*gpt|openai|gemini|claude|cursor|grok|copilot|perplexity|midjourney|\bai\b/.test(s)) return 'ai';
  if (/canva|capcut|cap\s*cut|adobe|photoshop|lightroom|figma|picsart|freepik/.test(s)) return 'design';
  if (/elsa|duolingo|grammarly|quizlet|quillbot|coursera|udemy/.test(s)) return 'education';
  if (/vpn|nord|hma|surfshark|expressvpn|kaspersky|bitdefender|1password/.test(s)) return 'vpn';
  return 'other';
}

/** Dữ liệu dự phòng tức thì (trích từ Google Sheet KTIT Store) để trang mở trong 0ms trước khi bản live tải xong */
export const FALLBACK_NOTICE = 'CÓ NHIỀU SẢN PHẨM KHÔNG UP INBOX MÌNH BÁO GIÁ NHÉ';

const RAW_FALLBACK: Array<[number, string, string, string, number | null, string, string, number, number, number]> = [
  [1, 'Youtube Premium Individual', 'Cá nhân Chính Chủ', '1 THÁNG', 60_000, 'FULL-TIME', 'GỬI TÀI KHOẢN + MẬT KHẨU TÀI KHOẢN', 1, 1, 1],
  [2, 'Youtube Premium Individual', 'Cá nhân Chính Chủ', '12 + 1 THÁNG', 650_000, 'FULL-TIME', 'GỬI TÀI KHOẢN + MẬT KHẨU TÀI KHOẢN', 1, 1, 1],
  [3, 'Youtube Premium', 'Family', '1 THÁNG', 45_000, 'FULL-TIME', 'Gửi Gmail chính chủ Add Family (Không cần Mật Khẩu)', 2, 2, 2],
  [4, 'Youtube Premium', 'Family', '3 THÁNG', 130_000, 'FULL-TIME', 'Gửi Gmail chính chủ Add Family (Không cần Mật Khẩu)', 2, 2, 2],
  [5, 'Youtube Premium', 'Family', '6 THÁNG', 260_000, 'FULL-TIME', 'Gửi Gmail chính chủ Add Family (Không cần Mật Khẩu)', 2, 2, 2],
  [6, 'Youtube Premium', 'Family', '12 THÁNG', 500_000, 'FULL-TIME', 'Gửi Gmail chính chủ Add Family (Không cần Mật Khẩu)', 2, 2, 2],
  [7, 'Spotify Premium Add Family', 'Family', '12 THÁNG', 450_000, 'FULL-TIME', 'GỬI TÀI KHOẢN + MẬT KHẨU TÀI KHOẢN', 3, 3, 3],
  [8, 'Spotify Premium Individual', 'Cá nhân Chính chủ', '6 THÁNG', null, 'FULL-TIME', 'GỬI TÀI KHOẢN + MẬT KHẨU TÀI KHOẢN', 4, 4, 3],
  [9, 'Spotify Premium Individual', 'Cá nhân Chính chủ', '12 THÁNG', 650_000, 'FULL-TIME', 'GỬI TÀI KHOẢN + MẬT KHẨU TÀI KHOẢN', 4, 4, 3],
  [10, 'Netflix 4k Private Slot', 'Cấp Tài Khoản', '1 THÁNG', 65_000, 'FULL-TIME', 'Cấp tài khoản vui lòng không đổi mật khẩu', 5, 5, 4],
  [11, 'Fam Netflix 4k Private', 'Cấp Tài Khoản', '1 THÁNG', 240_000, 'FULL-TIME', 'Cấp tài khoản vui lòng không đổi mật khẩu', 6, 5, 4],
  [12, 'Dung lượng Google One chính chủ 1TB', 'Chính chủ (Tặng Gemini AI Pro full Model)', '12 THÁNG', 250_000, 'FULL-TIME', 'Gửi Gmail chính chủ Add Family (Không cần Mật Khẩu)', 7, 6, 5],
  [13, 'Dung lượng Google One chính chủ 2TB', 'Chính chủ (Tặng Gemini AI Pro full Model)', '12 THÁNG', 450_000, 'FULL-TIME', 'Gửi Gmail chính chủ Add Family (Không cần Mật Khẩu)', 8, 6, 5],
  [14, 'Dung lượng Google One chính chủ 5TB', 'Chính chủ (Tặng Gemini AI Pro full Model)', '12 THÁNG', 650_000, 'FULL-TIME', 'Gửi Gmail chính chủ Add Family (Không cần Mật Khẩu)', 9, 6, 5],
  [15, 'Family Google One 5 Slot 2TB, 5TB', 'Cấp Tài Khoản', '12 THÁNG', null, 'FULL-TIME', 'CẤP TÀI KHOẢN + MẬT KHẨU', 10, 7, 6],
  [16, 'Family Google One 5 Slot 10TB, 20TB, 30TB', 'Cấp Tài Khoản', '12 THÁNG', null, 'FULL-TIME', 'CẤP TÀI KHOẢN + MẬT KHẨU', 11, 7, 6],
];

export const FALLBACK_PRODUCTS: DigitalProduct[] = RAW_FALLBACK.map(
  ([stt, name, type, duration, price, warranty, note, nameGroup, typeGroup, noteGroup]) => ({
    stt,
    category: classifyProductCategory(name),
    name,
    type,
    duration,
    price,
    warranty,
    note,
    highlight: duration.includes('+') ? 'Tặng +1 tháng' : undefined,
    nameGroup,
    typeGroup,
    noteGroup,
  }),
);
