import {
  AlertCircle,
  Check,
  Copy,
  LayoutGrid,
  Link2,
  Megaphone,
  MessageCircle,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SlidingTrack } from '../../components/ui/SlidingTrack';
import {
  CATEGORY_ORDER,
  PRODUCT_CATEGORIES,
  type DigitalProduct,
  type ProductCategoryId,
} from '../../data/products';
import { SITE_CONFIG } from '../../data/siteConfig';
import { useNoIndex } from '../../hooks/useNoIndex';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import { useSheetProducts } from '../../hooks/useSheetProducts';
import { useTheme, type ThemeMode } from '../../hooks/useTheme';
import { formatInt } from '../../lib/format';
import { removeVietnameseTones } from '../vietqr/lib/vietqrPayload';
import {
  BRAND_CYBER_ACTIVE_TEXT,
  BRAND_TONE_CLASSES,
  BrandLogo,
  getBrandTone,
} from './components/BrandLogo';
import { ComboQrModal } from './components/ComboQrModal';
import { PricingQrModal } from './components/PricingQrModal';
import { RollingPrice } from './components/RollingPrice';
import { SlidingSegmentBar } from './components/SlidingSegmentBar';
import { buildSingleVietQrMemo, formatOrderCopyText } from './lib/orderTemplate';
import {
  computePlanSavings,
  detectBrandVisual,
  formatDurationPill,
  groupProductsIntoServiceCards,
  toProductSlug,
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

function buildQuickQrLink(p: DigitalProduct, memoTemplate?: string): string {
  const nameSlug = removeVietnameseTones(SITE_CONFIG.payment.accountName)
    .toUpperCase()
    .replace(/\s+/g, '-');
  const params = new URLSearchParams({
    bank: SITE_CONFIG.payment.bankCode,
    account: SITE_CONFIG.payment.accountNo,
    name: nameSlug,
  });
  if (p.price !== null) params.set('amount', String(p.price));
  const memo = buildSingleVietQrMemo(p, memoTemplate);
  if (memo) params.set('memo', memo);
  return `/tao-ma-vietqr?${params.toString()}`;
}

function SmartServiceCard({
  group,
  zaloUrl,
  copiedStt,
  copiedLinkKey,
  comboSttSet,
  theme,
  cartEnabled,
  animatePricing,
  onCopyOrder,
  onCopyProductLink,
  onToggleCombo,
  onOpenQr,
}: {
  group: ServiceCardGroup;
  zaloUrl: string;
  copiedStt: number | null;
  copiedLinkKey: string | null;
  comboSttSet: Set<number>;
  theme: ThemeMode;
  cartEnabled: boolean;
  animatePricing: boolean;
  onCopyOrder: (p: DigitalProduct) => void;
  onCopyProductLink: (name: string, key: string) => void;
  onToggleCombo: (p: DigitalProduct) => void;
  onOpenQr: (p: DigitalProduct) => void;
}) {
  const isCyber = theme === 'cyber';
  const isTetLight = theme === 'tet-light';
  const isTetDark = theme === 'tet-dark';
  const isNoelLight = theme === 'noel-light';
  const isNoelDark = theme === 'noel-dark';
  const isNoel = isNoelLight || isNoelDark;
  const [selectedIdx, setSelectedIdx] = useState(0);
  const safeIdx = selectedIdx < group.variants.length ? selectedIdx : 0;
  const active = group.variants[safeIdx];
  const isCopied = copiedStt === active.stt;
  const isInCombo = cartEnabled && comboSttSet.has(active.stt);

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
          : isTetLight
            ? 'group flex h-full flex-col justify-between rounded-2xl border border-[#EFE0D0] bg-white p-5 shadow-[0_6px_20px_-10px_rgba(120,62,32,0.10)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#DFC4A6] hover:shadow-[0_12px_28px_-12px_rgba(160,50,35,0.14)]'
            : isTetDark
              ? 'tet-pricing-card tet-card-corners group flex h-full flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5'
              : isNoelLight
                ? 'noel-card group flex h-full flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5'
                : isNoelDark
                  ? 'noel-card noel-card-frame group flex h-full flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5'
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
          <BrandLogo brand={group.brand} isCyber={isCyber || isTetDark || isNoelDark} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3
                className={`line-clamp-2 text-[15px] font-bold leading-snug ${
                  isTetLight
                    ? 'text-[#1F1414]'
                    : isTetDark
                      ? 'text-[#FAF5F0]'
                      : isNoelLight
                        ? 'text-[#1C1917]'
                        : isNoelDark
                          ? 'text-[#F8FAFC]'
                          : 'text-slate-900 dark:text-white'
                }`}
              >
                {group.name}
              </h3>
              <div className="flex shrink-0 items-center gap-1.5">
                {activeLifetime && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                      isTetLight
                        ? 'border-[#EED8A6] bg-[#FDF3DC] text-[#A16207]'
                        : isTetDark
                          ? 'border-[#F5C451]/50 bg-[#D4AF37]/[0.14] text-[#F5C451]'
                          : isNoel
                            ? 'noel-badge-ok'
                            : toneClasses.lifetimeBadge
                    }`}
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    Vĩnh viễn
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onCopyProductLink(group.name, group.id)}
                  title={`Copy link gửi riêng dịch vụ ${group.name}`}
                  aria-label={`Sao chép link dịch vụ ${group.name}`}
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border transition-colors ${
                    copiedLinkKey === group.id
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-600 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : isCyber
                        ? 'border-white/10 bg-white/[0.04] text-zinc-400 hover:border-cyan-400/50 hover:bg-white/[0.1] hover:text-cyan-300'
                        : isTetLight
                          ? 'border-[#EAD8C5] bg-[#FAF3EA] text-[#6B5852] hover:border-[#C81E2B]/50 hover:bg-[#F5E8D8] hover:text-[#C81E2B]'
                          : isTetDark
                            ? 'border-[#D4AF37]/25 bg-[#2A1217] text-[#B5A0A4] hover:border-[#F5C451]/55 hover:bg-[#35161D] hover:text-[#F5C451]'
                            : isNoel
                              ? 'noel-btn-secondary'
                              : 'border-slate-200/80 bg-slate-50 text-slate-400 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800/80 dark:text-zinc-400 dark:hover:border-blue-500/50 dark:hover:text-blue-400'
                  }`}
                >
                  {copiedLinkKey === group.id ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
            <p
              className={`mt-0.5 truncate text-xs font-medium ${
                isTetLight
                  ? 'text-[#6B5852]'
                  : isTetDark
                    ? 'text-[#B5A0A4]'
                    : isNoelLight
                      ? 'text-[#57534E]'
                      : isNoelDark
                        ? 'text-[#9EB5AC]'
                        : 'text-slate-500 dark:text-zinc-400'
              }`}
            >
              {group.type}
            </p>
          </div>
        </div>

        {/* Bộ chọn kỳ hạn: Tinted Outlined chuẩn 5 theme + thanh trượt lò xo */}
        {group.variants.length > 1 ? (
          <SlidingSegmentBar
            ariaLabel={`Chọn thời hạn ${group.name}`}
            selectedIndex={safeIdx}
            onSelect={setSelectedIdx}
            options={group.variants.map((variant) => {
              const isLt = isLifetimeDuration(variant.duration);
              return {
                id: variant.stt,
                label: (
                  <>
                    {isLt && <Sparkles className="h-3 w-3 shrink-0" />}
                    <span className="truncate">
                      {isLt ? '∞ Vĩnh viễn' : formatDurationPill(variant.duration)}
                    </span>
                  </>
                ),
              };
            })}
            containerClassName={`ktit-seg-track mt-4 grid gap-1 ${segmentGridCols}`}
            thumbClassName={
              isCyber ? `is-brand border ${toneClasses.cyberActivePill}` : 'is-themed'
            }
            getButtonClassName={(isSelected) => {
              if (isCyber) {
                return `inline-flex min-w-0 items-center justify-center gap-1 truncate rounded-[7px] border border-transparent px-2 py-1.5 text-center text-xs font-semibold transition-colors ${
                  isSelected
                    ? BRAND_CYBER_ACTIVE_TEXT[brandTone]
                    : 'text-zinc-400 hover:text-zinc-200'
                }`;
              }
              return `ktit-seg-btn inline-flex min-w-0 items-center justify-center gap-1 truncate px-2 py-1.5 text-center text-xs${
                isSelected ? ' is-selected-text' : ''
              }`;
            }}
          />
        ) : (
          <div
            className="ktit-seg-track mt-4 grid grid-cols-1 gap-1"
            role="group"
            aria-label={`Thời hạn ${group.name}`}
          >
            <button
              type="button"
              aria-pressed="true"
              className={
                isCyber
                  ? `ktit-seg-btn-brand inline-flex min-w-0 items-center justify-center gap-1 truncate border px-2 py-1.5 text-center text-xs font-semibold ${toneClasses.cyberActivePill}`
                  : 'ktit-seg-btn is-active inline-flex min-w-0 items-center justify-center gap-1 truncate px-2 py-1.5 text-center text-xs'
              }
            >
              {activeLifetime && <Sparkles className="h-3 w-3 shrink-0" />}
              <span className="truncate">
                {activeLifetime ? '∞ Vĩnh viễn' : formatDurationPill(active.duration)}
              </span>
            </button>
          </div>
        )}

        {/* Giá tiền nổi bật + Cam kết bảo hành */}
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div
              className={`num text-2xl font-extrabold tracking-tight ${
                isTetLight
                  ? 'text-[#1F1414]'
                  : isTetDark
                    ? 'text-[#FAF5F0]'
                    : isNoelLight
                      ? 'text-[#1C1917]'
                      : isNoelDark
                        ? 'text-[#F8FAFC]'
                        : 'text-slate-950 dark:text-white'
              }`}
            >
              {animatePricing ? (
                <RollingPrice price={active.price} fallbackText={formatPriceText(active)} />
              ) : (
                formatPriceText(active)
              )}
            </div>
            {active.showSavings &&
              (() => {
                const savings = computePlanSavings(active, group.variants);
                if (!savings) return null;
                return (
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`num inline-flex items-center text-[11px] font-semibold ${
                        isTetLight
                          ? 'text-[#6B5852]'
                          : isTetDark
                            ? 'text-[#B5A0A4]'
                            : isNoelLight
                              ? 'text-[#57534E]'
                              : isNoelDark
                                ? 'text-[#9EB5AC]'
                                : 'text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {animatePricing ? (
                        <>
                          ~
                          <RollingPrice
                            price={savings.perMonth}
                            fallbackText={`${formatInt(savings.perMonth)}đ/tháng`}
                            suffix="đ/tháng"
                          />
                        </>
                      ) : (
                        `~${formatInt(savings.perMonth)}đ/tháng`
                      )}
                    </span>
                    {savings.savedPct >= 2 && (
                      <span
                        className={`num inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                          isTetLight
                            ? 'border-[#F2C9C4] bg-[#FDF0EE] text-[#C81E2B]'
                            : isTetDark
                              ? 'border-[#F5C451]/45 bg-[#D4AF37]/[0.16] text-[#F5C451]'
                              : isNoel
                                ? 'noel-badge-ok'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300'
                        }`}
                      >
                        Tiết kiệm {savings.savedPct}%
                      </span>
                    )}
                  </div>
                );
              })()}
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
                    : isTetLight
                      ? 'border-[#EED8A6] bg-[#FDF3DC] text-[#A16207]'
                      : isTetDark
                        ? 'border-[#F5C451]/45 bg-[#D4AF37]/[0.14] text-[#F5C451]'
                        : isNoel
                          ? 'noel-badge-ok'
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
          <p
            className={`mt-2.5 line-clamp-2 text-xs leading-relaxed ${
              isTetLight
                ? 'text-[#6B5852]'
                : isTetDark
                  ? 'text-[#B5A0A4]'
                  : isNoelLight
                    ? 'text-[#57534E]'
                    : isNoelDark
                      ? 'text-[#9EB5AC]'
                      : 'text-slate-500 dark:text-zinc-400'
            }`}
          >
            {active.note}
          </p>
        )}
      </div>

      {/* Hàng nút hành động: Mua qua Zalo | Tạo QR | Copy đơn (+ Gộp đơn trên Preview) */}
      <div
        className={`mt-5 space-y-2 border-t pt-4 ${
          isCyber
            ? 'border-white/10'
            : isTetLight
              ? 'border-[#EFE0D0]'
              : isTetDark
                ? 'border-[#D4AF37]/20'
                : isNoelLight
                  ? 'border-[#E8DFD3]'
                  : isNoelDark
                    ? 'border-[#A7C4B8]/20'
                    : 'border-slate-100 dark:border-gray-800'
        }`}
      >
        <div className="flex items-center gap-2">
          <a
            href={zaloUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => onCopyOrder(active)}
            className={
              isCyber
                ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.06] px-2.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-white/20 hover:bg-white/[0.12]'
                : isTetLight
                  ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#EAD8C5] bg-[#FAF3EA] px-2.5 text-xs font-bold text-[#2B1D1A] transition-colors hover:border-[#D9BFA3] hover:bg-[#F3E7D8]'
                  : isTetDark
                    ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4AF37]/25 bg-[#2A1217] px-2.5 text-xs font-semibold text-[#E7D8DB] transition-colors hover:border-[#F5C451]/45 hover:bg-[#35161D] hover:text-[#FAF5F0]'
                    : isNoel
                      ? 'noel-btn-secondary inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-bold'
                      : 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-blue-700'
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
                ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-2.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(37,99,235,0.42)] transition-all hover:from-sky-400 hover:to-blue-500 hover:shadow-[0_0_26px_rgba(56,189,248,0.52)]'
                : isTetLight
                  ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#C81E2B] px-2.5 text-xs font-bold text-white shadow-[0_4px_14px_-3px_rgba(200,30,43,0.45)] transition-colors hover:bg-[#A91622]'
                  : isTetDark
                    ? 'tet-dark-cta inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-bold'
                    : isNoel
                      ? 'noel-btn-primary inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-bold'
                      : 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200 dark:hover:border-blue-500/60 dark:hover:text-blue-400'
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
                  : isTetLight
                    ? 'border-[#EAD8C5] bg-[#FAF3EA] text-[#2B1D1A] hover:border-[#D9BFA3] hover:bg-[#F3E7D8]'
                    : isTetDark
                      ? 'border-[#D4AF37]/25 bg-[#2A1217] text-[#E7D8DB] hover:border-[#F5C451]/45 hover:bg-[#35161D]'
                      : isNoel
                        ? 'noel-btn-secondary'
                        : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300 dark:hover:border-gray-600'
            }`}
          >
            {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>

        {cartEnabled && (
          <button
            type="button"
            onClick={() => onToggleCombo(active)}
            aria-pressed={isInCombo}
            className={`inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border text-[11px] font-bold transition-all ${
              isInCombo
                ? 'border-emerald-400/70 bg-emerald-50 text-emerald-700 dark:border-emerald-500/45 dark:bg-emerald-500/15 dark:text-emerald-300'
                : isCyber
                  ? 'border-dashed border-sky-300/15 bg-sky-400/[0.03] text-slate-300/80 hover:border-sky-400/45 hover:bg-sky-500/10 hover:text-sky-200'
                  : isTetLight
                    ? 'border-[#EAD8C5] bg-[#FAF3EA] text-[#2B1D1A] hover:border-[#C81E2B]/45 hover:bg-[#F4E7D7] hover:text-[#C81E2B]'
                    : isTetDark
                      ? 'border-[#D4AF37]/25 bg-[#2A1217] text-[#E7D8DB] hover:border-[#F5C451]/45 hover:bg-[#35161D] hover:text-[#F5C451]'
                      : isNoel
                        ? 'noel-btn-cart'
                        : 'border-dashed border-slate-300 bg-slate-50/70 text-slate-600 hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-700 dark:border-gray-700 dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:border-blue-500/50 dark:hover:text-blue-300'
            }`}
          >
            {isInCombo ? (
              <>
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>Đã thêm vào giỏ ({formatDurationPill(active.duration)})</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>Thêm vào giỏ</span>
              </>
            )}
          </button>
        )}
      </div>
    </article>
  );
}

interface PricingBoardProps {
  isPreview?: boolean;
}

export default function PricingBoard({ isPreview = false }: PricingBoardProps = {}) {
  useNoIndex(isPreview);
  const { products, notice, source, syncing, lastSyncedAt, error, refresh } = useSheetProducts();
  const { siteConfig } = useRemoteConfig();
  const { theme } = useTheme();
  const isCyber = theme === 'cyber';
  const isTetLight = theme === 'tet-light';
  const isTetDark = theme === 'tet-dark';
  const isNoelLight = theme === 'noel-light';
  const isNoelDark = theme === 'noel-dark';
  const isNoel = isNoelLight || isNoelDark;
  const navigate = useNavigate();
  const { productSlug } = useParams<{ productSlug?: string }>();
  const [searchParams] = useSearchParams();

  const basePath = isPreview ? '/bang-gia-update' : '/bang-gia';

  const urlKeyword = useMemo(() => {
    if (productSlug) {
      return decodeURIComponent(productSlug).replace(/-/g, ' ').trim();
    }
    return (searchParams.get('sp') || searchParams.get('q') || '').trim();
  }, [productSlug, searchParams]);

  const [catFilter, setCatFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState(() => urlKeyword);
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [copiedStt, setCopiedStt] = useState<number | null>(null);
  const [copiedLinkKey, setCopiedLinkKey] = useState<string | null>(null);
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedSttTimerRef = useRef<number | null>(null);
  const copiedLinkTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (copiedSttTimerRef.current !== null) window.clearTimeout(copiedSttTimerRef.current);
      if (copiedLinkTimerRef.current !== null) window.clearTimeout(copiedLinkTimerRef.current);
    };
  }, []);
  const [qrState, setQrState] = useState<{
    product: DigitalProduct;
    variants: DigitalProduct[];
  } | null>(null);
  const cartEnabled = siteConfig.enablePricingCart;
  const [comboItems, setComboItems] = useState<DigitalProduct[]>([]);
  const [comboModalOpen, setComboModalOpen] = useState(false);

  const comboSttSet = useMemo(() => new Set(comboItems.map((p) => p.stt)), [comboItems]);
  const comboTotalAmount = useMemo(
    () => comboItems.reduce((sum, p) => sum + (p.price !== null && p.price > 0 ? p.price : 0), 0),
    [comboItems],
  );
  const comboContactCount = useMemo(
    () => comboItems.filter((p) => p.price === null).length,
    [comboItems],
  );

  const handleToggleCombo = (p: DigitalProduct) => {
    setComboItems((prev) => {
      const exists = prev.some((item) => item.stt === p.stt);
      if (exists) {
        return prev.filter((item) => item.stt !== p.stt);
      }
      return [...prev, p];
    });
  };

  const handleRemoveComboItem = (stt: number) => {
    setComboItems((prev) => prev.filter((item) => item.stt !== stt));
  };

  const handleCopyComboToast = () => {
    const msg = `Đã sao chép giỏ hàng (${comboItems.length} gói)`;
    setCopyToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setCopyToast((cur) => (cur === msg ? null : cur));
      toastTimerRef.current = null;
    }, 2400);
  };

  useEffect(() => {
    if (!isPreview) return;
    document.title = 'Bảng giá (Preview) – KTIT Store';
  }, [isPreview]);

  useEffect(() => {
    setQuery(urlKeyword);
    if (urlKeyword) {
      setCatFilter('all');
    }
  }, [urlKeyword]);

  const resetPreviewSlugUrl = () => {
    if (productSlug || searchParams.has('sp') || searchParams.has('q')) {
      navigate(basePath, { replace: true });
    }
  };

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: products.length };
    for (const p of products) map[p.category] = (map[p.category] ?? 0) + 1;
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qNorm = removeVietnameseTones(q).toLowerCase();
    const qCompact = qNorm.replace(/[^a-z0-9]/g, '');

    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      const catLabel = PRODUCT_CATEGORIES[p.category].label;
      const hay = `${p.stt} ${p.name} ${p.type} ${p.duration} ${p.note} ${catLabel}`.toLowerCase();
      if (hay.includes(q)) return true;
      const hayNorm = removeVietnameseTones(hay).toLowerCase();
      if (hayNorm.includes(qNorm)) return true;
      const hayCompact = hayNorm.replace(/[^a-z0-9]/g, '');
      return qCompact.length > 0 && hayCompact.includes(qCompact);
    });
  }, [products, catFilter, query]);

  const serviceCards = useMemo(() => groupProductsIntoServiceCards(filtered), [filtered]);
  const totalServiceCount = useMemo(
    () => groupProductsIntoServiceCards(products).length,
    [products],
  );
  const filterDisplayName = useMemo(() => {
    if (!urlKeyword) return '';
    if (serviceCards.length === 0) return urlKeyword;
    const uniqueNames = Array.from(new Set(serviceCards.map((c) => c.name.trim()).filter(Boolean)));
    if (uniqueNames.length === 1) return uniqueNames[0];
    const firstWords = uniqueNames[0].split(/\s+/);
    let commonLen = firstWords.length;
    for (let i = 1; i < uniqueNames.length; i++) {
      const words = uniqueNames[i].split(/\s+/);
      commonLen = Math.min(commonLen, words.length);
      for (let k = 0; k < commonLen; k++) {
        if (firstWords[k].toLowerCase() !== words[k].toLowerCase()) {
          commonLen = k;
          break;
        }
      }
    }
    if (commonLen > 0) {
      return firstWords.slice(0, commonLen).join(' ');
    }
    return urlKeyword.replace(/\b\w/g, (c) => c.toUpperCase());
  }, [urlKeyword, serviceCards]);
  const spans = useMemo(() => computeSpans(filtered), [filtered]);

  const handleCopyOrder = async (p: DigitalProduct) => {
    const relativeQr = buildQuickQrLink(p, siteConfig.vietqrMemoTemplate);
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
    if (copiedSttTimerRef.current !== null) window.clearTimeout(copiedSttTimerRef.current);
    copiedSttTimerRef.current = window.setTimeout(() => {
      setCopiedStt((cur) => (cur === p.stt ? null : cur));
      copiedSttTimerRef.current = null;
    }, 2400);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setCopyToast((cur) => (cur === msg ? null : cur));
      toastTimerRef.current = null;
    }, 2400);
  };

  const handleCopyProductLink = async (productName: string, key: string) => {
    const slug = toProductSlug(productName);
    if (!slug) return;
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${basePath}/${slug}`
        : `${basePath}/${slug}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = fullUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedLinkKey(key);
    const msg = `Đã sao chép link (${basePath}/${slug})`;
    setCopyToast(msg);
    if (copiedLinkTimerRef.current !== null) window.clearTimeout(copiedLinkTimerRef.current);
    copiedLinkTimerRef.current = window.setTimeout(() => {
      setCopiedLinkKey((cur) => (cur === key ? null : cur));
      copiedLinkTimerRef.current = null;
    }, 2200);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setCopyToast((cur) => (cur === msg ? null : cur));
      toastTimerRef.current = null;
    }, 2400);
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
    <div className={`relative space-y-6 ${cartEnabled && comboItems.length > 0 ? 'pb-28' : ''}`}>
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
          {isPreview && (
            <div
              className={`mb-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                isTetLight
                  ? 'border border-[#F4C7CE] bg-[#FDECEF] text-[#B81D27]'
                  : isTetDark
                    ? 'border border-[#D4AF37]/35 bg-[#2A1217] text-[#F5C451]'
                    : isNoelLight
                      ? 'border border-[#BBDBC7] bg-[#E8F3EC] text-[#166534]'
                      : isNoelDark
                        ? 'border border-[#A7C4B8]/35 bg-[#162C25] text-[#DCEAE4]'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              Bản duyệt trước (Preview) · Tách biệt với /bang-gia
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              className={`text-2xl font-extrabold tracking-tight sm:text-3xl ${
                isTetLight
                  ? 'text-[#1F1414]'
                  : isTetDark
                    ? 'text-[#FAF5F0]'
                    : isNoelLight
                      ? 'text-[#1C1917]'
                      : isNoelDark
                        ? 'text-[#F8FAFC]'
                        : 'text-slate-950 dark:text-white'
              }`}
            >
              {isPreview ? 'Bảng giá (Preview)' : 'Bảng Giá Sản Phẩm Số'}
            </h1>
            <button
              type="button"
              onClick={refresh}
              disabled={syncing}
              title="Bấm để cập nhật lại giá mới nhất từ Google Sheet"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-60 ${
                isTetLight
                  ? 'border-[#F2C9C4] bg-[#FDF0EE] text-[#B81D27] hover:bg-[#FBE4E0]'
                  : isNoel
                    ? 'noel-badge-ok hover:brightness-95'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isTetLight
                    ? 'bg-[#C81E2B]'
                    : isNoelLight
                      ? 'bg-[#166534]'
                      : isNoelDark
                        ? 'bg-[#34D399]'
                        : 'bg-emerald-500'
                }`}
              />
              {source === 'live' ? 'Live Google Sheet' : 'Đang đồng bộ'}
              <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <p
            className={`mt-1.5 text-sm ${
              isTetLight
                ? 'text-[#6B5852]'
                : isTetDark
                  ? 'text-[#B5A0A4]'
                  : isNoelLight
                    ? 'text-[#57534E]'
                    : isNoelDark
                      ? 'text-[#9EB5AC]'
                      : 'text-slate-500 dark:text-zinc-400'
            }`}
          >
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
              ? 'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(37,99,235,0.42)] transition hover:from-sky-400 hover:to-blue-500 hover:shadow-[0_0_26px_rgba(56,189,248,0.52)]'
              : isTetLight
                ? 'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#C81E2B] px-4 py-2.5 text-sm font-bold text-white shadow-[0_6px_18px_-4px_rgba(200,30,43,0.45)] transition hover:bg-[#A91622]'
                : isTetDark
                  ? 'tet-dark-cta inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold'
                  : isNoel
                    ? 'noel-btn-zalo inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold'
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
            isTetLight || isTetDark
              ? 'tet-notice-banner flex items-start gap-2.5 rounded-2xl border px-5 py-3 text-xs font-medium leading-relaxed'
              : isNoelLight
                ? 'noel-notice-banner flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium leading-relaxed'
                : isNoelDark
                  ? 'noel-notice-banner noel-card-frame flex items-start gap-2.5 rounded-2xl border px-5 py-3 text-xs font-medium leading-relaxed'
                  : isCyber
                    ? 'flex items-start gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs font-medium leading-relaxed text-amber-200 backdrop-blur-md'
                    : 'flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-xs font-medium leading-relaxed text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200'
          }
        >
          <Megaphone
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              isTetLight
                ? 'text-[#B45309]'
                : isTetDark
                  ? 'text-[#F5C451]'
                  : isNoel
                    ? 'noel-notice-icon'
                    : 'text-amber-600 dark:text-amber-400'
            }`}
          />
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
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) {
                  resetPreviewSlugUrl();
                }
              }}
              placeholder="Tìm kiếm sản phẩm, dịch vụ... (VD: YouTube, Netflix, ChatGPT)"
              className={
                isCyber
                  ? 'w-full rounded-xl border border-sky-300/15 bg-slate-900/75 py-2.5 pl-10 pr-9 text-sm text-slate-100 transition placeholder:text-slate-400 focus:border-sky-400/60 focus:outline-none focus:ring-2 focus:ring-sky-500/25'
                  : isTetLight
                    ? 'w-full rounded-xl border border-[#EAD8C5] bg-[#FAF3EA] py-2.5 pl-10 pr-9 text-sm text-[#1F1414] transition placeholder:text-[#9A8073] focus:border-[#C81E2B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/15'
                    : isTetDark
                      ? 'w-full rounded-xl border border-[#D4AF37]/25 bg-[#210D11] py-2.5 pl-10 pr-9 text-sm text-[#FAF5F0] transition placeholder:text-[#9A8085] focus:border-[#F5C451]/60 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20'
                      : isNoelLight
                        ? 'w-full rounded-xl border border-[#E2D6C8] bg-white py-2.5 pl-10 pr-9 text-sm text-[#1C1917] transition placeholder:text-[#8A817A] focus:border-[#166534] focus:outline-none focus:ring-2 focus:ring-[#166534]/15'
                        : isNoelDark
                          ? 'w-full rounded-xl border border-[#A7C4B8]/28 bg-[#12241E] py-2.5 pl-10 pr-9 text-sm text-[#F8FAFC] transition placeholder:text-[#7A948A] focus:border-[#A7C4B8]/65 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20'
                          : 'w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-gray-800 dark:bg-gray-900 dark:text-white'
              }
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  resetPreviewSlugUrl();
                }}
                aria-label="Xóa từ khóa"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Chuyển đổi: Thẻ dịch vụ | Xem dạng bảng */}
          <SlidingTrack
            activeIndex={viewMode === 'cards' ? 0 : 1}
            role="radiogroup"
            ariaLabel="Chế độ hiển thị bảng giá"
            className="ktit-seg-track inline-flex gap-1 self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`ktit-seg-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs${
                viewMode === 'cards' ? ' is-active' : ''
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Thẻ dịch vụ
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`ktit-seg-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs${
                viewMode === 'table' ? ' is-active' : ''
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Xem dạng bảng
            </button>
          </SlidingTrack>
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
                      ? 'border-sky-400/60 bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-[0_0_16px_-3px_rgba(37,99,235,0.65)]'
                      : isTetLight
                        ? 'border-[#C81E2B] bg-[#C81E2B] text-white shadow-sm'
                        : isTetDark
                          ? 'tet-dark-cta'
                          : isNoel
                            ? 'noel-chip-active'
                            : 'border-slate-900 bg-slate-900 text-white shadow-sm dark:border-blue-500 dark:bg-blue-600 dark:text-white'
                    : isCyber
                      ? 'border-sky-300/15 bg-slate-900/60 text-slate-300 hover:border-sky-400/35 hover:bg-slate-800/75 hover:text-white'
                      : isTetLight
                        ? 'border-[#EAD8C5] bg-[#FAF3EA] text-[#2B1D1A] hover:border-[#D9BFA3] hover:bg-[#F3E7D8]'
                        : isTetDark
                          ? 'border-[#D4AF37]/22 bg-[#210D11] text-[#D8C7CA] hover:border-[#F5C451]/45 hover:text-[#FAF5F0]'
                          : isNoel
                            ? 'noel-chip'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-gray-800 dark:bg-gray-900 dark:text-slate-300 dark:hover:border-gray-700'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`num rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : isCyber
                        ? 'bg-sky-400/10 text-slate-400'
                        : isTetLight
                          ? 'bg-[#EFE2D1] text-[#7B6256]'
                          : isTetDark
                            ? 'bg-white/10 text-[#B5A0A4]'
                            : isNoelLight
                              ? 'bg-[#E8DFD3] text-[#57534E]'
                              : isNoelDark
                                ? 'bg-white/10 text-[#9EB5AC]'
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
      {urlKeyword && filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-sky-50/80 px-3.5 py-2 text-xs font-semibold text-sky-800 dark:border-cyan-500/25 dark:bg-cyan-500/10 dark:text-cyan-200">
          <span>
            Đang lọc: <strong className="font-bold">{filterDisplayName}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              resetPreviewSlugUrl();
            }}
            className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-sky-700 shadow-sm transition hover:bg-sky-100 dark:bg-white/10 dark:text-cyan-100 dark:hover:bg-white/20"
          >
            Tất cả dịch vụ ({totalServiceCount})
          </button>
        </div>
      )}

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
              resetPreviewSlugUrl();
            }}
            className={
              isCyber
                ? 'mt-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgba(37,99,235,0.4)]'
                : 'mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600'
            }
          >
            Tất cả dịch vụ ({totalServiceCount})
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
              copiedLinkKey={copiedLinkKey}
              comboSttSet={comboSttSet}
              theme={theme}
              cartEnabled={cartEnabled}
              animatePricing
              onCopyOrder={handleCopyOrder}
              onCopyProductLink={handleCopyProductLink}
              onToggleCombo={handleToggleCombo}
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
              : isTetLight
                ? 'overflow-hidden rounded-2xl border border-[#EFE0D0] bg-white shadow-sm'
                : isTetDark
                  ? 'tet-pricing-card overflow-hidden rounded-2xl border'
                  : isNoelLight
                    ? 'noel-card overflow-hidden rounded-2xl border'
                    : isNoelDark
                      ? 'noel-card noel-card-frame rounded-2xl border'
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
                                ? 'grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-[0_0_12px_rgba(37,99,235,0.42)] transition hover:from-sky-400 hover:to-blue-500'
                                : isTetLight
                                  ? 'grid h-7 w-7 place-items-center rounded-lg bg-[#C81E2B] text-white transition hover:bg-[#A91622]'
                                  : isTetDark
                                    ? 'tet-dark-cta grid h-7 w-7 place-items-center rounded-lg'
                                    : isNoel
                                      ? 'noel-btn-primary grid h-7 w-7 place-items-center rounded-lg'
                                      : 'grid h-7 w-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200'
                            }
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </button>
                          {cartEnabled && (
                            <button
                              type="button"
                              onClick={() => handleToggleCombo(p)}
                              title={
                                comboSttSet.has(p.stt)
                                  ? `Bỏ ${p.name} khỏi giỏ hàng`
                                  : `Thêm ${p.name} vào giỏ hàng`
                              }
                              aria-pressed={comboSttSet.has(p.stt)}
                              className={`grid h-7 w-7 place-items-center rounded-lg border transition ${
                                comboSttSet.has(p.stt)
                                  ? 'border-emerald-400 bg-emerald-50 text-emerald-600 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white/[0.12]'
                              }`}
                            >
                              {comboSttSet.has(p.stt) ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyProductLink(p.name, `row-${p.stt}`)}
                            title={`Copy link gửi riêng dịch vụ ${p.name}`}
                            className={`grid h-7 w-7 place-items-center rounded-lg border transition ${
                              copiedLinkKey === `row-${p.stt}`
                                ? 'border-emerald-400 bg-emerald-50 text-emerald-600 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white/[0.12]'
                            }`}
                          >
                            {copiedLinkKey === `row-${p.stt}` ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Link2 className="h-3.5 w-3.5" />
                            )}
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

      {/* ==================== THANH ĐƠN GỘP COMBO NỔI DƯỚI ĐÁY (PREVIEW) ==================== */}
      {cartEnabled && comboItems.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <div
            className={`pointer-events-auto mx-auto max-w-4xl rounded-2xl border p-3 shadow-2xl backdrop-blur-xl ${
              isCyber
                ? 'border-sky-400/35 bg-[#081022]/92 text-white shadow-[0_12px_40px_-10px_rgba(37,99,235,0.45)]'
                : isTetLight
                  ? 'border-[#E6CEB2] bg-[#FFFDF9]/95 text-[#1F1414] shadow-[0_12px_36px_-10px_rgba(120,50,30,0.22)]'
                  : isTetDark
                    ? 'border-[#D4AF37]/40 bg-[#210D11]/95 text-[#FAF5F0] shadow-[0_12px_40px_-10px_rgba(0,0,0,0.85)]'
                    : isNoelLight
                      ? 'border-[#E2D6C8] bg-[#FFFDFA]/95 text-[#1C1917] shadow-[0_12px_36px_-10px_rgba(87,60,30,0.2)]'
                      : isNoelDark
                        ? 'border-[#A7C4B8]/40 bg-[#12241E]/95 text-[#F8FAFC] shadow-[0_12px_40px_-10px_rgba(0,0,0,0.8)]'
                        : 'border-slate-200/90 bg-white/95 text-slate-900 shadow-[0_12px_36px_-10px_rgba(15,23,42,0.22)] dark:border-white/15 dark:bg-zinc-900/95 dark:text-white'
            }`}
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              {/* Tóm tắt số gói + tổng tiền + chips */}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      isCyber
                        ? 'bg-sky-500/20 text-sky-200'
                        : isTetLight
                          ? 'bg-[#FDF0EE] text-[#C81E2B]'
                          : isTetDark
                            ? 'bg-[#D4AF37]/20 text-[#F5C451]'
                            : isNoel
                              ? 'noel-badge-ok border'
                              : 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300'
                    }`}
                  >
                    <ShoppingBag className="h-3 w-3" />
                    Giỏ hàng · {comboItems.length} gói
                  </span>
                  <span className="num text-base font-extrabold text-red-600 dark:text-rose-400">
                    {comboTotalAmount > 0 ? `${formatInt(comboTotalAmount)} đ` : 'Liên hệ'}
                  </span>
                  {comboContactCount > 0 && (
                    <span className="text-[11px] font-medium text-amber-600 dark:text-amber-300">
                      (+{comboContactCount} gói liên hệ)
                    </span>
                  )}
                </div>

                {/* Dải chip các gói đã chọn (cuộn ngang mượt) */}
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                  {comboItems.map((item) => (
                    <span
                      key={item.stt}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                        isCyber
                          ? 'border-white/10 bg-white/[0.06] text-zinc-200'
                          : 'border-slate-200 bg-slate-100/90 text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200'
                      }`}
                    >
                      <span className="max-w-[140px] truncate">{item.name}</span>
                      <span className="text-[10px] opacity-70">
                        · {formatDurationPill(item.duration)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveComboItem(item.stt)}
                        aria-label={`Bỏ ${item.name}`}
                        className="ml-0.5 rounded p-0.5 opacity-60 transition hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/15"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Nút xóa & nút Thanh toán Combo */}
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setComboItems([])}
                  title="Xóa tất cả gói trong giỏ hàng"
                  className={`inline-flex h-10 items-center justify-center gap-1 rounded-xl border px-3 text-xs font-bold transition ${
                    isCyber
                      ? 'border-white/10 bg-white/[0.04] text-zinc-400 hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-300'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400 dark:hover:text-rose-400'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="sm:hidden">Xóa</span>
                </button>

                <button
                  type="button"
                  onClick={() => setComboModalOpen(true)}
                  className={
                    isCyber
                      ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-[0_0_20px_rgba(37,99,235,0.45)] transition hover:from-sky-400 hover:to-blue-500 sm:flex-none'
                      : isTetLight
                        ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C81E2B] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#A91622] sm:flex-none'
                        : isTetDark
                          ? 'tet-dark-cta inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold sm:flex-none'
                          : isNoel
                            ? 'noel-btn-primary inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold sm:flex-none'
                            : 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 sm:flex-none'
                  }
                >
                  <QrCode className="h-4 w-4 shrink-0" />
                  <span>Thanh toán</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {qrState && (
        <PricingQrModal
          product={qrState.product}
          variants={qrState.variants}
          zaloUrl={siteConfig.contacts.zaloUrl}
          memoTemplate={siteConfig.vietqrMemoTemplate}
          isCyber={isCyber}
          showSavings
          animatePricing
          onCopyOrder={handleCopyOrder}
          onClose={() => setQrState(null)}
        />
      )}

      {cartEnabled && comboModalOpen && comboItems.length > 0 && (
        <ComboQrModal
          items={comboItems}
          zaloUrl={siteConfig.contacts.zaloUrl}
          comboCopyTemplate={siteConfig.comboOrderCopyTemplate}
          comboMemoTemplate={siteConfig.comboVietqrMemoTemplate}
          isCyber={isCyber}
          onRemoveItem={handleRemoveComboItem}
          onCopyComboOrder={handleCopyComboToast}
          onClose={() => setComboModalOpen(false)}
        />
      )}
    </div>
  );
}
