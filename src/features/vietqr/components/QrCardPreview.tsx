import { Check, Copy, Download, Link2, QrCode, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Card } from '../../../components/ui/Card';
import { SegmentedControl } from '../../../components/ui/SegmentedControl';
import { copyTextWithFallback } from '../../../lib/clipboard';
import type { BankInfo } from '../data/banks';
import { renderQrCardToCanvas, type QrTemplate } from '../lib/renderQrCard';

interface Props {
  payload: string;
  bank: BankInfo;
  accountNo: string;
  accountName: string;
  amount: number;
  memo: string;
  template: QrTemplate;
  showBranding: boolean;
  onChangeTemplate: (t: QrTemplate) => void;
  onToggleBranding: () => void;
  shareUrl: string;
}

export function QrCardPreview({
  payload,
  bank,
  accountNo,
  accountName,
  amount,
  memo,
  template,
  showBranding,
  onChangeTemplate,
  onToggleBranding,
  shareUrl,
}: Props) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [canvasRef, setCanvasRef] = useState<HTMLCanvasElement | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
      toastTimerRef.current = null;
    }, 2500);
  };

  useEffect(() => {
    let cancelled = false;
    if (!payload) {
      setDataUrl('');
      setCanvasRef(null);
      return;
    }

    renderQrCardToCanvas({
      payload,
      bank,
      accountNo,
      accountName,
      amount,
      memo,
      template,
      showBranding,
    })
      .then((c) => {
        if (cancelled) return;
        setCanvasRef(c);
        setDims({ w: c.width, h: c.height });
        setDataUrl(c.toDataURL('image/png'));
      })
      .catch(() => {
        if (!cancelled) {
          setDataUrl('');
          setCanvasRef(null);
          setDims(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [payload, bank, accountNo, accountName, amount, memo, template, showBranding]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    const amtPart = amount > 0 ? `_${amount}` : '';
    a.download = `VietQR_${bank.code}_${accountNo}${amtPart}.png`;
    a.click();
    showToast('Đã tải ảnh VietQR xuống máy!');
  };

  const handleCopyImage = async () => {
    if (!canvasRef) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvasRef.toBlob(resolve, 'image/png'));
      if (!blob || typeof ClipboardItem === 'undefined') {
        showToast('Trình duyệt chưa hỗ trợ copy ảnh — bạn hãy bấm Tải PNG nhé!');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('Đã sao chép ảnh QR — Ctrl+V để dán thẳng vào Zalo/Messenger!');
    } catch {
      showToast('Không thể copy ảnh tự động — hãy bấm Tải PNG hoặc nhấn giữ ảnh.');
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyTextWithFallback(shareUrl);
    showToast(ok ? 'Đã sao chép link thanh toán VietQR!' : 'Không thể sao chép link.');
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Xem trước thẻ VietQR
        </span>
        {template === 'full' && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <input
              type="checkbox"
              checked={showBranding}
              onChange={onToggleBranding}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Chữ ký KTITSTOREVN
          </label>
        )}
      </div>

      <SegmentedControl<QrTemplate>
        ariaLabel="Chọn mẫu thẻ QR"
        size="sm"
        value={template}
        onChange={onChangeTemplate}
        options={[
          { value: 'full', label: 'Thẻ Đầy Đủ' },
          { value: 'compact', label: 'Gọn nhẹ' },
          { value: 'qr-only', label: 'Chỉ mã QR' },
        ]}
      />

      {/* Khung ảnh xem trước */}
      <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-slate-100 via-blue-50/50 to-amber-50/40 p-4 dark:from-gray-800/80 dark:via-gray-800/60 dark:to-gray-900">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`Mã VietQR ${bank.shortName} ${accountNo}`}
            className="max-h-[500px] w-full max-w-[330px] rounded-2xl shadow-lg shadow-slate-900/10 ring-1 ring-slate-200/80"
          />
        ) : (
          <div className="text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white text-slate-300 shadow-sm dark:bg-gray-800 dark:text-gray-600">
              <QrCode className="h-8 w-8" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">Nhập số tài khoản để tạo mã QR</p>
            <p className="mt-1 text-xs text-slate-400">Mã VietQR chuẩn NAPAS 247 sẽ hiển thị tức thì tại đây.</p>
          </div>
        )}
      </div>

      {/* Bộ nút xuất & chia sẻ */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleDownload}
          disabled={!dataUrl}
          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-3 py-3 text-xs font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 sm:gap-2 sm:px-4 sm:text-sm"
        >
          <Download className="h-4 w-4 shrink-0" /> Tải ảnh PNG
        </button>
        <button
          type="button"
          onClick={handleCopyImage}
          disabled={!dataUrl}
          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-semibold text-slate-700 transition-all hover:border-blue-300 hover:text-blue-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200 dark:hover:border-blue-500/60 sm:gap-2 sm:px-4 sm:text-sm"
        >
          <Copy className="h-4 w-4 shrink-0" /> Sao chép ảnh
        </button>
      </div>

      <button
        type="button"
        onClick={handleCopyLink}
        disabled={!dataUrl}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-gray-800 dark:text-slate-300 dark:hover:bg-gray-700"
      >
        <Link2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        Sao chép Link ảnh QR
      </button>

      {dataUrl && (
        <div className="space-y-1 text-center text-[11px] text-slate-400 dark:text-slate-500">
          {dims && (
            <p className="num font-medium text-slate-500 dark:text-slate-400">
              Chất lượng xuất ảnh HD: {dims.w} × {dims.h} px
            </p>
          )}
          <p className="flex items-start justify-center gap-1.5 leading-relaxed">
            <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>Quét được trên 100% app ngân hàng &amp; ví điện tử tại Việt Nam (NAPAS 247)</span>
          </p>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-2xl dark:bg-emerald-600"
        >
          <Check className="h-4 w-4 text-emerald-400 dark:text-white" />
          {toast}
        </div>
      )}
    </Card>
  );
}
