import {
  AlertTriangle,
  ArrowRight,
  Check,
  Contact,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  Globe,
  MessageSquare,
  Palette,
  QrCode,
  Sparkles,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { SlidingTrack } from '../../components/ui/SlidingTrack';
import { Link } from 'react-router-dom';
import { Card, FieldLabel } from '../../components/ui/Card';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import {
  buildEmailPayload,
  buildPhonePayload,
  buildVCardPayload,
  buildWifiPayload,
  evaluateQrContrast,
  normalizeUrl,
  type WifiEncryption,
} from './lib/qrPayloads';
import {
  PRESET_LOGOS,
  PRESET_LOGO_MAP,
  renderUniversalQrCanvas,
  renderUniversalQrSvg,
  type ErrorCorrection,
  type PresetLogoId,
  type QrCardMode,
  type QrExportSize,
} from './lib/renderUniversalQr';

type QrTab = 'wifi' | 'url' | 'vcard' | 'contact';
type ContactSubMode = 'text' | 'tel' | 'mailto';

const COLOR_PRESETS = [
  { id: 'classic', label: 'Đen cổ điển', fg: '#0F172A', bg: '#FFFFFF' },
  { id: 'ktit', label: 'Xanh KTIT', fg: '#1D4ED8', bg: '#FFFFFF' },
  { id: 'zalo', label: 'Xanh Zalo', fg: '#0068FF', bg: '#FFFFFF' },
  { id: 'youtube', label: 'Đỏ YouTube', fg: '#DC2626', bg: '#FFFFFF' },
  { id: 'violet', label: 'Tím hiện đại', fg: '#6D28D9', bg: '#FFFFFF' },
  { id: 'emerald', label: 'Xanh lá', fg: '#047857', bg: '#FFFFFF' },
] as const;

const SOCIAL_PLATFORMS: Array<{
  id: string;
  label: string;
  placeholder: string;
  color: string;
  logo: PresetLogoId;
  caption: string;
}> = [
  { id: 'web', label: 'Website', placeholder: 'https://ktitstore.vn', color: '#1D4ED8', logo: 'globe', caption: 'Quét truy cập Website' },
  { id: 'fb', label: 'Facebook', placeholder: 'https://facebook.com/ten-trang', color: '#1877F2', logo: 'facebook', caption: 'Theo dõi trên Facebook' },
  { id: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@username', color: '#0F172A', logo: 'tiktok', caption: 'Theo dõi kênh TikTok' },
  { id: 'zalo', label: 'Zalo', placeholder: 'https://zalo.me/0862391429', color: '#0068FF', logo: 'zalo', caption: 'Kết bạn Zalo ngay' },
  { id: 'yt', label: 'YouTube', placeholder: 'https://youtube.com/@kenh', color: '#DC2626', logo: 'youtube', caption: 'Đăng ký kênh YouTube' },
  { id: 'ig', label: 'Instagram', placeholder: 'https://instagram.com/username', color: '#C026D3', logo: 'instagram', caption: 'Follow Instagram' },
];

export default function UniversalQrStudio() {
  const [tab, setTab] = useState<QrTab>('wifi');

  // --- Tab 1: Wi-Fi ---
  const [wifiSsid, setWifiSsid] = useState('KTIT_Store_5G');
  const [wifiPass, setWifiPass] = useState('88888888');
  const [wifiEnc, setWifiEnc] = useState<WifiEncryption>('WPA');
  const [wifiHidden, setWifiHidden] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showWifiTextOnCard, setShowWifiTextOnCard] = useState(true);

  // --- Tab 2: URL / MXH ---
  const [urlText, setUrlText] = useState('https://zalo.me/0862391429');

  // --- Tab 3: vCard ---
  const [vcName, setVcName] = useState('Võ Kế Thiện');
  const [vcPhone, setVcPhone] = useState('0862391429');
  const [vcEmail, setVcEmail] = useState('');
  const [vcCompany, setVcCompany] = useState('KTIT Store');
  const [vcTitle, setVcTitle] = useState('Hỗ trợ khách hàng');
  const [vcWebsite, setVcWebsite] = useState('');
  const [vcAddress, setVcAddress] = useState('');

  // --- Tab 4: Văn bản & Liên hệ ---
  const [contactSub, setContactSub] = useState<ContactSubMode>('text');
  const [plainText, setPlainText] = useState('Xin chào! Cảm ơn bạn đã ghé thăm KTIT Store.');
  const [callPhone, setCallPhone] = useState('0862391429');
  const [mailTo, setMailTo] = useState('');
  const [mailSubject, setMailSubject] = useState('');
  const [mailBody, setMailBody] = useState('');

  // --- Tùy biến màu sắc, logo & thẻ in ---
  const [fgColor, setFgColor] = useState('#0F172A');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [bgTransparent, setBgTransparent] = useState(false);
  const [presetLogo, setPresetLogo] = useState<PresetLogoId>('wifi');
  const [customLogoDataUrl, setCustomLogoDataUrl] = useState<string | null>(null);
  const [logoScale, setLogoScale] = useState(20);
  const [errorCorrection, setErrorCorrection] = useState<ErrorCorrection>('M');
  const [cardMode, setCardMode] = useState<QrCardMode>('print-card');
  const [caption, setCaption] = useState('Quét để kết nối Wi-Fi');
  const [exportSize, setExportSize] = useState<QrExportSize>(1024);

  // Preview state
  const [previewUrl, setPreviewUrl] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
      setToast((c) => (c === msg ? null : c));
      toastTimerRef.current = null;
    }, 2400);
  };

  const payload = useMemo(() => {
    if (tab === 'wifi') {
      return buildWifiPayload({ ssid: wifiSsid, password: wifiPass, encryption: wifiEnc, hidden: wifiHidden });
    }
    if (tab === 'url') {
      return normalizeUrl(urlText);
    }
    if (tab === 'vcard') {
      return buildVCardPayload({
        fullName: vcName,
        phone: vcPhone,
        email: vcEmail,
        company: vcCompany,
        title: vcTitle,
        website: vcWebsite,
        address: vcAddress,
      });
    }
    if (contactSub === 'text') return plainText.trim();
    if (contactSub === 'tel') return buildPhonePayload(callPhone);
    return buildEmailPayload(mailTo, mailSubject, mailBody);
  }, [
    tab,
    wifiSsid,
    wifiPass,
    wifiEnc,
    wifiHidden,
    urlText,
    vcName,
    vcPhone,
    vcEmail,
    vcCompany,
    vcTitle,
    vcWebsite,
    vcAddress,
    contactSub,
    plainText,
    callPhone,
    mailTo,
    mailSubject,
    mailBody,
  ]);

  const activeLogoDataUrl = useMemo(() => {
    if (customLogoDataUrl) return customLogoDataUrl;
    if (presetLogo === 'none') return null;
    return PRESET_LOGO_MAP.get(presetLogo)?.dataUrl ?? null;
  }, [customLogoDataUrl, presetLogo]);

  const effectiveEcl: ErrorCorrection = activeLogoDataUrl ? 'H' : errorCorrection;
  const contrast = useMemo(() => evaluateQrContrast(fgColor, bgColor), [fgColor, bgColor]);

  const wifiInfoLines = useMemo(() => {
    if (tab !== 'wifi' || !showWifiTextOnCard || !wifiSsid.trim()) return [];
    const lines = [`Wi-Fi: ${wifiSsid.trim()}`];
    if (wifiEnc !== 'nopass' && wifiPass) lines.push(`Mật khẩu: ${wifiPass}`);
    else if (wifiEnc === 'nopass') lines.push('Mạng mở (Không cần mật khẩu)');
    return lines;
  }, [tab, showWifiTextOnCard, wifiSsid, wifiPass, wifiEnc]);

  const renderOpts = useMemo(
    () => ({
      payload,
      size: exportSize,
      fgColor,
      bgColor,
      bgTransparent,
      errorCorrection: effectiveEcl,
      logoDataUrl: activeLogoDataUrl,
      logoScalePercent: logoScale,
      cardMode,
      caption,
      wifiInfoLines,
    }),
    [payload, exportSize, fgColor, bgColor, bgTransparent, effectiveEcl, activeLogoDataUrl, logoScale, cardMode, caption, wifiInfoLines],
  );

  // Render preview nhanh (512px) theo thời gian thực
  useEffect(() => {
    let cancelled = false;
    if (!payload) {
      setPreviewUrl('');
      return;
    }
    renderUniversalQrCanvas({ ...renderOpts, size: 512 })
      .then((c) => {
        if (!cancelled) setPreviewUrl(c.toDataURL('image/png'));
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [payload, renderOpts]);

  const handleUploadLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomLogoDataUrl(reader.result);
        setPresetLogo('none');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownloadPng = async () => {
    if (!payload) return;
    const canvas = await renderUniversalQrCanvas(renderOpts);
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `QR_${tab}_${exportSize}px.png`;
    a.click();
    showToast(`Đã tải ảnh QR PNG (${exportSize}px)!`);
  };

  const handleDownloadSvg = async () => {
    if (!payload) return;
    const svg = await renderUniversalQrSvg(renderOpts);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `QR_${tab}_vector.svg`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải file SVG Vector sắc nét!');
  };

  const handleCopyImage = async () => {
    if (!payload) return;
    try {
      const canvas = await renderUniversalQrCanvas(renderOpts);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob || typeof ClipboardItem === 'undefined') {
        showToast('Trình duyệt không hỗ trợ copy ảnh — hãy bấm Tải PNG nhé!');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('Đã sao chép ảnh QR — dán trực tiếp vào Zalo/Messenger!');
    } catch {
      showToast('Không thể copy ảnh tự động — hãy bấm Tải PNG.');
    }
  };

  const fillSampleData = () => {
    if (tab === 'wifi') {
      setWifiSsid('KTIT_Cafe_Free');
      setWifiPass('ktit@2026');
      setWifiEnc('WPA');
      setWifiHidden(false);
      setPresetLogo('wifi');
      setCustomLogoDataUrl(null);
      setCaption('Quét để kết nối Wi-Fi');
    } else if (tab === 'url') {
      setUrlText('https://zalo.me/0862391429');
      setFgColor('#0068FF');
      setPresetLogo('zalo');
      setCustomLogoDataUrl(null);
      setCaption('Kết bạn Zalo KTIT Store');
    } else if (tab === 'vcard') {
      setVcName('Võ Kế Thiện');
      setVcPhone('0862391429');
      setVcEmail('contact@ktitstore.vn');
      setVcCompany('KTIT Store');
      setVcTitle('Founder & IT Support');
      setVcWebsite('https://ktitstore.vn');
      setVcAddress('TP. Hồ Chí Minh, Việt Nam');
      setPresetLogo('phone');
      setCustomLogoDataUrl(null);
      setCaption('Quét lưu danh bạ');
    } else {
      setContactSub('tel');
      setCallPhone('0862391429');
      setPresetLogo('phone');
      setCustomLogoDataUrl(null);
      setCaption('Quét để gọi ngay');
    }
    showToast('Đã điền dữ liệu mẫu!');
  };

  return (
    <div className="space-y-5">
      {/* Dòng dẫn ngắn gọn sang Tạo VietQR */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200">
        <span className="font-medium">
          Cần tạo mã QR chuyển khoản ngân hàng chuẩn NAPAS 247 (có sẵn số tiền &amp; nội dung)?
        </span>
        <Link
          to="/tao-ma-vietqr"
          className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline dark:text-emerald-300"
        >
          Dùng công cụ Tạo VietQR <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Cột trái: Form nhập liệu & Tùy biến */}
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <Card className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h1 className="text-base font-bold text-slate-900 dark:text-white">Tạo Mã QR Đa Năng (100% Offline)</h1>
              </div>
              <button
                type="button"
                onClick={fillSampleData}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-400"
              >
                <Sparkles className="h-3.5 w-3.5" /> Dữ liệu mẫu
              </button>
            </div>

            {/* 4 Tab loại mã QR */}
            <SlidingTrack
              activeIndex={(['wifi', 'url', 'vcard', 'contact'] as const).indexOf(tab)}
              className="ktit-seg-track grid grid-cols-2 gap-1 sm:grid-cols-4"
            >
              {(
                [
                  { id: 'wifi', label: 'Wi-Fi', icon: Wifi, defCaption: 'Quét để kết nối Wi-Fi', defLogo: 'wifi' as PresetLogoId },
                  { id: 'url', label: 'Link / MXH', icon: Globe, defCaption: 'Quét mở liên kết', defLogo: 'globe' as PresetLogoId },
                  { id: 'vcard', label: 'Danh thiếp', icon: Contact, defCaption: 'Quét lưu danh bạ', defLogo: 'phone' as PresetLogoId },
                  { id: 'contact', label: 'Văn bản', icon: MessageSquare, defCaption: 'Quét xem thông tin', defLogo: 'none' as PresetLogoId },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setCaption(item.defCaption);
                      if (!customLogoDataUrl) setPresetLogo(item.defLogo);
                    }}
                    className={`ktit-seg-btn flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs${
                      active ? ' is-active' : ''
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </SlidingTrack>

            {/* Nội dung từng Tab */}
            {tab === 'wifi' && (
              <div className="space-y-4">
                <div>
                  <FieldLabel htmlFor="qr-ssid">Tên mạng Wi-Fi (SSID)</FieldLabel>
                  <input
                    id="qr-ssid"
                    type="text"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    placeholder="VD: Nha_Tro_Tang_2"
                    className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>

                <div>
                  <FieldLabel>Loại bảo mật</FieldLabel>
                  <SegmentedControl<WifiEncryption>
                    ariaLabel="Loại bảo mật Wi-Fi"
                    size="sm"
                    value={wifiEnc}
                    onChange={setWifiEnc}
                    options={[
                      { value: 'WPA', label: 'WPA / WPA2' },
                      { value: 'WEP', label: 'WEP' },
                      { value: 'nopass', label: 'Không mật khẩu' },
                    ]}
                  />
                </div>

                {wifiEnc !== 'nopass' && (
                  <div>
                    <FieldLabel htmlFor="qr-pass" hint="Hỗ trợ ký tự đặc biệt ; : \ , &quot;">
                      Mật khẩu Wi-Fi
                    </FieldLabel>
                    <div className="relative">
                      <input
                        id="qr-pass"
                        type={showPass ? 'text' : 'password'}
                        value={wifiPass}
                        onChange={(e) => setWifiPass(e.target.value)}
                        placeholder="Nhập mật khẩu Wi-Fi..."
                        className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 text-sm font-semibold focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((s) => !s)}
                        aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={wifiHidden}
                    onChange={(e) => setWifiHidden(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Mạng ẩn (Hidden SSID)
                </label>
              </div>
            )}

            {tab === 'url' && (
              <div className="space-y-4">
                <div>
                  <FieldLabel>Chọn nhanh nền tảng (tự gợi ý màu &amp; logo)</FieldLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {SOCIAL_PLATFORMS.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          setFgColor(sp.color);
                          setPresetLogo(sp.logo);
                          setCustomLogoDataUrl(null);
                          setCaption(sp.caption);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-400 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200"
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: sp.color }} />
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor="qr-url" hint="Tự thêm https:// nếu thiếu">
                    Đường dẫn (URL)
                  </FieldLabel>
                  <input
                    id="qr-url"
                    type="text"
                    value={urlText}
                    onChange={(e) => setUrlText(e.target.value)}
                    placeholder="VD: ktitstore.vn/bang-gia"
                    className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
              </div>
            )}

            {tab === 'vcard' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="vc-name">Họ và tên (có dấu tiếng Việt)</FieldLabel>
                  <input
                    id="vc-name"
                    type="text"
                    value={vcName}
                    onChange={(e) => setVcName(e.target.value)}
                    placeholder="VD: Võ Kế Thiện"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="vc-phone">Số điện thoại</FieldLabel>
                  <input
                    id="vc-phone"
                    type="tel"
                    value={vcPhone}
                    onChange={(e) => setVcPhone(e.target.value)}
                    placeholder="0862391429"
                    className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="vc-email">Email</FieldLabel>
                  <input
                    id="vc-email"
                    type="email"
                    value={vcEmail}
                    onChange={(e) => setVcEmail(e.target.value)}
                    placeholder="ten@domain.vn"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="vc-company">Công ty / Cửa hàng</FieldLabel>
                  <input
                    id="vc-company"
                    type="text"
                    value={vcCompany}
                    onChange={(e) => setVcCompany(e.target.value)}
                    placeholder="KTIT Store"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="vc-title">Chức vụ</FieldLabel>
                  <input
                    id="vc-title"
                    type="text"
                    value={vcTitle}
                    onChange={(e) => setVcTitle(e.target.value)}
                    placeholder="Kỹ sư / Chủ shop"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="vc-web">Website</FieldLabel>
                  <input
                    id="vc-web"
                    type="text"
                    value={vcWebsite}
                    onChange={(e) => setVcWebsite(e.target.value)}
                    placeholder="ktitstore.vn"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="vc-addr">Địa chỉ</FieldLabel>
                  <input
                    id="vc-addr"
                    type="text"
                    value={vcAddress}
                    onChange={(e) => setVcAddress(e.target.value)}
                    placeholder="TP. Hồ Chí Minh"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
              </div>
            )}

            {tab === 'contact' && (
              <div className="space-y-4">
                <SegmentedControl<ContactSubMode>
                  ariaLabel="Loại nội dung liên hệ"
                  size="sm"
                  value={contactSub}
                  onChange={setContactSub}
                  options={[
                    { value: 'text', label: 'Văn bản thuần' },
                    { value: 'tel', label: 'Gọi điện (tel:)' },
                    { value: 'mailto', label: 'Gửi Email' },
                  ]}
                />

                {contactSub === 'text' && (
                  <textarea
                    rows={3}
                    value={plainText}
                    onChange={(e) => setPlainText(e.target.value)}
                    placeholder="Nhập văn bản bất kỳ..."
                    className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 p-3 text-sm focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                )}

                {contactSub === 'tel' && (
                  <input
                    type="tel"
                    value={callPhone}
                    onChange={(e) => setCallPhone(e.target.value)}
                    placeholder="Nhập số điện thoại..."
                    className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                )}

                {contactSub === 'mailto' && (
                  <div className="space-y-2.5">
                    <input
                      type="email"
                      value={mailTo}
                      onChange={(e) => setMailTo(e.target.value)}
                      placeholder="Email người nhận (VD: hotro@ktitstore.vn)"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    />
                    <input
                      type="text"
                      value={mailSubject}
                      onChange={(e) => setMailSubject(e.target.value)}
                      placeholder="Tiêu đề email (tùy chọn)"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    />
                    <textarea
                      rows={2}
                      value={mailBody}
                      onChange={(e) => setMailBody(e.target.value)}
                      placeholder="Nội dung mẫu (tùy chọn)"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    />
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Khối tùy biến màu sắc, logo & kiểu thẻ */}
          <Card className="space-y-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Palette className="h-4 w-4" /> Tùy biến màu sắc, Logo &amp; Thẻ in
            </div>

            {/* 6 bảng màu đẹp */}
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setFgColor(c.fg);
                      setBgColor(c.bg);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                      fgColor.toLowerCase() === c.fg.toLowerCase()
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full border border-black/10" style={{ background: c.fg }} />
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  Màu chấm QR
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-transparent"
                  />
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  Màu nền
                  <input
                    type="color"
                    value={bgColor}
                    disabled={bgTransparent && cardMode === 'qr-only'}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-transparent disabled:opacity-40"
                  />
                </label>
                {cardMode === 'qr-only' && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={bgTransparent}
                      onChange={(e) => setBgTransparent(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                    />
                    Nền trong suốt
                  </label>
                )}
              </div>

              {contrast.isLowContrast && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                  Độ tương phản thấp, một số điện thoại có thể khó quét mã này.
                </div>
              )}
            </div>

            {/* Chèn logo ở giữa */}
            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-gray-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Logo ở giữa mã QR</span>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp"
                    onChange={handleUploadLogo}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-400 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200"
                  >
                    <Upload className="h-3.5 w-3.5" /> Tải ảnh lên
                  </button>
                  {customLogoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setCustomLogoDataUrl(null)}
                      aria-label="Xóa logo tải lên"
                      className="rounded-lg p-1 text-red-500 hover:bg-red-50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPresetLogo('none');
                    setCustomLogoDataUrl(null);
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    !activeLogoDataUrl
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
                  }`}
                >
                  Không logo
                </button>
                {PRESET_LOGOS.map((l) => {
                  const active = !customLogoDataUrl && presetLogo === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setCustomLogoDataUrl(null);
                        setPresetLogo(l.id);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
                      }`}
                    >
                      <img src={l.dataUrl} alt="" className="h-4 w-4 rounded" />
                      {l.label}
                    </button>
                  );
                })}
              </div>

              {activeLogoDataUrl ? (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Kích thước logo an toàn ({logoScale}%)</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Mức sửa lỗi tự động: H (30%)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={25}
                    value={logoScale}
                    onChange={(e) => setLogoScale(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-blue-600 dark:bg-gray-700"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Mức sửa lỗi (Error Correction)</span>
                  <div className="flex gap-1">
                    {(['L', 'M', 'Q', 'H'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setErrorCorrection(lvl)}
                        className={`rounded-md px-2.5 py-1 font-bold ${
                          errorCorrection === lvl
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-gray-800 dark:text-slate-300'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Kiểu thẻ in */}
            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-gray-800">
              <FieldLabel>Kiểu hiển thị xuất file</FieldLabel>
              <SegmentedControl<QrCardMode>
                ariaLabel="Kiểu hiển thị thẻ QR"
                size="sm"
                value={cardMode}
                onChange={setCardMode}
                options={[
                  { value: 'qr-only', label: 'Chỉ mã QR' },
                  { value: 'print-card', label: 'Thẻ in có khung & tiêu đề' },
                ]}
              />

              {cardMode === 'print-card' && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value.slice(0, 48))}
                    placeholder="VD: Quét để kết nối Wi-Fi, Quét xem menu..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                  {tab === 'wifi' && (
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={showWifiTextOnCard}
                        onChange={(e) => setShowWifiTextOnCard(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                      />
                      Hiển thị Tên Wi-Fi &amp; Mật khẩu dạng chữ bên dưới mã QR (tiện in dán tường)
                    </label>
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Cột phải: Xem trước & Xuất file PNG/SVG/Copy */}
        <div className="min-w-0 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Xem trước mã QR
              </span>
              <div className="flex gap-1">
                {([512, 1024, 2048] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setExportSize(sz)}
                    className={`num rounded-md px-2 py-1 text-[11px] font-bold ${
                      exportSize === sz
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-500 dark:bg-gray-800 dark:text-slate-400'
                    }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>
            </div>

            <div className="flex min-h-[310px] items-center justify-center rounded-2xl bg-gradient-to-br from-slate-100 via-blue-50/40 to-slate-100 p-5 dark:from-gray-800/80 dark:via-gray-800/60 dark:to-gray-900">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Xem trước mã QR đa năng"
                  className="max-h-[420px] w-full max-w-[300px] rounded-2xl shadow-lg ring-1 ring-slate-200/80"
                />
              ) : (
                <p className="text-xs text-slate-400">Nhập nội dung bên trái để tạo mã QR tức thì.</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={!previewUrl}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-45"
              >
                <Download className="h-4 w-4" /> Tải PNG ({exportSize}px)
              </button>
              <button
                type="button"
                onClick={handleCopyImage}
                disabled={!previewUrl}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-600 disabled:opacity-45 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200"
              >
                <Copy className="h-4 w-4" /> Sao chép ảnh
              </button>
            </div>

            {cardMode === 'qr-only' && (
              <button
                type="button"
                onClick={handleDownloadSvg}
                disabled={!previewUrl}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-45 dark:bg-gray-800 dark:text-slate-200 dark:hover:bg-gray-700"
              >
                <FileCode2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Tải file SVG (Vector sắc nét cho in ấn)
              </button>
            )}
          </Card>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-2xl dark:bg-emerald-600"
        >
          <Check className="h-4 w-4 text-emerald-400 dark:text-white" />
          {toast}
        </div>
      )}
    </div>
  );
}
