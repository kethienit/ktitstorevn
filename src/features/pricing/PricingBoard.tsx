import {
  AlertCircle,
  Check,
  Copy,
  LayoutGrid,
  Megaphone,
  MessageCircle,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CATEGORY_ORDER,
  PRODUCT_CATEGORIES,
  type DigitalProduct,
  type ProductCategoryId,
} from '../../data/products';
import { SITE_CONFIG } from '../../data/siteConfig';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import { useSheetProducts } from '../../hooks/useSheetProducts';
import { useTheme } from '../../hooks/useTheme';
import { formatInt } from '../../lib/format';
import { removeVietnameseTones } from '../vietqr/lib/vietqrPayload';
import { BRAND_TONE_CLASSES, BrandLogo, getBrandTone } from './components/BrandLogo';
import { PricingQrModal } from './components/PricingQrModal';
import { formatOrderCopyText } from './lib/orderTemplate';
import {
  detectBrandVisual,
  formatDurationPill,
  groupProductsIntoServiceCards,
  type ServiceCardGroup,
} from './lib/pricingGroups';

type ViewMode = 'cards' | 'table';
type CategoryFilter = 'all' | ProductCategoryId;

/** Mapping tĩnh số cột cho thanh chọn kỳ hạn phân đoạn (Segmented Bar) */
const SEGMENT_GRID_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

interface SpanInfo {
  nameSpan: number;
  typeSpan: number;
  noteSpan: number;
  isBlockEnd: boolean;
}

function computeSpans(rows: DigitalProduct[]): SpanInfo[] {
  const n = rows.length;
  const spans: SpanInfo[] = Array.from({ length: n }, () => ({
    nameSpan: 1,
    typeSpan: 1,
    noteSpan: 1,
    isBlockEnd: false,
  }));

  for (let i = 0; i < n; i++) {
    spans[i].isBlockEnd =
      i === n - 1 ||
      (rows[i + 1].nameGroup !== rows[i].nameGroup &&
        rows[i + 1].typeGroup !== rows[i].typeGroup &&
        rows[i + 1].noteGroup !== rows[i].noteGroup);
  }

  for (let i = 0; i < n; ) {
    let j = i + 1;
    while (j < n && rows[j].nameGroup === rows[i].nameGroup) {
      spans[j].nameSpan = 0;
      j++;
    }
    spans[i].nameSpan = j - i;
    i = j;
  }

  for (let i = 0; i < n; ) {
    let j = i + 1;
    while (j < n && rows[j].typeGroup === rows[i].typeGroup) {
      spans[j].typeSpan = 0;
      j++;
    }
    spans[i].typeSpan = j - i;
    i = j;
  }

  for (let i = 0; i < n; ) {
    let j = i + 1;
    while (j < n && rows[j].noteGroup === rows[i].noteGroup) {
      spans[j].noteSpan = 0;
      j++;
    }
    spans[i].noteSpan = j - i;
    i = j;
  }

  return spans;
}

function isNoWarranty(raw: string | undefined): boolean {
  if (!raw) return false;
  return /không\s*(bảo\s*hành|bh)|khong\s*(bao\s*hanh|bh)|no\s*warranty|^none$/i.test(raw.trim());
}

function isLifetimeDuration(raw: string | undefined): boolean {
  if (!raw) return false;
  const s = removeVietnameseTones(raw).toLowerCase().trim();
  return s.includes('vinh vien') || s.includes('lifetime') || s.includes('tron doi');
}

function formatPriceText(p: DigitalProduct) {
  return p.price === null ? (p.priceLabel ?? 'Liên hệ') : `${formatInt(p.price)} đ`;
}

function formatSyncTime(ts: number | null) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function buildQuickQrLink(p: DigitalProduct): string {
  const nameSlug = removeVietnameseTones(SITE_CONFIG.payment.accountName)
    .toUpperCase()
    .replace(/\s+/g, '-');
  const params = new URLSearchParams({
    bank: SITE_CONFIG.payment.bankCode,
    account: SITE_CONFIG.payment.accountNo,
    name: nameSlug,
  });
  if (p.price !== null) params.set('amount', String(p.price));
  const memo = removeVietnameseTones(`KTIT ${p.stt} ${p.name} ${p.duration}`).slice(0, 50);
  if (memo) params.set('memo', memo);
  return `/tao-ma-vietqr?${params.toString()}`;
}

