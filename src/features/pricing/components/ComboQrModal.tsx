import { Check, Copy, Download, MessageCircle, ShoppingBag, Trash2, X } from 'lucide-react';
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
import { buildComboMemo, formatComboOrderCopyText } from '../lib/orderTemplate';
import { formatDurationPill } from '../lib/pricingGroups';

interface Props {
  items: DigitalProduct[];
  zaloUrl: string;
  comboCopyTemplate?: string;
  comboMemoTemplate?: string;
  isCyber: boolean;
  onRemoveItem: (stt: number) => void;
  onCopyComboOrder: (text: string) => void;
  onClose: () => void;
}

export function ComboQrModal({
  items,
  zaloUrl,
  comboCopyTemplate,
  comboMemoTemplate,
  isCyber,
  onRemoveItem,
  onCopyComboOrder,
  onClose,
}: Props) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'account' | 'memo' | 'order' | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const backdrop = useBackdropClose(onClose);

  const totalAmount = useMemo(
    () => items.reduce((sum, p) => sum + (p.price !== null && p.price > 0 ? p.price : 0), 0),
    [items],
  );
  const contactCount = useMemo(
    () => items.filter((p) => p.price === null).length,
    [items],
  );

  const qrInfo = useMemo(() => {
    const bank = findBank(SITE_CONFIG.payment.bankCode) ?? BANKS[0];
    const accountNo = sanitizeAccountNo(SITE_CONFIG.payment.accountNo);
    const accountName = removeVietnameseTones(SITE_CONFIG.payment.accountName).toUpperCase().trim();
    const memo = buildComboMemo(items, comboMemoTemplate);
    const payload = buildVietQrPayload({
      bankBin: bank.bin,
      accountNo,
      amount: totalAmount,
      memo,
    });
    return { bank, accountNo, accountName, amount: totalAmount, memo, payload };
  }, [items, totalAmount, comboMemoTemplate]);

  const comboOrderText = useMemo(
    () =>
      formatComboOrderCopyText(comboCopyTemplate, items, {
        shopName: SITE_CONFIG.name,
        memo: qrInfo.memo,
      }),
    [comboCopyTemplate, items, qrInfo.memo],
  );

  // Tự đóng nếu người dùng xóa hết sản phẩm trong modal
  useEffect(() => {
    if (items.length === 0) {
      onClose();
    }
  }, [items.length, onClose]);

  // Khóa cuộn trang nền & đóng bằng Esc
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

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setDataUrl('');
    if (!qrInfo.payload || items.length === 0) return;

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
  }, [qrInfo, items.length]);

  const handleCopy = async (text: string, field: 'account' | 'memo' | 'order') => {
    await copyTextWithFallback(text);
    setCopiedField(field);
    if (field === 'order') {
      onCopyComboOrder(text);
    }
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedField(null);
      copyTimerRef.current = null;
    }, 1800);
  };

  const handleDownloadPng = () => {
    if (!dataUrl) return;
    const ids = items.map((i) => i.stt).join('-');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `VietQR-KTIT-Combo-${ids}.png`;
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
      aria-label="Thanh toán giỏ hàng"
    >
      <div
        className={`cyber-panel flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl dark:bg-zinc-900 ${
          isCyber
            ? 'border-sky-400/40 shadow-[0_0_36px_-8px_rgba(37,99,235,0.48)]'
            : 'border-slate-200 dark:border-white/15'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dải màu thương hiệu KTIT trên cùng */}
        <div
          className={`h-1 w-full shrink-0 bg-gradient-to-r ${
            isCyber ? 'from-sky-400 via-blue-500 to-indigo-500' : 'from-blue-600 via-indigo-500 to-cyan-500'
          }`}
        />

        {/* Header Modal */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-200/80 px-4 py-3 dark:border-white/10">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                isCyber
                  ? 'border border-sky-400/35 bg-sky-500/15 text-sky-300'
                  : 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
              }`}
            >
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                Giỏ hàng · {items.length} gói
              </h3>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="num text-xs font-extrabold text-red-600 dark:text-rose-400">
                  {totalAmount > 0 ? `${formatInt(totalAmount)} đ` : 'Liên hệ'}
                </span>
                {contactCount > 0 && (
                  <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                    +{contactCount} gói báo giá riêng
                  </span>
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

        {/* Nội dung giữa */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {/* Danh sách gói trong đơn gộp */}
          <div className="space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-white/10 dark:bg-white/[0.03]">
            {items.map((item) => (
              <div
                key={item.stt}
                className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-sm dark:bg-white/[0.04] dark:shadow-none"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-slate-900 dark:text-white">
                    {item.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                    {formatDurationPill(item.duration)} · {item.type}
                  </p>
                </div>
                <span className="num shrink-0 font-extrabold text-slate-800 dark:text-cyan-300">
                  {item.price !== null ? `${formatInt(item.price)}đ` : 'Liên hệ'}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.stt)}
                  title={`Bỏ ${item.name} khỏi giỏ hàng`}
                  aria-label={`Bỏ ${item.name}`}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Khung ảnh thẻ VietQR tổng */}
          <div className="flex min-h-[250px] items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-100/80 p-3 dark:border-white/10 dark:bg-black/40">
            {dataUrl ? (
              <img
                src={dataUrl}
                alt={`VietQR đơn gộp ${items.length} gói`}
                className="max-h-[40dvh] w-auto max-w-full rounded-xl object-contain shadow-lg sm:max-h-[44dvh]"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-blue-500 dark:border-white/20 dark:border-t-cyan-400" />
                <span>Đang tạo mã VietQR tổng...</span>
              </div>
            )}
          </div>

          {/* Thông tin CK + Copy nhanh */}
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

        {/* Footer nút hành động ghim ở đáy */}
        <div className="flex shrink-0 items-center gap-2 border-t border-slate-200/80 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/95">
          <button
            type="button"
            disabled={!dataUrl}
            onClick={handleDownloadPng}
            title="Tải ảnh mã VietQR thanh toán"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Tải QR</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy(comboOrderText, 'order')}
            className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
              copiedField === 'order'
                ? 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300'
            }`}
          >
            {copiedField === 'order' ? (
              <>
                <Check className="h-4 w-4 shrink-0" />
                <span>Đã copy đơn</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" />
                <span>Copy đơn tổng</span>
              </>
            )}
          </button>

          <a
            href={zaloUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => void handleCopy(comboOrderText, 'order')}
            className={
              isCyber
                ? 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3 text-xs font-semibold text-white shadow-[0_0_18px_rgba(37,99,235,0.42)] transition hover:from-sky-400 hover:to-blue-500'
                : 'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700'
            }
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span>Gửi bill Zalo</span>
          </a>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
