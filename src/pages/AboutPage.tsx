import { CheckCircle2, Clock, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { ContactIconGroup } from '../components/ui/ContactIcons';
import { SeoHead } from '../components/ui/SeoHead';
import { SITE_CONFIG } from '../data/siteConfig';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SeoHead
        title="Giới thiệu & Chính sách Bảo hành"
        description={`Giới thiệu về ${SITE_CONFIG.name} – Kho công cụ tiện ích trực tuyến miễn phí và dịch vụ sản phẩm số bảo hành Full-time.`}
      />

      <Card className="space-y-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
          <Sparkles className="h-3.5 w-3.5" /> Về {SITE_CONFIG.name}
        </span>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
          {SITE_CONFIG.name} – {SITE_CONFIG.tagline}
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          <strong>{SITE_CONFIG.name}</strong> được xây dựng với hai mục tiêu song hành: mang đến một{' '}
          <strong>kho công cụ tiện ích trực tuyến miễn phí, nhanh, không quảng cáo làm phiền</strong> cho người dùng Việt Nam, đồng thời cung cấp các{' '}
          <strong>gói tài khoản &amp; sản phẩm số chính hãng</strong> với chi phí tiết kiệm và chế độ hậu mãi rõ ràng.
        </p>
      </Card>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card className="space-y-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Cam kết Sản phẩm số</h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <span>Bảo hành <strong>FULL-TIME</strong> trọn thời gian gói đăng ký.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <span>Hỗ trợ nâng cấp chính chủ qua Gmail (không cần mật khẩu với gói Add Family).</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <span>Xử lý kích hoạt và bảo hành nhanh chóng trong ngày.</span>
            </li>
          </ul>
          <div className="pt-2">
            <Link to="/bang-gia" className="text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400">
              Xem bảng giá chi tiết →
            </Link>
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-500 dark:bg-amber-400/15 dark:text-amber-400">
            <Wrench className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Kho công cụ tiện ích</h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <span>100% tính toán ngay trên trình duyệt, không thu thập dữ liệu cá nhân.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <span>Cập nhật sát biểu giá, quy định mới nhất tại Việt Nam.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              <span>Liên tục bổ sung thêm công cụ mới theo nhu cầu thực tế.</span>
            </li>
          </ul>
          <div className="pt-2">
            <Link to="/" className="text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400">
              Khám phá kho công cụ →
            </Link>
          </div>
        </Card>
      </div>

      <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Liên hệ tư vấn &amp; hỗ trợ</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" /> Khung giờ hỗ trợ: {SITE_CONFIG.contacts.supportHours}
          </p>
        </div>
        <ContactIconGroup />
      </Card>
    </div>
  );
}