function SmartServiceCard({
  group,
  zaloUrl,
  copiedStt,
  isCyber,
  onCopyOrder,
  onOpenQr,
}: {
  group: ServiceCardGroup;
  zaloUrl: string;
  copiedStt: number | null;
  isCyber: boolean;
  onCopyOrder: (p: DigitalProduct) => void;
  onOpenQr: (p: DigitalProduct) => void;
}) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const safeIdx = selectedIdx < group.variants.length ? selectedIdx : 0;
  const active = group.variants[safeIdx];
  const isCopied = copiedStt === active.stt;

  const brandTone = getBrandTone(group.brand.kind);
  const toneClasses = BRAND_TONE_CLASSES[brandTone];
  const segmentGridCols = SEGMENT_GRID_COLS[group.variants.length] ?? 'grid-cols-3';
  const activeLifetime = isLifetimeDuration(active.duration);

  return (
    <article
      className={
        isCyber
          ? `cyber-pricing-card group flex h-full flex-col justify-between rounded-2xl border p-5 transition-colors duration-200 ${
              activeLifetime ? toneClasses.cyberLifetimeCard : 'border-white/10'
            }`
          : `group flex h-full flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-gray-900 ${
              activeLifetime
                ? toneClasses.lightLifetimeCard
                : 'border-slate-200/90 hover:border-slate-300 dark:border-gray-800 dark:hover:border-gray-700'
            }`
      }
    >
      <div>
        {/* Header: BrandLogo SVG + Tên sản phẩm + Hình thức */}
        <div className="flex items-start gap-3">
          <BrandLogo brand={group.brand} isCyber={isCyber} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-slate-900 dark:text-white">
                {group.name}
              </h3>
              {activeLifetime && (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${toneClasses.lifetimeBadge}`}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  Vĩnh viễn
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-zinc-400">
              {group.type}
            </p>
          </div>
        </div>

        {/* Bộ chọn kỳ hạn: Segmented Bar có viền sáng theo thương hiệu ở chế độ Cyber */}
        {isCyber ? (
          <div
            className={`mt-4 grid gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1 ${segmentGridCols}`}
            role="group"
            aria-label={`Chọn thời hạn ${group.name}`}
          >
            {group.variants.map((variant, idx) => {
              const isSelected = idx === safeIdx;
              const isLt = isLifetimeDuration(variant.duration);
              return (
                <button
                  key={variant.stt}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center justify-center gap-1 truncate rounded-lg border px-2 py-1.5 text-center text-xs font-semibold transition-all ${
                    isSelected
                      ? toneClasses.cyberActivePill
                      : 'border-transparent text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                  }`}
                >
                  {isLt && <Sparkles className="h-3 w-3 shrink-0" />}
                  {isLt ? '∞ Vĩnh viễn' : formatDurationPill(variant.duration)}
                </button>
              );
            })}
          </div>
        ) : (
          <div
            className="mt-4 flex flex-wrap gap-1.5"
            role="group"
            aria-label={`Chọn thời hạn ${group.name}`}
          >
            {group.variants.map((variant, idx) => {
              const isSelected = idx === safeIdx;
              const isLt = isLifetimeDuration(variant.duration);
              return (
                <button
                  key={variant.stt}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                    isSelected
                      ? isLt
                        ? toneClasses.lightLifetimePill
                        : 'border-slate-900 bg-slate-900 text-white shadow-sm dark:border-blue-500 dark:bg-blue-600 dark:text-white'
                      : isLt
                        ? toneClasses.lifetimeBadge
                        : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:border-slate-300 hover:bg-slate-100 dark:border-gray-700 dark:bg-gray-800/80 dark:text-slate-300 dark:hover:border-gray-600'
                  }`}
                >
                  {isLt && <Sparkles className="h-3 w-3 shrink-0" />}
                  {isLt ? '∞ Vĩnh viễn' : formatDurationPill(variant.duration)}
                </button>
              );
            })}
          </div>
        )}

        {/* Giá tiền nổi bật + Cam kết bảo hành */}
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="num text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              {formatPriceText(active)}
            </div>
            {active.highlight && (
              <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                {active.highlight}
              </span>
            )}
          </div>

          {(() => {
            const label = active.warranty || 'FULL-TIME';
            const noBh = isNoWarranty(label);
            return (
              <span
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                  noBh
                    ? 'border-red-200/80 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300'
                    : 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                }`}
              >
                {noBh ? (
                  <ShieldAlert className="h-3 w-3 shrink-0" />
                ) : (
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                )}
                {label}
              </span>
            );
          })()}
        </div>

        {/* Ghi chú bàn giao gọn gàng */}
        {active.note && (
          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
            {active.note}
          </p>
        )}
      </div>

      {/* Hàng nút hành động: Mua qua Zalo | Tạo QR | Copy đơn */}
      <div
        className={`mt-5 flex items-center gap-2 border-t pt-4 ${
          isCyber ? 'border-white/10' : 'border-slate-100 dark:border-gray-800'
        }`}
      >
        <a
          href={zaloUrl}
          target="_blank"
          rel="noreferrer"
          onClick={() => onCopyOrder(active)}
          className={
            isCyber
              ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-3 text-xs font-semibold text-zinc-100 transition-colors hover:border-white/20 hover:bg-white/[0.12]'
              : 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white shadow-sm transition-colors hover:bg-blue-700'
          }
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
          Mua qua Zalo
        </a>

        <button
          type="button"
          onClick={() => onOpenQr(active)}
          className={
            isCyber
              ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-3 text-xs font-semibold text-white shadow-[0_0_18px_rgba(6,182,212,0.35)] transition-all hover:from-cyan-400 hover:to-teal-400 hover:shadow-[0_0_24px_rgba(6,182,212,0.52)]'
              : 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200 dark:hover:border-blue-500/60 dark:hover:text-blue-400'
          }
        >
          <QrCode className="h-3.5 w-3.5 shrink-0" />
          Tạo QR
        </button>

        <button
          type="button"
          onClick={() => onCopyOrder(active)}
          title="Sao chép thông tin gói"
          aria-label={`Sao chép gói ${active.name}`}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition-colors ${
            isCopied
              ? 'border-emerald-300 bg-emerald-50 text-emerald-600 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
              : isCyber
                ? 'border-white/10 bg-white/[0.06] text-zinc-100 hover:border-white/20 hover:bg-white/[0.12]'
                : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300 dark:hover:border-gray-600'
          }`}
        >
          {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
    </article>
  );
}

export default function PricingBoard() {
  const { products, notice, source, syncing, lastSyncedAt, error, refresh } = useSheetProducts();
  const { siteConfig } = useRemoteConfig();
  const { theme } = useTheme();
  const isCyber = theme === 'cyber';

  const [catFilter, setCatFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [copiedStt, setCopiedStt] = useState<number | null>(null);
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [qrState, setQrState] = useState<{
    product: DigitalProduct;
    variants: DigitalProduct[];
  } | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: products.length };
    for (const p of products) map[p.category] = (map[p.category] ?? 0) + 1;
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      const catLabel = PRODUCT_CATEGORIES[p.category].label;
      const hay = `${p.stt} ${p.name} ${p.type} ${p.duration} ${p.note} ${catLabel}`.toLowerCase();
      return hay.includes(q);
    });
  }, [products, catFilter, query]);

  const serviceCards = useMemo(() => groupProductsIntoServiceCards(filtered), [filtered]);
  const spans = useMemo(() => computeSpans(filtered), [filtered]);

  const handleCopyOrder = async (p: DigitalProduct) => {
    const relativeQr = buildQuickQrLink(p);
    const fullQrUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${relativeQr}` : relativeQr;
    const text = formatOrderCopyText(siteConfig.orderCopyTemplate, p, {
      shopName: SITE_CONFIG.name,
      qrUrl: fullQrUrl,
    });
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedStt(p.stt);
    const msg = `Đã sao chép gói #${p.stt}: ${p.name}`;
    setCopyToast(msg);
    window.setTimeout(() => setCopiedStt((cur) => (cur === p.stt ? null : cur)), 2400);
    window.setTimeout(() => setCopyToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const filterTabs = useMemo(() => {
    const tabs: Array<{ id: CategoryFilter; label: string }> = [{ id: 'all', label: 'Tất cả' }];
    for (const id of CATEGORY_ORDER) {
      if ((counts[id] ?? 0) > 0) {
        tabs.push({
          id,
          label: PRODUCT_CATEGORIES[id].shortLabel,
        });
      }
    }
    return tabs;
  }, [counts]);

  return (
    <div className="relative space-y-6">
      {copyToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl dark:bg-cyan-500 dark:text-slate-950"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{copyToast}</span>
        </div>
      )}

      {/* ==================== HEADER TINH GỌN (MẪU 1 & MẪU 4) ==================== */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Bảng Giá Sản Phẩm Số
            </h1>
            <button
              type="button"
              onClick={refresh}
              disabled={syncing}
              title="Bấm để cập nhật lại giá mới nhất từ Google Sheet"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {source === 'live' ? 'Live Google Sheet' : 'Đang đồng bộ'}
              <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <p className="mt-1.5 text-sm text-slate-500 dark:text-zinc-400">
            {SITE_CONFIG.warrantyBadge} · Hỗ trợ {siteConfig.contacts.supportHours}
            {lastSyncedAt ? ` · Cập nhật ${formatSyncTime(lastSyncedAt)}` : ''}
          </p>
        </div>

        <a
          href={siteConfig.contacts.zaloUrl}
          target="_blank"
          rel="noreferrer"
          className={
            isCyber
              ? 'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_18px_rgba(6,182,212,0.35)] transition hover:from-cyan-400 hover:to-teal-400 hover:shadow-[0_0_24px_rgba(6,182,212,0.5)]'
              : 'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700'
          }
        >
          <MessageCircle className="h-4 w-4" />
          Nhắn Zalo tư vấn nhanh
        </a>
      </div>

      {/* Ghi chú khuyến mãi từ Google Sheet (nếu có) */}
      {notice && (
        <div
          className={
            isCyber
              ? 'flex items-start gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs font-medium leading-relaxed text-amber-200 backdrop-blur-md'
              : 'flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-xs font-medium leading-relaxed text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200'
          }
        >
          <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Không tải được dữ liệu mới ({error}) — đang hiển thị bảng giá đã lưu gần nhất.
          </span>
          <button type="button" onClick={refresh} className="font-bold underline">
            Thử lại
          </button>
        </div>
      )}

      {/* ==================== THANH TÌM KIẾM + CHUYỂN CHẾ ĐỘ + BỘ LỌC ==================== */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Ô tìm kiếm */}
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm kiếm sản phẩm, dịch vụ... (VD: YouTube, Netflix, ChatGPT)"
              className={
                isCyber
                  ? 'w-full rounded-xl border border-white/10 bg-zinc-900/80 py-2.5 pl-10 pr-9 text-sm text-zinc-100 transition placeholder:text-zinc-500 focus:border-cyan-400/60 focus:outline-none focus:ring-2 focus:ring-cyan-500/20'
                  : 'w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-gray-800 dark:bg-gray-900 dark:text-white'
              }
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa từ khóa"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Chuyển đổi: Thẻ dịch vụ | Xem dạng bảng */}
          <div
            className={
              isCyber
                ? 'inline-flex self-start rounded-xl border border-white/10 bg-zinc-900/80 p-1 sm:self-auto'
                : 'inline-flex self-start rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-gray-800 dark:bg-gray-900 sm:self-auto'
            }
          >
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'cards'
                  ? isCyber
                    ? 'border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 shadow-sm'
                    : 'bg-white text-slate-900 shadow-sm dark:bg-gray-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Thẻ dịch vụ
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'table'
                  ? isCyber
                    ? 'border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 shadow-sm'
                    : 'bg-white text-slate-900 shadow-sm dark:bg-gray-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Xem dạng bảng
            </button>
          </div>
        </div>

        {/* Hàng nút lọc danh mục bo tròn */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {filterTabs.map((tab) => {
            const active = catFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCatFilter(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? isCyber
                      ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 shadow-[0_0_14px_-4px_rgba(6,182,212,0.5)]'
                      : 'border-slate-900 bg-slate-900 text-white shadow-sm dark:border-blue-500 dark:bg-blue-600 dark:text-white'
                    : isCyber
                      ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/20 hover:bg-white/[0.08] hover:text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-gray-800 dark:bg-gray-900 dark:text-slate-300 dark:hover:border-gray-700'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`num rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    active
                      ? isCyber
                        ? 'bg-cyan-400/25 text-cyan-100'
                        : 'bg-white/20 text-white'
                      : isCyber
                        ? 'bg-white/10 text-zinc-400'
                        : 'bg-slate-100 text-slate-500 dark:bg-gray-800 dark:text-slate-400'
                  }`}
                >
                  {counts[tab.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== NỘI DUNG: THẺ DỊCH VỤ HOẶC DẠNG BẢNG ==================== */}
      {filtered.length === 0 ? (
        <div
          className={
            isCyber
              ? 'cyber-pricing-card rounded-2xl border border-dashed border-white/15 py-14 text-center'
              : 'rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center dark:border-gray-800 dark:bg-gray-900'
          }
        >
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Không tìm thấy gói dịch vụ nào khớp với &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCatFilter('all');
            }}
            className={
              isCyber
                ? 'mt-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-4 py-2 text-xs font-semibold text-white'
                : 'mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600'
            }
          >
            Xem toàn bộ {products.length} gói
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {serviceCards.map((group) => (
            <SmartServiceCard
              key={group.id}
              group={group}
              zaloUrl={siteConfig.contacts.zaloUrl}
              copiedStt={copiedStt}
              isCyber={isCyber}
              onCopyOrder={handleCopyOrder}
              onOpenQr={(p) => setQrState({ product: p, variants: group.variants })}
            />
          ))}
        </div>
      ) : (
        /* ==================== CHẾ ĐỘ XEM DẠNG BẢNG GỘP Ô 1:1 ==================== */
        <div
          className={
            isCyber
              ? 'cyber-pricing-card overflow-hidden rounded-2xl border border-white/10'
              : 'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900'
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
                  <th className="w-12 px-3 py-3 text-center">STT</th>
                  <th className="px-3.5 py-3">Tên sản phẩm</th>
                  <th className="px-3.5 py-3">Hình thức</th>
                  <th className="px-3.5 py-3">Thời hạn</th>
                  <th className="px-3.5 py-3 text-right">Giá bán</th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-center">Bảo hành</th>
                  <th className="px-3.5 py-3">Ghi chú</th>
                  <th className="w-28 px-3 py-3 text-center">Đặt nhanh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {filtered.map((p, idx) => {
                  const sp = spans[idx];
                  const isCopied = copiedStt === p.stt;
                  return (
                    <tr
                      key={p.stt}
                      className={`transition-colors hover:bg-slate-50/90 dark:hover:bg-white/[0.03] ${
                        sp.isBlockEnd ? 'border-b-2 border-slate-200/80 dark:border-white/10' : ''
                      }`}
                    >
                      <td className="num px-3 py-3 text-center font-semibold text-slate-400">
                        {p.stt}
                      </td>
                      {sp.nameSpan > 0 && (
                        <td
                          rowSpan={sp.nameSpan}
                          className="border-r border-slate-100 px-3.5 py-3 font-bold text-slate-900 dark:border-white/[0.06] dark:text-white"
                        >
                          {p.name}
                        </td>
                      )}
                      {sp.typeSpan > 0 && (
                        <td
                          rowSpan={sp.typeSpan}
                          className="border-r border-slate-100 px-3.5 py-3 text-slate-600 dark:border-white/[0.06] dark:text-slate-300"
                        >
                          {p.type}
                        </td>
                      )}
                      <td className="px-3.5 py-3 font-semibold text-slate-700 dark:text-slate-200">
                        {isLifetimeDuration(p.duration) ? (
                          <span
                            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                              BRAND_TONE_CLASSES[
                                getBrandTone(detectBrandVisual(p.name, p.category).kind)
                              ].lifetimeBadge
                            }`}
                          >
                            <Sparkles className="h-3 w-3" />
                            ∞ Vĩnh viễn
                          </span>
                        ) : (
                          formatDurationPill(p.duration)
                        )}
                      </td>
                      <td className="num px-3.5 py-3 text-right text-sm font-extrabold text-slate-950 dark:text-cyan-300">
                        {formatPriceText(p)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-center">
                        {(() => {
                          const label = p.warranty || 'FULL-TIME';
                          const noBh = isNoWarranty(label);
                          return (
                            <span
                              className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                                noBh
                                  ? 'border-red-200/80 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300'
                                  : 'border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300'
                              }`}
                            >
                              {label}
                            </span>
                          );
                        })()}
                      </td>
                      {sp.noteSpan > 0 && (
                        <td
                          rowSpan={sp.noteSpan}
                          className="max-w-[220px] border-l border-slate-100 px-3.5 py-3 text-slate-500 dark:border-white/[0.06] dark:text-slate-400"
                        >
                          {p.note || '—'}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const matchedGroup = serviceCards.find((g) =>
                                g.variants.some((plan) => plan.stt === p.stt),
                              );
                              setQrState({
                                product: p,
                                variants: matchedGroup?.variants ?? [p],
                              });
                            }}
                            title="Mở mã VietQR thanh toán gói này"
                            aria-label={`Tạo mã VietQR cho ${p.name}`}
                            className={
                              isCyber
                                ? 'grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-[0_0_10px_rgba(6,182,212,0.35)] transition hover:from-cyan-400 hover:to-teal-400'
                                : 'grid h-7 w-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200'
                            }
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyOrder(p)}
                            title="Sao chép thông tin gói"
                            className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white/[0.12]"
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {qrState && (
        <PricingQrModal
          product={qrState.product}
          variants={qrState.variants}
          zaloUrl={siteConfig.contacts.zaloUrl}
          isCyber={isCyber}
          onCopyOrder={handleCopyOrder}
          onClose={() => setQrState(null)}
        />
      )}
    </div>
  );
}
