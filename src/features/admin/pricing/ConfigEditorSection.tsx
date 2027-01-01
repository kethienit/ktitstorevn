import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Eye,
  LayoutGrid,
  Megaphone,
  MessageSquareText,
  Palette,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  isThemeEnabled,
  isValidDefaultThemeSetting,
  useTheme,
  type DefaultThemeSetting,
  type ThemePolicyConfig,
} from '../../../hooks/useTheme';
import { TOOLS } from '../../../registry/tools';
import { SlidingSegmentBar } from '../../pricing/components/SlidingSegmentBar';
import { DefaultThemePicker } from './DefaultThemePicker';
import { FeaturesEditorPanel } from './FeaturesEditorPanel';
import {
  buildMergedFeatureRows,
  computePendingFeatureUpdates,
  type FeatureDraft,
} from './lib/featuresAdminLogic';
import {
  adminConfigBatchUpdate,
  adminConfigList,
  adminFeaturesBatchUpdate,
  adminFeaturesList,
} from './lib/pricingAdminApi';
import type { ConfigSheetItem, FeatureSheetItem, FeatureUpdatePayload } from './types';

interface Props {
  apiUrl: string;
  token: string;
  isActive?: boolean;
  readOnly?: boolean;
  refreshSeq?: number;
  onLoadingChange?: (loading: boolean) => void;
  onApiError: (err: unknown) => void;
  onToast: (msg: string) => void;
  onConfigSaved: (items?: ConfigSheetItem[]) => void;
}

const KEY_LABELS: Record<string, string> = {
  top_banner_text: 'Thông báo nổi bật đầu trang (Banner)',
  enable_pricing_cart: 'Tính năng Giỏ hàng gộp đơn trên /bang-gia',
  theme_enable_light: 'Ẩn/Hiện Theme Sáng',
  theme_enable_dark: 'Ẩn/Hiện Theme Tối',
  theme_enable_cyber: 'Ẩn/Hiện Theme Cyber',
  theme_enable_tet_2027: 'Ẩn/Hiện Bộ Theme Tết 2027 (Tết Sáng & Tết Tối)',
  theme_enable_noel_2026: 'Ẩn/Hiện Bộ Theme Giáng Sinh 2026 (Noel Sáng & Noel Tối)',
  theme_default: 'Theme mặc định khi truy cập web',
  vietqr_memo_template: 'Mẫu nội dung CK VietQR (đơn lẻ)',
  combo_vietqr_memo_template: 'Mẫu nội dung CK VietQR (Giỏ hàng / Combo)',
  order_copy_template: 'Mẫu tin nhắn Copy đơn lẻ',
  combo_order_copy_template: 'Mẫu tin nhắn Copy đơn tổng (Giỏ hàng)',
  renewal_reminder_template: 'Mẫu tin nhắn nhắc gia hạn (Admin CRM)',
  support_hours: 'Giờ làm việc hỗ trợ',
  zalo_url: 'Link Zalo',
  facebook_url: 'Link Facebook',
  messenger_url: 'Link Messenger',
  telegram_url: 'Link Telegram',
  price_list_url: 'Link ngoài cho mục Bảng giá (trống = dùng /bang-gia)',
  pricing_sheet_url: 'Link Google Sheet Bảng giá',
  admin_path: 'Đường dẫn ẩn vào Admin Panel',
  admin_user: 'Tên đăng nhập Admin',
  admin_api_url: 'URL Apps Script Web App',
  admin_idle_minutes: 'Tự đăng xuất Admin sau (phút)',
  drive_api_key: 'Google Drive API Key',
  drive_allowed_folders: 'Danh sách Folder ID Drive được phép',
};

const MULTILINE_KEYS = new Set([
  'order_copy_template',
  'combo_order_copy_template',
  'renewal_reminder_template',
]);
const BOOLEAN_KEYS = new Set([
  'enable_pricing_cart',
  'theme_enable_light',
  'theme_enable_dark',
  'theme_enable_cyber',
  'theme_enable_tet_2027',
  'theme_enable_noel_2026',
]);

