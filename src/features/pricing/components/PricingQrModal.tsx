import { Check, Copy, Download, MessageCircle, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DigitalProduct } from '../../../data/products';
import { SITE_CONFIG } from '../../../data/siteConfig';
import { useBackdropClose } from '../../../hooks/useBackdropClose';
import { copyTextWithFallback } from '../../../lib/clipboard';
import { formatInt } from '../../../lib/format';
import { BANKS, findBank } from '../../vietqr/data/banks';
import { renderQrCardToCanvas } from '../../vietqr/lib/renderQrCard';
import {
  buildVietQrPayload,
  removeVietnameseTones,
  sanitizeAccountNo,
} from '../../vietqr/lib/vietqrPayload';
import { buildSingleVietQrMemo } from '../lib/orderTemplate';
import { computePlanSavings, detectBrandVisual, formatDurationPill } from '../lib/pricingGroups';
import {
  BRAND_CYBER_ACTIVE_TEXT,
  BRAND_TONE_CLASSES,
  BrandLogo,
  getBrandTone,
} from './BrandLogo';
import { RollingPrice } from './RollingPrice';
import { SlidingSegmentBar } from './SlidingSegmentBar';

interface Props {
  product: DigitalProduct;
  variants?: DigitalProduct[];
  zaloUrl: string;
  memoTemplate?: string;
  isCyber: boolean;
  showSavings?: boolean;
  animatePricing?: boolean;
  onCopyOrder: (p: DigitalProduct) => void;
  onClose: () => void;
}

