import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BANKS, findBank } from '../features/vietqr/data/banks';
import { renderQrCardToCanvas, type QrTemplate } from '../features/vietqr/lib/renderQrCard';
import { buildVietQrPayload, sanitizeAccountNo } from '../features/vietqr/lib/vietqrPayload';
import { useNoIndex } from '../hooks/useNoIndex';
import { onlyDigits } from '../lib/format';

/**
 * Trang hiển thị DUY NHẤT ảnh VietQR (không có Header, Footer hay giao diện website)
 * khi truy cập bằng link dạng:
 * /tao-ma-vietqr?bank=TCB&account=8893911905&name=VO-KE-THIEN
 */
export default function StandaloneQrPage() {
  useNoIndex(true);
  const [searchParams] = useSearchParams();
  const [dataUrl, setDataUrl] = useState<string>('');

  const parsed = useMemo(() => {
    const bankParam = searchParams.get('bank') ?? '';
    const bank = findBank(bankParam) ?? BANKS[0];
    const accountNo = sanitizeAccountNo(searchParams.get('account') ?? searchParams.get('acc') ?? '');
    const rawName = (searchParams.get('name') ?? '').replace(/[-_]+/g, ' ').trim();
    const amount = Number(onlyDigits(searchParams.get('amount') ?? '').slice(0, 12) || 0);
    const memo = (searchParams.get('memo') ?? '').trim();
    const tplParam = searchParams.get('template');
    const template: QrTemplate =
      tplParam === 'compact' || tplParam === 'qr-only' || tplParam === 'full' ? tplParam : 'full';
    const showBranding = searchParams.get('brand') !== '0';
    const payload = buildVietQrPayload({ bankBin: bank.bin, accountNo, amount, memo });
    return { bank, accountNo, accountName: rawName, amount, memo, template, showBranding, payload };
  }, [searchParams]);

  useEffect(() => {
    document.title = parsed.accountName
      ? `VietQR ${parsed.bank.shortName} ${parsed.accountNo} – ${parsed.accountName}`
      : `VietQR ${parsed.bank.shortName} ${parsed.accountNo}`;
  }, [parsed.bank.shortName, parsed.accountNo, parsed.accountName]);

  useEffect(() => {
    let cancelled = false;
    if (!parsed.payload) {
      setDataUrl('');
      return;
    }
    renderQrCardToCanvas({
      payload: parsed.payload,
      bank: parsed.bank,
      accountNo: parsed.accountNo,
      accountName: parsed.accountName,
      amount: parsed.amount,
      memo: parsed.memo,
      template: parsed.template,
      showBranding: parsed.showBranding,
    }).then((canvas) => {
      if (!cancelled) setDataUrl(canvas.toDataURL('image/png'));
    });
    return () => {
      cancelled = true;
    };
  }, [parsed]);

  if (!parsed.payload) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-6 text-sm text-slate-500">
        Thông tin tài khoản VietQR không hợp lệ.
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4 dark:bg-night">
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`VietQR ${parsed.bank.shortName} ${parsed.accountNo}`}
          className="max-h-[94vh] w-auto max-w-full rounded-2xl shadow-xl"
        />
      ) : null}
    </div>
  );
}