function isDefaultSettingHidden(
  setting: DefaultThemeSetting,
  policy: ThemePolicyConfig,
): boolean {
  if (setting === 'system') return false;
  if (setting === 'tet-auto') return !policy.enableTet2027;
  if (setting === 'noel-auto') return !policy.enableNoel2026;
  return !isThemeEnabled(setting, policy);
}

const TEMPLATE_VARIABLES: Record<string, Array<{ token: string; hint: string }>> = {
  vietqr_memo_template: [
    { token: '{stt}', hint: 'Số thứ tự gói trên Sheet' },
    { token: '{ten}', hint: 'Tên sản phẩm' },
    { token: '{loai}', hint: 'Loại hình nâng cấp' },
    { token: '{thoi_han}', hint: 'Thời hạn gói' },
  ],
  combo_vietqr_memo_template: [
    { token: '{ds_stt}', hint: 'Danh sách mã STT các gói trong giỏ (VD: 1 12 25)' },
    { token: '{so_goi}', hint: 'Tổng số gói trong giỏ hàng' },
  ],
  order_copy_template: [
    { token: '{stt}', hint: 'Mã STT gói' },
    { token: '{ten}', hint: 'Tên sản phẩm' },
    { token: '{loai}', hint: 'Loại hình nâng cấp' },
    { token: '{thoi_han}', hint: 'Thời hạn gói' },
    { token: '{gia}', hint: 'Giá bán hiển thị' },
    { token: '{bao_hanh}', hint: 'Thời hạn bảo hành' },
    { token: '{ghi_chu}', hint: 'Ghi chú bàn giao' },
    { token: '{danh_muc}', hint: 'Danh mục sản phẩm' },
    { token: '{shop}', hint: 'Tên cửa hàng (KTIT Store)' },
    { token: '{link_qr}', hint: 'Link mở mã VietQR thanh toán' },
  ],
  combo_order_copy_template: [
    { token: '{shop}', hint: 'Tên cửa hàng (KTIT Store)' },
    { token: '{so_goi}', hint: 'Tổng số gói đã chọn' },
    { token: '{danh_sach}', hint: 'Danh sách chi tiết từng gói' },
    { token: '{tong_tien}', hint: 'Tổng số tiền đơn gộp' },
    { token: '{noi_dung_ck}', hint: 'Nội dung chuyển khoản VietQR của đơn gộp' },
  ],
  renewal_reminder_template: [
    { token: '{shop}', hint: 'Tên cửa hàng (KTIT Store)' },
    { token: '{dich_vu}', hint: 'Tên dịch vụ (YouTube / Google One / Office 365)' },
    { token: '{khach_hang}', hint: 'Email / tên tài khoản khách' },
    { token: '{trang_thai}', hint: 'Trạng thái còn X ngày / đã hết hạn' },
    { token: '{ngay_het_han}', hint: 'Ngày hết hạn (dd-mm-yyyy)' },
    { token: '{so_ngay}', hint: 'Số ngày còn lại' },
    { token: '{gia}', hint: 'Giá gia hạn tham khảo' },
    { token: '{goi}', hint: 'Thời hạn gói hiện tại' },
    { token: '{link_qr}', hint: 'Link VietQR gia hạn riêng cho khách' },
  ],
};

const GROUP_DEFS = [
  {
    id: 'store',
    title: 'Thông báo & Giỏ hàng',
    icon: Megaphone,
    keys: ['enable_pricing_cart', 'top_banner_text'],
  },
  {
    id: 'themes',
    title: 'Giao diện & Bộ Theme',
    icon: Palette,
    keys: [
      'theme_enable_light',
      'theme_enable_dark',
      'theme_enable_cyber',
      'theme_enable_tet_2027',
      'theme_enable_noel_2026',
      'theme_default',
    ],
  },
  {
    id: 'templates',
    title: 'Mẫu chuyển khoản VietQR & Tin nhắn đặt hàng',
    icon: MessageSquareText,
    keys: [
      'vietqr_memo_template',
      'combo_vietqr_memo_template',
      'order_copy_template',
      'combo_order_copy_template',
      'renewal_reminder_template',
    ],
  },
  {
    id: 'contacts',
    title: 'Liên hệ & Giờ hỗ trợ',
    icon: PhoneCall,
    keys: ['support_hours', 'zalo_url', 'facebook_url', 'messenger_url', 'telegram_url'],
  },
];

