import {
  Calculator,
  CalendarDays,
  Coins,
  Cpu,
  CreditCard,
  Droplets,
  Images,
  Keyboard,
  Palette,
  QrCode,
  Scale,
  ScanLine,
  ShoppingBag,
  TrendingUp,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

export type ToolCategoryId = 'store' | 'utilities' | 'finance';

export interface ToolCategory {
  id: ToolCategoryId;
  label: string;
  description: string;
}

export interface ToolDefinition {
  /** Đường dẫn URL: /<slug> */
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  category: ToolCategoryId;
  icon: LucideIcon;
  /** Màu nhấn dạng hex dùng cho icon thẻ */
  accent: string;
  badge?: string;
  status: 'ready' | 'coming-soon';
  keywords: string;
  component?: LazyExoticComponent<ComponentType>;
}

export const TOOL_CATEGORIES: Record<ToolCategoryId, ToolCategory> = {
  store: {
    id: 'store',
    label: 'Sản phẩm số KTIT',
    description: 'Bảng giá tài khoản & dịch vụ nâng cấp chính chủ bảo hành Full-time',
  },
  utilities: {
    id: 'utilities',
    label: 'Điện – Nước – Đời sống',
    description: 'Công cụ tính toán hóa đơn sinh hoạt, nhà trọ chính xác theo biểu giá nhà nước',
  },
  finance: {
    id: 'finance',
    label: 'Tài chính & Tiện ích',
    description: 'Công cụ thanh toán, lương thưởng và tiện ích hằng ngày',
  },
};

/**
 * DANH BẠ TÍNH NĂNG TRUNG TÂM CỦA KTIT STORE.
 * Khi thêm tính năng mới sau này, chỉ cần tạo thư mục trong `src/features/` và khai báo thêm 1 mục tại đây.
 */
export const TOOLS: ToolDefinition[] = [
  {
    slug: 'bang-gia',
    title: 'Bảng Giá Sản Phẩm Số KTIT Store',
    shortTitle: 'Bảng giá KTIT',
    description:
      'Tra cứu nhanh 50+ gói YouTube, Netflix 4K, Spotify, ChatGPT, Gemini AI, Canva, Google One cập nhật trực tiếp bảo hành Full-time.',
    category: 'store',
    icon: ShoppingBag,
    accent: '#2563EB',
    badge: 'Nổi bật',
    status: 'ready',
    keywords: 'bang gia youtube premium spotify netflix 4k google one gemini ai tai khoan chinh chu family',
    component: lazy(() => import('../features/pricing/PricingBoard')),
  },
  {
    slug: 'tinh-so-dien',
    title: 'Tính Số Điện (kWh ⇄ Tiền điện)',
    shortTitle: 'Tính số điện',
    description:
      'Quy đổi hai chiều giữa số tiền điện (VNĐ) và số kWh tiêu thụ theo biểu giá sinh hoạt 5 bậc mới & 6 bậc cũ.',
    category: 'utilities',
    icon: Zap,
    accent: '#F59E0B',
    badge: 'Phổ biến',
    status: 'ready',
    keywords: 'tinh so dien kwh tien dien evn bac thang vat chung cong to hoa don',
    component: lazy(() => import('../features/electricity-calc/ElectricityCalculator')),
  },
  {
    slug: 'tinh-tien-nuoc',
    title: 'Tính Tiền Nước Sinh Hoạt Bậc Thang',
    shortTitle: 'Tính tiền nước',
    description: 'Tính 2 chiều m³ ⇄ tiền nước theo biểu giá 2026 (TP.HCM SAWACO, Hà Nội HAWACOM & Phòng trọ), kèm VAT & phí thoát nước.',
    category: 'utilities',
    icon: Droplets,
    accent: '#0EA5E9',
    badge: 'Mới',
    status: 'ready',
    keywords: 'tien nuoc sinh hoat khoi m3 dinh muc sawaco hawacom thoat nuoc bvmt tphcm ha noi phong tro',
    component: lazy(() => import('../features/water-calc/WaterCalculator')),
  },
  {
    slug: 'lich-am-duong',
    title: 'Đổi Lịch Âm ⇄ Dương & Đếm Ngược Ngày Quan Trọng',
    shortTitle: 'Lịch Âm Dương',
    description: 'Chuyển đổi lịch Âm ⇄ Dương chuẩn Việt Nam (UTC+7), lịch tháng song song, Can Chi & đếm ngược Tết, lễ, sự kiện cá nhân.',
    category: 'utilities',
    icon: CalendarDays,
    accent: '#E11D48',
    badge: 'Mới',
    status: 'ready',
    keywords: 'lich am duong doi ngay am lich van nien tet nguyen dan dem nguoc can chi gio to hung vuong utc+7',
    component: lazy(() => import('../features/lunar-calendar/LunarCalendarPage')),
  },
  {
    slug: 'mo-phong-mach-dien',
    title: 'Trình Giả Lập Mạch Điện & Cổng Logic',
    shortTitle: 'Giả lập Mạch Điện',
    description: 'Mô phỏng mạch điện Analog (MNA, nạp xả tụ RC, LED) & mạch Logic Digital (AND/OR/XOR, SR Latch, D Flip-Flop, LED 7 đoạn) kèm máy hiện sóng Oscilloscope.',
    category: 'utilities',
    icon: Cpu,
    accent: '#6366F1',
    badge: 'Mới',
    status: 'ready',
    keywords: 'mo phong mach dien analog digital cong logic mna oscilloscope tu dien rc led sr latch flip flop 7 doan',
    component: lazy(() => import('../features/circuit-sim/CircuitSimulatorPage')),
  },
  {
    slug: 'chia-tien-phong',
    title: 'Chia Tiền Điện Nước Phòng Trọ',
    shortTitle: 'Chia tiền phòng',
    description: 'Chia đều hoặc chia theo ngày ở tiền thuê nhà, điện, nước, wifi minh bạch cho từng thành viên.',
    category: 'utilities',
    icon: Users,
    accent: '#8B5CF6',
    status: 'coming-soon',
    keywords: 'chia tien phong tro dien nuoc nha tro sinh vien',
  },
  {
    slug: 'tao-ma-vietqr',
    title: 'Tạo Mã Chuyển Khoản VietQR Nhanh',
    shortTitle: 'Tạo VietQR',
    description: 'Tạo mã QR ngân hàng chuẩn NAPAS 247 kèm sẵn số tiền, nội dung CK, tải PNG & copy dán Zalo chỉ trong 3 giây.',
    category: 'finance',
    icon: QrCode,
    accent: '#10B981',
    badge: 'Mới',
    status: 'ready',
    keywords: 'vietqr ma qr ngan hang chuyen khoan thanh toan bidv vcb mb napas 247',
    component: lazy(() => import('../features/vietqr/VietQrGenerator')),
  },
  {
    slug: 'doc-so-tien-ngoai-te',
    title: 'Đọc Số Tiền Thành Chữ & Chuyển Đổi Ngoại Tệ',
    shortTitle: 'Đọc tiền & Ngoại tệ',
    description: 'Đọc số tiền thành chữ Việt/Anh chuẩn hóa đơn (tới hàng triệu tỷ) và quy đổi tỷ giá ngoại tệ thời gian thực.',
    category: 'finance',
    icon: Coins,
    accent: '#6366F1',
    badge: 'Mới',
    status: 'ready',
    keywords: 'doc so tien thanh chu hoa don hop dong chuyen doi ngoai te ty gia usd eur jpy krw vnd',
    component: lazy(() => import('../features/money-tools/MoneyToolsPage')),
  },
  {
    slug: 'tinh-tra-gop',
    title: 'Tính Trả Góp Điện Thoại / Xe / Vay Tiêu Dùng',
    shortTitle: 'Tính trả góp',
    description: 'Tính số tiền đóng hàng tháng, lãi phẳng vs dư nợ giảm dần (PMT), lãi suất thực tế APR gồm phí ẩn & xuất lịch trả nợ CSV.',
    category: 'finance',
    icon: CreditCard,
    accent: '#F97316',
    badge: 'Mới',
    status: 'ready',
    keywords: 'tinh tra gop dien thoai xe may vay tieu dung ngan hang lai phang du no giam dan pmt apr the tin dung 0%',
    component: lazy(() => import('../features/installment/InstallmentCalculator')),
  },
  {
    slug: 'tinh-lai-kep',
    title: 'Tính Lãi Suất Tiết Kiệm & Lãi Kép',
    shortTitle: 'Lãi kép & Tiết kiệm',
    description: 'Tính lãi kép tích lũy dài hạn (có lạm phát, biểu đồ tăng trưởng) và gửi tiết kiệm ngân hàng tái tục gốc + lãi.',
    category: 'finance',
    icon: TrendingUp,
    accent: '#059669',
    badge: 'Mới',
    status: 'ready',
    keywords: 'tinh lai kep tiet kiem ngan hang gui co ky han tai tuc lam phat tich luy dau tu',
    component: lazy(() => import('../features/compound-interest/CompoundInterestCalculator')),
  },
  {
    slug: 'tao-ma-qr',
    title: 'Tạo Mã QR Đa Năng (Wi-Fi, Link, Danh thiếp vCard)',
    shortTitle: 'Tạo mã QR đa năng',
    description: 'Tạo mã QR Wi-Fi, Link/MXH, Danh thiếp vCard, tùy biến màu sắc, chèn logo, thẻ in & xuất PNG/SVG 100% offline.',
    category: 'finance',
    icon: ScanLine,
    accent: '#8B5CF6',
    badge: 'Mới',
    status: 'ready',
    keywords: 'tao ma qr wifi link facebook tiktok zalo youtube vcard danh thiep svg png logo offline',
    component: lazy(() => import('../features/qr-studio/UniversalQrStudio')),
  },
  {
    slug: 'so-sanh-gia',
    title: 'So Sánh Giá',
    shortTitle: 'So sánh giá',
    description: 'Quy đổi và so sánh đơn giá theo ml, gam, số lượng hoặc kỳ hạn để tìm lựa chọn tiết kiệm nhất.',
    category: 'finance',
    icon: Scale,
    accent: '#14B8A6',
    badge: 'Mới',
    status: 'ready',
    keywords: 'so sanh gia don gia ml lit gam kg combo sieu thi tiet kiem mua sam goi dich vu',
    component: lazy(() => import('../features/price-compare/PriceComparePage')),
  },
  {
    slug: 'kiem-tra-go-phim',
    title: 'Kiểm Tra Tốc Độ Gõ Phím (Typing Test)',
    shortTitle: 'Kiểm tra gõ phím',
    description: 'Đo tốc độ gõ phím (WPM) và độ chính xác theo thời gian thực với kho từ tiếng Việt có dấu, tiếng Anh & Code.',
    category: 'finance',
    icon: Keyboard,
    accent: '#0284C7',
    badge: 'Mới',
    status: 'ready',
    keywords: 'kiem tra go phim typing test wpm monkeytype tieng viet telex vni 10 ngon luyen go ban phim',
    component: lazy(() => import('../features/typing-test/TypingTestPage')),
  },
  {
    slug: 'lay-ma-mau',
    title: 'Chọn & Lấy Mã Màu (HEX / RGB / HSL)',
    shortTitle: 'Chọn & Lấy mã màu',
    description: 'Chọn màu trực quan, lấy nhanh mã HEX, RGB, HSL, phối màu hài hòa và bảng màu có sẵn.',
    category: 'finance',
    icon: Palette,
    accent: '#EC4899',
    badge: 'Mới',
    status: 'ready',
    keywords: 'chon mau lay ma mau color picker hex rgb rgba hsl tailwind pastel eyedropper hut mau wcag phoi mau',
    component: lazy(() => import('../features/color-picker/ColorPickerPage')),
  },
  {
    slug: 'drive-gallery',
    title: 'Xem Ảnh Từ Link Google Drive (Album)',
    shortTitle: 'Xem ảnh Drive',
    description:
      'Xem album ảnh cưới, sự kiện & video từ link Google Drive công khai với Lightbox mượt, chọn ảnh yêu thích và link chia sẻ riêng.',
    category: 'finance',
    icon: Images,
    accent: '#0EA5E9',
    badge: 'Mới',
    status: 'ready',
    keywords:
      'xem anh google drive gallery album anh cuoi su kien ky yeu video lightbox chon anh yeu thich chia se link',
    component: lazy(() => import('../features/drive-gallery/DriveGalleryPage')),
  },
  {
    slug: 'tinh-luong-gross-net',
    title: 'Quy Đổi Lương Gross ⇄ Net & Thuế TNCN',
    shortTitle: 'Lương Gross ⇄ Net',
    description: 'Tính chi tiết bảo hiểm bắt buộc, giảm trừ gia cảnh và thuế thu nhập cá nhân mới nhất.',
    category: 'finance',
    icon: Calculator,
    accent: '#EC4899',
    status: 'coming-soon',
    keywords: 'luong gross net thue tncn bhxh bao hiem',
  },
];

export const READY_TOOLS = TOOLS.filter((t) => t.status === 'ready');