export function PricingQrModal({
  product,
  variants = [],
  zaloUrl,
  memoTemplate,
  isCyber,
  showSavings = false,
  animatePricing = true,
  onCopyOrder,
  onClose,
}: Props) {
  const [activeProduct, setActiveProduct] = useState<DigitalProduct>(product);
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'account' | 'memo' | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const backdrop = useBackdropClose(onClose);

  useEffect(() => {
    setActiveProduct(product);
  }, [product]);

  const planOptions = variants.length > 1 ? variants : [];

  const brand = useMemo(
    () => detectBrandVisual(activeProduct.name, activeProduct.category),
    [activeProduct.category, activeProduct.name],
  );
  const brandTone = getBrandTone(brand.kind);
  const tone = BRAND_TONE_CLASSES[brandTone];
  const savings = useMemo(
    () => (showSavings && activeProduct.showSavings ? computePlanSavings(activeProduct, variants) : null),
    [activeProduct, showSavings, variants],
  );

  const qrInfo = useMemo(() => {
    const bank = findBank(SITE_CONFIG.payment.bankCode) ?? BANKS[0];
    const accountNo = sanitizeAccountNo(SITE_CONFIG.payment.accountNo);
    const accountName = removeVietnameseTones(SITE_CONFIG.payment.accountName).toUpperCase().trim();
    const amount = activeProduct.price !== null && activeProduct.price > 0 ? activeProduct.price : 0;
    const memo = buildSingleVietQrMemo(activeProduct, memoTemplate);
    const payload = buildVietQrPayload({
      bankBin: bank.bin,
      accountNo,
      amount,
      memo,
    });
    return { bank, accountNo, accountName, amount, memo, payload };
  }, [activeProduct, memoTemplate]);

  // Khóa cuộn trang nền & đóng bằng phím Esc
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  // Dọn timer copy khi unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Vẽ thẻ VietQR độ phân giải cao bằng renderQrCardToCanvas
  useEffect(() => {
    let cancelled = false;
    setDataUrl('');
    if (!qrInfo.payload) return;

    renderQrCardToCanvas({
      payload: qrInfo.payload,
      bank: qrInfo.bank,
      accountNo: qrInfo.accountNo,
      accountName: qrInfo.accountName,
      amount: qrInfo.amount,
      memo: qrInfo.memo,
      template: 'full',
      showBranding: true,
    }).then((canvas) => {
      if (!cancelled) {
        setDataUrl(canvas.toDataURL('image/png'));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [qrInfo]);

  const handleCopy = async (text: string, field: 'account' | 'memo') => {
    await copyTextWithFallback(text);
    setCopiedField(field);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedField(null);
      copyTimerRef.current = null;
    }, 1800);
  };

  const handleDownloadPng = () => {
    if (!dataUrl) return;
    const safeName = removeVietnameseTones(activeProduct.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `VietQR-KTIT-${activeProduct.stt}${safeName ? `-${safeName}` : ''}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={`Mã VietQR thanh toán ${activeProduct.name}`}
    >
      <div
        className={`cyber-panel flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl dark:bg-zinc-900 ${
          isCyber ? tone.cyberLifetimeCard : tone.lightLifetimeCard
        }`}
      >
        {/* Dải màu thương hiệu mảnh trên cùng */}
        <div className={`h-1 w-full shrink-0 bg-gradient-to-r ${brand.bgGradient}`} />

        {/* Header Modal */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-200/80 px-4 py-3 dark:border-white/10">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandLogo brand={brand} isCyber={isCyber} />
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                {activeProduct.name}
              </h3>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                {activeProduct.duration && (
                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                    {activeProduct.duration}
                  </span>
                )}
                <span className="num font-extrabold text-red-600 dark:text-rose-400">
                  {animatePricing ? (
                    <RollingPrice
                      price={activeProduct.price}
                      fallbackText={
                        activeProduct.price !== null ? `${formatInt(activeProduct.price)} đ` : 'Liên hệ'
                      }
                    />
                  ) : activeProduct.price !== null ? (
                    `${formatInt(activeProduct.price)} đ`
                  ) : (
                    'Liên hệ'
                  )}
                </span>
                {savings && (
                  <>
                    <span className="num text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                      (~{formatInt(savings.perMonth)}đ/th)
                    </span>
                    {savings.savedPct >= 2 && (
                      <span className="num rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                        -{savings.savedPct}%
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nội dung giữa: Đổi nhanh kỳ hạn (nếu có nhiều gói) + Ảnh thẻ VietQR + Thông tin CK */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {planOptions.length > 1 && (
            <SlidingSegmentBar
              ariaLabel={`Đổi nhanh kỳ hạn ${activeProduct.name}`}
              selectedIndex={Math.max(
                0,
                planOptions.findIndex((item) => item.stt === activeProduct.stt),
              )}
              onSelect={(idx) => {
                const chosen = planOptions[idx];
                if (chosen) setActiveProduct(chosen);
              }}
              options={planOptions.map((item) => ({
                id: item.stt,
                label: formatDurationPill(item.duration) || item.type || `#${item.stt}`,
              }))}
              containerClassName="ktit-seg-track no-scrollbar flex gap-1 overflow-x-auto"
              thumbClassName={
                isCyber ? `is-brand border ${tone.cyberActivePill}` : 'is-themed'
              }
              getButtonClassName={(selected) =>
                isCyber
                  ? `inline-flex flex-1 shrink-0 items-center justify-center whitespace-nowrap rounded-[7px] border border-transparent px-2.5 py-2 text-xs font-semibold transition-colors ${
                      selected
                        ? BRAND_CYBER_ACTIVE_TEXT[brandTone]
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`
                  : `ktit-seg-btn inline-flex flex-1 shrink-0 items-center justify-center whitespace-nowrap px-2.5 py-2 text-xs${
                      selected ? ' is-selected-text' : ''
                    }`
              }
            />
          )}
          {/* Khung ảnh thẻ VietQR */}
          <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-100/80 p-3 dark:border-white/10 dark:bg-black/40">
            {dataUrl ? (
              <img
                src={dataUrl}
                alt={`VietQR ${qrInfo.bank.shortName} ${qrInfo.accountNo}`}
                className="max-h-[44dvh] w-auto max-w-full rounded-xl object-contain shadow-lg sm:max-h-[48dvh]"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-blue-500 dark:border-white/20 dark:border-t-cyan-400" />
                <span>Đang tạo mã VietQR...</span>
              </div>
            )}
          </div>

          {/* Thông tin chuyển khoản + nút Copy STK / Copy nội dung CK */}
          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/90 p-3 text-xs dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  Số tài khoản ({qrInfo.bank.shortName})
                </p>
                <p className="num truncate font-mono text-xs font-bold text-slate-900 dark:text-white">
                  {qrInfo.accountNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(qrInfo.accountNo, 'account')}
                className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  copiedField === 'account'
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300'
                }`}
              >
                {copiedField === 'account' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Đã copy
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy STK
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2 dark:border-white/10">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  Nội dung chuyển khoản
                </p>
                <p className="truncate font-mono text-xs font-bold text-slate-900 dark:text-white">
                  {qrInfo.memo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(qrInfo.memo, 'memo')}
                className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  copiedField === 'memo'
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300'
                }`}
              >
                {copiedField === 'memo' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Đã copy
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy nội dung CK
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Footer 2 nút hành động chính ghim ở đáy */}
        <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t border-slate-200/80 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/95">
          <button
            type="button"
            disabled={!dataUrl}
            onClick={handleDownloadPng}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Tải ảnh QR (.png)</span>
          </button>

          <a
            href={zaloUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => onCopyOrder(activeProduct)}
            title="Tự động sao chép nội dung đơn và mở Zalo KTIT Store"
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r px-3 text-xs font-bold text-white shadow-sm transition hover:brightness-110 ${brand.bgGradient}`}
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span>Gửi bill qua Zalo</span>
          </a>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