const KNOWN_KEYS = new Set(GROUP_DEFS.flatMap((g) => g.keys));

const DIRTY_CLS =
  'border-amber-400 bg-amber-50/80 ring-1 ring-amber-300/60 dark:border-amber-400/70 dark:bg-amber-500/15 dark:ring-amber-400/30';

type ConfigSubTab = 'general' | 'features';

const SUB_TABS: Array<{ id: ConfigSubTab; label: string; icon: typeof SlidersHorizontal }> = [
  { id: 'general', label: 'Cấu hình chung', icon: SlidersHorizontal },
  { id: 'features', label: 'Công cụ (Features)', icon: LayoutGrid },
];

export function ConfigEditorSection({
  apiUrl,
  token,
  isActive: _isActive = true,
  readOnly = false,
  refreshSeq = 0,
  onLoadingChange,
  onApiError,
  onToast,
  onConfigSaved,
}: Props) {
  const { theme } = useTheme();
  const isCyber = theme === 'cyber';

  const [subTab, setSubTab] = useState<ConfigSubTab>('general');
  const [items, setItems] = useState<ConfigSheetItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [syncedAt, setSyncedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // State riêng cho sub-tab Công cụ (Features) — Keep-Alive, không mất dữ liệu khi chuyển sub-tab
  const [featureItems, setFeatureItems] = useState<FeatureSheetItem[]>([]);
  const [featureDrafts, setFeatureDrafts] = useState<Record<string, FeatureDraft>>({});
  const [featuresSyncedAt, setFeaturesSyncedAt] = useState<number | null>(null);
  const [featuresLoading, setFeaturesLoading] = useState(false);
  const [featuresSaving, setFeaturesSaving] = useState(false);
  const [featuresError, setFeaturesError] = useState<string | null>(null);
  const featuresLoadedRef = useRef(false);
  const featuresReqIdRef = useRef(0);

  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const hasLoadedRef = useRef(false);
  const lastRefreshSeqRef = useRef(refreshSeq);
  const fetchReqIdRef = useRef(0);
  const pendingCountRef = useRef(0);

  useEffect(() => {
    onLoadingChange?.(loading || featuresLoading);
  }, [loading, featuresLoading, onLoadingChange]);

  const insertVariableAtCursor = (key: string, currentValue: string, token: string) => {
    const el = fieldRefs.current[key];
    let nextValue: string;
    let nextCaret: number;

    if (el && document.activeElement === el && el.selectionStart !== null && el.selectionEnd !== null) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      nextValue = currentValue.slice(0, start) + token + currentValue.slice(end);
      nextCaret = start + token.length;
    } else {
      const needsSpace = currentValue.length > 0 && !/[\s\n{(]$/.test(currentValue);
      const insertText = (needsSpace ? ' ' : '') + token;
      nextValue = currentValue + insertText;
      nextCaret = nextValue.length;
    }

    setDrafts((prev) => ({ ...prev, [key]: nextValue }));
    window.requestAnimationFrame(() => {
      const target = fieldRefs.current[key];
      if (!target) return;
      target.focus();
      try {
        target.setSelectionRange(nextCaret, nextCaret);
      } catch {
        /* một số input không hỗ trợ setSelectionRange */
      }
    });
  };

  const fetchFeatures = useCallback(async () => {
    if (!apiUrl) return;
    const reqId = ++featuresReqIdRef.current;
    setFeaturesLoading(true);
    setFeaturesError(null);
    try {
      const res = await adminFeaturesList(apiUrl, tokenRef.current);
      if (reqId !== featuresReqIdRef.current) return;
      setFeatureItems(res.items);
      setFeaturesSyncedAt(res.syncedAt);
      featuresLoadedRef.current = true;
    } catch (err) {
      if (reqId !== featuresReqIdRef.current) return;
      const msg = err instanceof Error ? err.message : 'Không tải được tab Features từ Sheet.';
      setFeaturesError(msg);
      onApiError(err);
    } finally {
      if (reqId === featuresReqIdRef.current) {
        setFeaturesLoading(false);
      }
    }
  }, [apiUrl, onApiError]);

  const fetchConfig = useCallback(async () => {
    if (!apiUrl) return;
    const reqId = ++fetchReqIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await adminConfigList(apiUrl, tokenRef.current);
      if (reqId !== fetchReqIdRef.current) return;
      setItems(res.items);
      setSyncedAt(res.syncedAt);
      if (Array.isArray(res.features)) {
        setFeatureItems(res.features);
        setFeaturesSyncedAt(res.syncedAt);
        setFeaturesError(null);
        featuresLoadedRef.current = true;
      }
    } catch (err) {
      if (reqId !== fetchReqIdRef.current) return;
      const msg = err instanceof Error ? err.message : 'Không tải được tab Config từ Sheet.';
      setError(msg);
      onApiError(err);
    } finally {
      if (reqId === fetchReqIdRef.current) {
        setLoading(false);
      }
    }
  }, [apiUrl, onApiError]);

  // Chỉ tải 1 lần duy nhất khi mở tab Cấu hình lần đầu trong phiên (configList đã kèm luôn features)
  useEffect(() => {
    if (hasLoadedRef.current || !apiUrl) return;
    hasLoadedRef.current = true;
    void fetchConfig();
  }, [apiUrl, fetchConfig]);

  // Nếu bản Code.gs chưa trả kèm features trong configList, tải bổ sung khi mở sub-tab Features
  useEffect(() => {
    if (subTab !== 'features' || featuresLoadedRef.current || loading || !apiUrl) return;
    void fetchFeatures();
  }, [subTab, loading, apiUrl, fetchFeatures]);

  // Tải lại thủ công khi bấm nút Làm mới trên Header của Admin
  useEffect(() => {
    if (refreshSeq === lastRefreshSeqRef.current) return;
    lastRefreshSeqRef.current = refreshSeq;
    if (subTab === 'features') {
      void fetchFeatures();
    } else {
      void fetchConfig();
    }
  }, [refreshSeq, subTab, fetchConfig, fetchFeatures]);

  const byKey = useMemo(() => {
    const map = new Map<string, ConfigSheetItem>();
    for (const item of items) map.set(item.key, item);
    return map;
  }, [items]);

  const draftThemePolicy = useMemo<ThemePolicyConfig>(() => {
    const readBool = (key: string, fallback: boolean) => {
      const raw = drafts[key] !== undefined ? drafts[key] : byKey.get(key)?.value;
      if (raw === undefined || raw === '') return fallback;
      return raw.trim().toUpperCase() === 'TRUE';
    };
    const rawDefault = (
      drafts.theme_default !== undefined
        ? drafts.theme_default
        : byKey.get('theme_default')?.value ?? 'system'
    )
      .trim()
      .toLowerCase();
    const defaultTheme: DefaultThemeSetting = isValidDefaultThemeSetting(rawDefault)
      ? rawDefault
      : 'system';
    return {
      enableLight: readBool('theme_enable_light', true),
      enableDark: readBool('theme_enable_dark', true),
      enableCyber: readBool('theme_enable_cyber', true),
      enableTet2027: readBool('theme_enable_tet_2027', true),
      enableNoel2026: readBool('theme_enable_noel_2026', false),
      defaultTheme,
    };
  }, [byKey, drafts]);

  const allThemesDisabled =
    !draftThemePolicy.enableLight &&
    !draftThemePolicy.enableDark &&
    !draftThemePolicy.enableCyber &&
    !draftThemePolicy.enableTet2027 &&
    !draftThemePolicy.enableNoel2026;

  const advancedItems = useMemo(
    () => items.filter((item) => !KNOWN_KEYS.has(item.key)),
    [items],
  );

  const pendingUpdates = useMemo(() => {
    const out: Array<{ key: string; value: string }> = [];
    for (const item of items) {
      const d = drafts[item.key];
      if (d === undefined) continue;
      if (item.isBoolean || BOOLEAN_KEYS.has(item.key)) {
        const oldNorm = item.value.toUpperCase() === 'TRUE' ? 'TRUE' : 'FALSE';
        const newNorm = d.toUpperCase() === 'TRUE' ? 'TRUE' : 'FALSE';
        if (newNorm !== oldNorm) out.push({ key: item.key, value: newNorm });
      } else if (d !== item.value) {
        out.push({ key: item.key, value: d });
      }
    }
    return out;
  }, [items, drafts]);

  const pendingFeatureUpdates = useMemo(
    () => computePendingFeatureUpdates(buildMergedFeatureRows(featureItems, TOOLS), featureDrafts),
    [featureItems, featureDrafts],
  );

  const activeFeatureCount = useMemo(() => {
    const merged = buildMergedFeatureRows(featureItems, TOOLS);
    return merged.filter((r) => (featureDrafts[r.slug]?.status ?? r.status) === 'active').length;
  }, [featureItems, featureDrafts]);

  pendingCountRef.current = pendingUpdates.length + pendingFeatureUpdates.length;

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingCountRef.current > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const handleSave = async () => {
    if (readOnly || saving || pendingUpdates.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const res = await adminConfigBatchUpdate(apiUrl, token, pendingUpdates);
      setItems(res.items);
      setSyncedAt(res.syncedAt);
      setDrafts({});
      onConfigSaved(res.items);
      onToast(`Đã lưu ${res.updatedCount ?? pendingUpdates.length} mục cấu hình lên tab Config`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi khi lưu cấu hình.';
      setError(msg);
      onApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFeatures = async (updates: FeatureUpdatePayload[]) => {
    if (readOnly || featuresSaving || updates.length === 0) return;
    setFeaturesSaving(true);
    setFeaturesError(null);
    try {
      const res = await adminFeaturesBatchUpdate(apiUrl, token, updates);
      setFeatureItems(res.items);
      setFeaturesSyncedAt(res.syncedAt);
      setFeatureDrafts({});
      onConfigSaved();
      onToast(`Đã lưu ${res.updatedCount ?? updates.length} công cụ lên tab Features`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi khi lưu danh sách công cụ.';
      setFeaturesError(msg);
      onApiError(err);
    } finally {
      setFeaturesSaving(false);
    }
  };

  const baseInputCls = isCyber
    ? 'border-white/10 bg-white/[0.04] text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400/60 focus:outline-none'
    : 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:border-cyan-400';

  const renderField = (item: ConfigSheetItem) => {
    const isBool = item.isBoolean || BOOLEAN_KEYS.has(item.key);
    const isMultiline = MULTILINE_KEYS.has(item.key);
    const curVal = drafts[item.key] !== undefined ? drafts[item.key] : item.value;
    const isDirty = isBool
      ? (curVal.toUpperCase() === 'TRUE') !== (item.value.toUpperCase() === 'TRUE')
      : curVal !== item.value;
    const label = KEY_LABELS[item.key] ?? item.key;

    if (isBool) {
      const checked = curVal.toUpperCase() === 'TRUE';
      return (
        <div
          key={item.key}
          className={`flex items-center justify-between gap-4 rounded-xl border p-3.5 transition ${
            isDirty
              ? DIRTY_CLS
              : isCyber
                ? 'border-white/10 bg-white/[0.03]'
                : 'border-slate-200/80 bg-slate-50/70 dark:border-white/10 dark:bg-white/[0.03]'
          }`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">{label}</span>
              <code className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                {item.key}
              </code>
            </div>
            {item.description && (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                {item.description}
              </p>
            )}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={readOnly}
            onClick={() => {
              if (readOnly) return;
              setDrafts((prev) => ({ ...prev, [item.key]: checked ? 'FALSE' : 'TRUE' }));
            }}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              checked
                ? 'bg-emerald-500 dark:bg-cyan-500'
                : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                checked ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      );
    }

    if (item.key === 'theme_default') {
      const normalized = (curVal || 'system').trim().toLowerCase();
      const selectedDefault: DefaultThemeSetting = isValidDefaultThemeSetting(normalized)
        ? normalized
        : 'system';
      const defaultIsHidden = isDefaultSettingHidden(selectedDefault, draftThemePolicy);

      return (
        <div key={item.key} className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-800 dark:text-zinc-100">{label}</label>
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-white/[0.06] dark:text-zinc-400">
              {item.key} · hàng {item.row}
            </code>
          </div>
          <div className={readOnly ? 'pointer-events-none opacity-75' : ''}>
            <DefaultThemePicker
              value={selectedDefault}
              onChange={(nextVal) => {
                if (readOnly) return;
                setDrafts((prev) => ({ ...prev, [item.key]: nextVal }));
              }}
              theme={theme}
              policy={draftThemePolicy}
              isDirty={isDirty}
              dirtyClassName={DIRTY_CLS}
            />
          </div>
          {defaultIsHidden && (
            <p className="rounded-lg border border-amber-300/70 bg-amber-50/80 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-300">
              Lưu ý: Theme mặc định đang chọn hiện bị tắt ẩn ở trên — trang khách sẽ tạm dùng theme đang bật gần nhất cho đến khi bạn bật lại bộ theme này.
            </p>
          )}
          {allThemesDisabled && (
            <p className="rounded-lg border border-rose-300/70 bg-rose-50/80 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-300">
              Cảnh báo: Bạn đang tắt tất cả các theme — trang khách sẽ tự giữ lại Theme Sáng làm dự phòng.
            </p>
          )}
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
            Khi bạn đổi Theme mặc định và bấm Lưu, cả khách mới lẫn khách cũ sẽ tự chuyển 1 lần sang theme mặc định mới (sau đó nếu khách tự đổi lại vẫn lưu lựa chọn của khách).
          </p>
        </div>
      );
    }

    return (
      <div key={item.key} className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-800 dark:text-zinc-100">{label}</label>
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-white/[0.06] dark:text-zinc-400">
            {item.key} · hàng {item.row}
          </code>
        </div>
        {isMultiline ? (
          <textarea
            ref={(el) => {
              fieldRefs.current[item.key] = el;
            }}
            rows={5}
            value={curVal}
            readOnly={readOnly}
            disabled={readOnly}
            onChange={(e) => {
              if (readOnly) return;
              setDrafts((prev) => ({ ...prev, [item.key]: e.target.value }));
            }}
            className={`w-full rounded-xl border p-3 font-mono text-xs leading-relaxed transition disabled:cursor-default disabled:opacity-80 ${
              isDirty ? DIRTY_CLS : baseInputCls
            }`}
          />
        ) : (
          <input
            ref={(el) => {
              fieldRefs.current[item.key] = el;
            }}
            type="text"
            value={curVal}
            readOnly={readOnly}
            disabled={readOnly}
            onChange={(e) => {
              if (readOnly) return;
              setDrafts((prev) => ({ ...prev, [item.key]: e.target.value }));
            }}
            className={`h-10 w-full rounded-xl border px-3 text-xs font-semibold transition disabled:cursor-default disabled:opacity-80 ${
              isDirty ? DIRTY_CLS : baseInputCls
            }`}
          />
        )}
        {!readOnly && TEMPLATE_VARIABLES[item.key] && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-zinc-500">
              Chèn nhanh:
            </span>
            {TEMPLATE_VARIABLES[item.key].map((v) => (
              <button
                key={v.token}
                type="button"
                title={v.hint}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertVariableAtCursor(item.key, curVal, v.token)}
                className={
                  isCyber
                    ? 'inline-flex items-center rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2 py-1 font-mono text-[11px] font-bold text-cyan-200 transition hover:border-cyan-400/60 hover:bg-cyan-500/20 active:scale-95'
                    : 'inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-bold text-blue-700 transition hover:border-blue-400 hover:bg-blue-50 active:scale-95 dark:border-white/10 dark:bg-white/[0.05] dark:text-cyan-300 dark:hover:border-cyan-400/50 dark:hover:bg-cyan-500/15'
                }
              >
                + {v.token}
              </button>
            ))}
          </div>
        )}
        {item.description && (
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
            {item.description}
          </p>
        )}
      </div>
    );
  };

  const activeSubIdx = SUB_TABS.findIndex((t) => t.id === subTab);

  return (
    <div className="space-y-4">
      {/* Thanh chuyển 2 sub-tab Segmented Control trượt lò xo (Cấu hình chung | Công cụ Features) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SlidingSegmentBar
          ariaLabel="Chuyển mục trong Cấu hình"
          selectedIndex={activeSubIdx >= 0 ? activeSubIdx : 0}
          onSelect={(idx) => {
            const target = SUB_TABS[idx];
            if (target) setSubTab(target.id);
          }}
          options={SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const dirtyCount =
              tab.id === 'general' ? pendingUpdates.length : pendingFeatureUpdates.length;
            return {
              id: tab.id,
              label: (
                <>
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.id === 'features' && (featureItems.length > 0 || featuresLoadedRef.current) && (
                    <span className="num rounded-md bg-black/[0.06] px-1.5 py-0.5 text-[10px] font-extrabold dark:bg-white/10">
                      {activeFeatureCount}/{Math.max(TOOLS.length, featureItems.length)}
                    </span>
                  )}
                  {!readOnly && dirtyCount > 0 && (
                    <span className="num rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                      {dirtyCount}
                    </span>
                  )}
                </>
              ),
            };
          })}
          containerClassName="ktit-seg-track grid w-full grid-cols-2 gap-1 sm:inline-flex sm:w-auto"
          thumbClassName="is-themed"
          getButtonClassName={(active) =>
            `ktit-seg-btn flex min-h-[38px] items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-extrabold whitespace-nowrap sm:px-4${
              active ? ' is-active' : ''
            }`
          }
        />
      </div>

      {/* Sub-tab 1: Cấu hình chung (Tab Config) — Keep-Alive */}
      <div
        className={`${subTab === 'general' ? 'space-y-4' : 'hidden'} ${
          !readOnly && pendingUpdates.length > 0 ? 'pb-24' : ''
        }`}
      >
      {/* Thanh tiêu đề & Làm mới */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Cấu hình website (Tab Config)
            </h2>
            {readOnly && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                <Eye className="h-3 w-3" />
                Chế độ chỉ xem
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {readOnly
              ? 'Bạn đang xem cấu hình tab Config ở chế độ chỉ đọc.'
              : 'Chỉnh sửa trực tiếp tab Config trên Google Sheet — thay đổi đồng bộ ngay với trang chủ và /bang-gia.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {syncedAt && (
            <span className="hidden text-[11px] text-slate-400 sm:inline">
              Đồng bộ lúc {new Date(syncedAt).toLocaleTimeString('vi-VN')}
            </span>
          )}
          <button
            type="button"
            disabled={loading || saving}
            onClick={() => {
              if (
                pendingUpdates.length > 0 &&
                !window.confirm(
                  `Bạn đang có ${pendingUpdates.length} mục cấu hình chưa lưu. Tải lại từ Sheet sẽ giữ các ô đang sửa trừ khi bạn bấm Hủy. Tiếp tục tải lại?`,
                )
              ) {
                return;
              }
              void fetchConfig();
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tải lại Config
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p>{error}</p>
            {/Action không hợp lệ/i.test(error) && (
              <p className="font-normal opacity-90">
                Gợi ý: Hãy dán bản <code>apps-script/Code.gs</code> mới nhất vào Apps Script và
                chọn <strong>Deploy → Manage deployments → New version</strong>.
              </p>
            )}
          </div>
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="grid min-h-[200px] place-items-center rounded-2xl border border-dashed border-slate-200 text-xs font-semibold text-slate-400 dark:border-white/10">
          Đang tải cấu hình từ tab Config...
        </div>
      ) : (
        <div className="space-y-4">
          {GROUP_DEFS.map((group) => {
            const Icon = group.icon;
            const groupItems = group.keys
              .map((k) => byKey.get(k))
              .filter((x): x is ConfigSheetItem => Boolean(x));
            if (groupItems.length === 0) return null;

            return (
              <section
                key={group.id}
                className={
                  isCyber
                    ? 'cyber-pricing-card rounded-2xl border border-white/10 p-4 sm:p-5'
                    : 'rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900/80 sm:p-5'
                }
              >
                <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-white/10">
                  <Icon className="ktit-admin-accent-icon h-4 w-4 text-blue-600 dark:text-cyan-400" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {group.title}
                  </h3>
                </div>
                <div className="space-y-4">{groupItems.map(renderField)}</div>
              </section>
            );
          })}

          {/* Nhóm nâng cao (thu gọn mặc định để tránh chạm nhầm API URL / API Key) */}
          {advancedItems.length > 0 && (
            <section
              className={
                isCyber
                  ? 'cyber-pricing-card rounded-2xl border border-white/10'
                  : 'rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900/80'
              }
            >
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left sm:px-5"
              >
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Cấu hình hệ thống &amp; Nâng cao ({advancedItems.length} mục)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Link Sheet, đường dẫn Admin, API Key Google Drive… (chỉ sửa khi cần)
                    </p>
                  </div>
                </div>
                {showAdvanced ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </button>

              {showAdvanced && (
                <div className="space-y-4 border-t border-slate-100 p-4 dark:border-white/10 sm:p-5">
                  {advancedItems.map(renderField)}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Thanh Lưu hàng loạt ghim dưới đáy */}
      {!readOnly && pendingUpdates.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <div
            className={`pointer-events-auto mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 shadow-2xl backdrop-blur-xl ${
              isCyber
                ? 'border-amber-400/45 bg-zinc-950/92 text-white shadow-[0_12px_36px_-10px_rgba(245,158,11,0.45)]'
                : 'border-amber-300 bg-white/95 text-slate-900 shadow-2xl dark:border-amber-500/40 dark:bg-zinc-900/95 dark:text-white'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-500" />
              <span>
                Đang có{' '}
                <strong className="num text-amber-600 dark:text-amber-400">
                  {pendingUpdates.length}
                </strong>{' '}
                cấu hình chưa lưu
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDrafts({})}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Hủy
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className={
                  isCyber
                    ? 'inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-4 text-xs font-extrabold text-white shadow-[0_0_18px_rgba(6,182,212,0.4)] hover:from-cyan-400 hover:to-teal-400 disabled:opacity-50'
                    : 'ktit-admin-primary-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50'
                }
              >
                <Save className="h-4 w-4" />
                {saving ? 'Đang lưu...' : `Lưu ${pendingUpdates.length} cấu hình`}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Sub-tab 2: Công cụ / Features (Tab Features) — Keep-Alive */}
      <div className={subTab === 'features' ? '' : 'hidden'}>
        <FeaturesEditorPanel
          sheetItems={featureItems}
          drafts={featureDrafts}
          onDraftsChange={setFeatureDrafts}
          syncedAt={featuresSyncedAt}
          loading={featuresLoading || (loading && !featuresLoadedRef.current)}
          saving={featuresSaving}
          error={featuresError}
          readOnly={readOnly}
          onRefresh={() => void fetchFeatures()}
          onSave={handleSaveFeatures}
        />
      </div>
    </div>
  );
}
