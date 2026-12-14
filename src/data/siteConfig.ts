/**
 * Cấu hình trung tâm của website KTIT Store.
 * Bạn chỉ cần thay link Google Sheet, thông tin liên hệ hoặc tài khoản ngân hàng tại đây là toàn bộ website tự cập nhật.
 */
export const SITE_CONFIG = {
  name: 'KTIT Store',
  ownerName: 'Kế Thiện (IT)',
  tagline: 'Kho Công Cụ Tiện Ích & Sản Phẩm Số',
  description:
    'Kho công cụ tiện ích trực tuyến miễn phí kết hợp cung cấp 50+ gói tài khoản, sản phẩm số chính hãng (YouTube, Netflix, Spotify, ChatGPT, Gemini, Canva, CapCut, Google One, Office 365...) bảo hành Full-time.',
  warrantyBadge: 'Bảo hành FULL-TIME 1 đổi 1',
  /**
   * Link Google Sheet bảng giá trực tiếp (tab "Bảng Giá" gid=1352102384).
   * Có thể dán nguyên link trình duyệt (.../edit?usp=sharing hoặc có kèm #gid=...).
   */
  pricingSheetUrl:
    'https://docs.google.com/spreadsheets/d/1XC7CBM3CkzXHqL2HCJfGmiwKCFmoaVmfB-tQN9uwS5g/edit#gid=1352102384',
  /** Link Google Sheet Remote Config (2 tab: Features & Config) điều khiển bật/tắt chức năng từ xa */
  remoteConfigSheetUrl:
    'https://docs.google.com/spreadsheets/d/1XC7CBM3CkzXHqL2HCJfGmiwKCFmoaVmfB-tQN9uwS5g/edit?usp=sharing',
  /** Thời gian cache Remote Config trên localStorage trước khi tự kiểm tra lại (mili-giây) */
  remoteConfigTtlMs: 120_000,
  /** Chu kỳ tự động kiểm tra giá mới khi khách đang mở trang (mili-giây) */
  pricingRefreshIntervalMs: 60_000,
  /** Tài khoản nhận thanh toán mặc định của KTIT Store (dùng khi bấm tạo QR trên trang Bảng giá) */
  payment: {
    bankCode: 'BIDV',
    bankBin: '970418',
    accountNo: '8893911905',
    accountAlias: 'KETHIENIT',
    accountName: 'VO KE THIEN',
    momoPhone: '0862391429',
  },
  contacts: {
    zaloPhone: '0862391429',
    zaloUrl: 'https://zalo.me/0862391429',
    facebookUrl: 'https://www.facebook.com/profile.php?id=100074317517562',
    messengerUrl: 'https://m.me/100074317517562',
    telegramHandle: 'kethienit',
    telegramUrl: 'https://t.me/kethienit',
    supportHours: '08:00 – 23:00 hằng ngày',
  },
  /** Cấu hình mặc định trang Quản trị Khách hàng (Admin CRM) — có thể ghi đè từ tab Config trên Sheet */
  admin: {
    path: '/admin-panel',
    user: 'admin',
    apiUrl: '',
  },
} as const;
