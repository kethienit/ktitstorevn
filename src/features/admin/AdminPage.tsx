import {
  BellRing,
  Check,
  Clock,
  Eye,
  History,
  KeyRound,
  LayoutGrid,
  List,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Tags,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { SlidingTrack } from '../../components/ui/SlidingTrack';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { SITE_CONFIG } from '../../data/siteConfig';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import { useTheme } from '../../hooks/useTheme';
import { SlidingSegmentBar } from '../pricing/components/SlidingSegmentBar';
import { AdminLogModal } from './components/AdminLogModal';
import { BulkReminderDialog } from './components/BulkReminderDialog';
import { CustomerFormDialog } from './components/CustomerFormDialog';
import { CustomerRow } from './components/CustomerRow';
import { DashboardCards } from './components/DashboardCards';
import { LoginForm } from './components/LoginForm';
import { MoveSlotDialog } from './components/MoveSlotDialog';
import { RenewDialog } from './components/RenewDialog';
import { useAdminIdleLogout } from './hooks/useAdminIdleLogout';
import { useAdminSession } from './hooks/useAdminSession';
import { useBackdropClose } from './hooks/useBackdropClose';
import { ConfigEditorSection } from './pricing/ConfigEditorSection';
import { PricingEditorSection } from './pricing/PricingEditorSection';
import type { ConfigSheetItem } from './pricing/types';
import { AdminUsersModal } from './users/AdminUsersModal';
import { VaultSection } from './vault/VaultSection';
import {
  adminAddCustomer,
  AdminApiError,
  adminChangePassword,
  adminClearSlot,
  adminFetchLogs,
  adminListCustomers,
  adminLogActivity,
  adminLogin,
  adminLogout,
  adminMoveSlot,
  adminRenewCustomer,
  adminUpdateCustomer,
  type AdminLogEntry,
} from './lib/adminApi';
import {
  buildRenewalQrLink,
  buildRenewalReminderMessage,
  classifyCustomerBucket,
  computeDashboardStats,
  groupByFamily,
  matchesRemainingDaysRange,
} from './lib/customerLogic';
import {
  ADMIN_ROLE_META,
  canManageAdmins,
  canViewLogs,
  getAccessibleSections,
  hasTabPermission,
  MIN_ADMIN_PASSWORD_LENGTH,
} from './lib/rbac';
import {
  SERVICE_TABS,
  type AdminSection,
  type CustomerRecord,
  type ServiceTabName,
} from './types';

type StatusFilter =
  | 'all'
  | 'expiring_0_10'
  | 'expiring_10_20'
  | 'expiring_20_30'
  | 'expired'
  | 'empty';
type ViewLayout = 'groups' | 'flat';

const INITIAL_MOUNTED_SECTIONS: Record<AdminSection, boolean> = {
  customers: false,
  vault: false,
  pricing: false,
  config: false,
};

const TAB_BRAND_STYLES: Record<
  ServiceTabName,
  { active: string; inactive: string; dot: string; badgeActive: string }
> = {
  'YTB VN': {
    active:
      'bg-red-50 text-red-600 shadow-sm ring-1 ring-red-200 dark:bg-red-500/20 dark:text-red-300 dark:ring-red-500/40',
    inactive:
      'text-red-600/75 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400/75 dark:hover:text-red-300',
    dot: 'bg-red-500',
    badgeActive: 'bg-red-100 text-red-700 dark:bg-red-500/30 dark:text-red-200',
  },
  'GG One': {
    active:
      'bg-blue-50 text-blue-600 shadow-sm ring-1 ring-blue-200 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-500/40',
    inactive:
      'text-blue-600/75 hover:bg-blue-500/10 hover:text-blue-600 dark:text-sky-400/75 dark:hover:text-sky-300',
    dot: 'bg-blue-500 dark:bg-sky-400',
    badgeActive: 'bg-blue-100 text-blue-700 dark:bg-sky-500/30 dark:text-sky-200',
  },
  'Office 365': {
    active:
      'bg-orange-50 text-orange-600 shadow-sm ring-1 ring-orange-200 dark:bg-orange-500/20 dark:text-orange-300 dark:ring-orange-500/40',
    inactive:
      'text-orange-600/75 hover:bg-orange-500/10 hover:text-orange-600 dark:text-orange-400/75 dark:hover:text-orange-300',
    dot: 'bg-orange-500',
    badgeActive: 'bg-orange-100 text-orange-700 dark:bg-orange-500/30 dark:text-orange-200',
  },
};

export default function AdminPage() {
  const { siteConfig, refresh: refreshRemoteConfig } = useRemoteConfig();
  const { theme, setTheme } = useTheme();
  const { session, saveSession, clearSession } = useAdminSession();

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [records, setRecords] = useState<CustomerRecord[]>([]);
  const [adminReminderTemplate, setAdminReminderTemplate] = useState<string>('');
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [savingRowKey, setSavingRowKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ServiceTabName>('YTB VN');
  const [adminSection, setAdminSection] = useState<AdminSection>('customers');
  const [mountedSections, setMountedSections] = useState<Record<AdminSection, boolean>>(
    INITIAL_MOUNTED_SECTIONS,
  );
  const [refreshSeq, setRefreshSeq] = useState<{ vault: number; pricing: number; config: number }>({
    vault: 0,
    pricing: 0,
    config: 0,
  });
  const [sectionLoading, setSectionLoading] = useState<{
    vault: boolean;
    pricing: boolean;
    config: boolean;
  }>({
    vault: false,
    pricing: false,
    config: false,
  });
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [viewLayout, setViewLayout] = useState<ViewLayout>('groups');
  const [query, setQuery] = useState('');

  const customersLoadedRef = useRef(false);
  const fetchAllReqIdRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const tokenRef = useRef(session?.token ?? '');
  tokenRef.current = session?.token ?? '';
  const scrollPositionsRef = useRef<Record<AdminSection, number>>({
    customers: 0,
    vault: 0,
    pricing: 0,
    config: 0,
  });

  const [renewTarget, setRenewTarget] = useState<{
    record: CustomerRecord;
    months: number;
  } | null>(null);
  const [formTarget, setFormTarget] = useState<{
    mode: 'add' | 'edit';
    record: CustomerRecord;
  } | null>(null);
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [adminUsersOpen, setAdminUsersOpen] = useState(false);
  const [adminLogOpen, setAdminLogOpen] = useState(false);
  const [adminLogs, setAdminLogs] = useState<AdminLogEntry[]>([]);
  const [adminLogTotal, setAdminLogTotal] = useState(0);
  const [adminLogLoading, setAdminLogLoading] = useState(false);
  const [adminLogError, setAdminLogError] = useState<string | null>(null);
  const [bulkReminderOpen, setBulkReminderOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<CustomerRecord | null>(null);
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passSaving, setPassSaving] = useState(false);
  const passBackdrop = useBackdropClose(() => setPassModalOpen(false), passSaving);

  const accessibleSections = useMemo(() => getAccessibleSections(session), [session]);
  const canReadCustomers = hasTabPermission(session, 'customers', 'read');
  const canWriteCustomers = hasTabPermission(session, 'customers', 'write');
  const canReadVault = hasTabPermission(session, 'vault', 'read');
  const canWriteVault = hasTabPermission(session, 'vault', 'write');
  const canReadPricing = hasTabPermission(session, 'pricing', 'read');
  const canWritePricing = hasTabPermission(session, 'pricing', 'write');
  const canReadConfig = hasTabPermission(session, 'config', 'read');
  const canWriteConfig = hasTabPermission(session, 'config', 'write');
  const allowLogs = canViewLogs(session);
  const allowManageAdmins = canManageAdmins(session);

  const selectAdminSection = useCallback(
    (next: AdminSection) => {
      if (!accessibleSections.includes(next) || next === adminSection) return;
      if (typeof window !== 'undefined') {
        scrollPositionsRef.current[adminSection] = window.scrollY;
      }
      setAdminSection(next);
      setMountedSections((prev) => (prev[next] ? prev : { ...prev, [next]: true }));
      if (typeof window !== 'undefined') {
        const targetY = scrollPositionsRef.current[next] ?? 0;
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
        });
      }
    },
    [accessibleSections, adminSection],
  );

  // Tự chọn tab hợp lệ đầu tiên & chỉ lazy-mount tab đó khi vừa đăng nhập hoặc khi quyền đổi
  useEffect(() => {
    if (!session || accessibleSections.length === 0) return;
    const nextSection = accessibleSections.includes(adminSection)
      ? adminSection
      : accessibleSections[0];
    if (nextSection !== adminSection) {
      setAdminSection(nextSection);
    }
    setMountedSections((prev) => (prev[nextSection] ? prev : { ...prev, [nextSection]: true }));
  }, [session, accessibleSections, adminSection]);

  // Đóng modal đổi mật khẩu bằng phím Esc khi không đang lưu
  useEffect(() => {
    if (!passModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !passSaving) {
        setPassModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [passModalOpen, passSaving]);

  // Đăng xuất an toàn: hủy token phía server, unmount toàn bộ 4 tab & xóa sạch state/cache nhạy cảm
  const handleLogout = useCallback(
    (reason?: string, logKind?: 'manual' | 'idle') => {
      const activeToken = tokenRef.current;
      if (activeToken && siteConfig.adminApiUrl && logKind) {
        void adminLogout(
          siteConfig.adminApiUrl,
          activeToken,
          logKind,
          siteConfig.adminIdleMinutes,
        );
      }
      customersLoadedRef.current = false;
      scrollPositionsRef.current = { customers: 0, vault: 0, pricing: 0, config: 0 };
      setRecords([]);
      setAdminReminderTemplate('');
      setListError(null);
      setLoadingList(false);
      setSavingRowKey(null);
      setAdminSection('customers');
      setMountedSections(INITIAL_MOUNTED_SECTIONS);
      setRefreshSeq({ vault: 0, pricing: 0, config: 0 });
      setSectionLoading({ vault: false, pricing: false, config: false });
      setActiveTab('YTB VN');
      setStatusFilter('all');
      setViewLayout('groups');
      setQuery('');
      setRenewTarget(null);
      setFormTarget(null);
      setMoveTarget(null);
      setBulkReminderOpen(false);
      setAdminUsersOpen(false);
      setAdminLogOpen(false);
      setAdminLogs([]);
      setAdminLogTotal(0);
      setAdminLogError(null);
      setPassModalOpen(false);
      setOldPass('');
      setNewPass('');
      clearSession();
      if (reason) setLoginError(reason);
    },
    [clearSession, siteConfig.adminApiUrl, siteConfig.adminIdleMinutes],
  );

  const handleIdleLogout = useCallback(() => {
    handleLogout(
      `Đã tự động đăng xuất do không thao tác trong ${siteConfig.adminIdleMinutes} phút.`,
      'idle',
    );
  }, [handleLogout, siteConfig.adminIdleMinutes]);

  const { warningSecondsLeft, keepAlive } = useAdminIdleLogout({
    enabled: Boolean(session),
    idleMinutes: siteConfig.adminIdleMinutes,
    onLogout: handleIdleLogout,
  });

  // Khóa cuộn nền khi mở modal Đổi MK hoặc cảnh báo sắp tự đăng xuất
  useEffect(() => {
    if (!passModalOpen && warningSecondsLeft === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [passModalOpen, warningSecondsLeft]);

  // Dọn timer toast khi unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Gắn meta noindex, nofollow để công cụ tìm kiếm không lập chỉ mục trang Admin
  useEffect(() => {
    document.title = `Admin CRM – ${SITE_CONFIG.name}`;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    const prevContent = meta.content;
    meta.content = 'noindex, nofollow';
    return () => {
      if (created && meta) meta.remove();
      else if (meta) meta.content = prevContent;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof AdminApiError && err.code === 'UNAUTHORIZED') {
        handleLogout(err.message);
        return;
      }
      if (err instanceof AdminApiError && err.code === 'FORBIDDEN') {
        showToast(err.message || 'Tài khoản của bạn không có quyền thực hiện thao tác này.');
        return;
      }
      const msg = err instanceof Error ? err.message : 'Đã có lỗi xảy ra.';
      setListError(msg);
      showToast(msg);
    },
    [handleLogout, showToast],
  );

  const fetchAll = useCallback(async () => {
    const token = tokenRef.current;
    if (!token || !siteConfig.adminApiUrl) return;
    const reqId = ++fetchAllReqIdRef.current;
    setLoadingList(true);
    setListError(null);
    try {
      const res = await adminListCustomers(siteConfig.adminApiUrl, token);
      if (reqId !== fetchAllReqIdRef.current) return;
      setRecords(res.items);
      if (res.renewalReminderTemplate !== undefined) {
        setAdminReminderTemplate(res.renewalReminderTemplate);
      }
    } catch (err) {
      if (reqId !== fetchAllReqIdRef.current) return;
      handleApiError(err);
    } finally {
      if (reqId === fetchAllReqIdRef.current) {
        setLoadingList(false);
      }
    }
  }, [siteConfig.adminApiUrl, handleApiError]);

  // Làm mới cấu hình từ Sheet Config ngay khi mở trang Admin để luôn nhận admin_api_url mới nhất
  useEffect(() => {
    refreshRemoteConfig();
  }, [refreshRemoteConfig]);

  // Chỉ tải danh sách khách hàng 1 lần duy nhất khi có quyền & tab Khách hàng đã được mount
  useEffect(() => {
    if (!session || !siteConfig.adminApiUrl) return;
    if (!canReadCustomers || !mountedSections.customers) return;
    if (customersLoadedRef.current) return;
    customersLoadedRef.current = true;
    void fetchAll();
  }, [session, siteConfig.adminApiUrl, canReadCustomers, mountedSections.customers, fetchAll]);

  const handleLogin = async (username: string, password: string) => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      const sess = await adminLogin(siteConfig.adminApiUrl, username, password);
      saveSession(sess);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setLoginLoading(false);
    }
  };

  const stats = useMemo(() => computeDashboardStats(records), [records]);

  const matchesStatusFilter = useCallback(
    (r: CustomerRecord, filter: StatusFilter): boolean => {
      if (filter === 'all') return true;
      if (filter === 'expiring_0_10') return matchesRemainingDaysRange(r, 0, 10);
      if (filter === 'expiring_10_20') return matchesRemainingDaysRange(r, 10, 20);
      if (filter === 'expiring_20_30') return matchesRemainingDaysRange(r, 20, 30);
      const bucket = classifyCustomerBucket(r);
      if (filter === 'expired') return bucket === 'expired';
      if (filter === 'empty') return bucket === 'empty';
      return true;
    },
    [],
  );

  const tabFilterCounts = useMemo(() => {
    const tabRows = records.filter((r) => r.tab === activeTab);
    return {
      all: tabRows.length,
      expiring_0_10: tabRows.filter((r) => matchesRemainingDaysRange(r, 0, 10)).length,
      expiring_10_20: tabRows.filter((r) => matchesRemainingDaysRange(r, 10, 20)).length,
      expiring_20_30: tabRows.filter((r) => matchesRemainingDaysRange(r, 20, 30)).length,
      expired: tabRows.filter((r) => classifyCustomerBucket(r) === 'expired').length,
      empty: tabRows.filter((r) => classifyCustomerBucket(r) === 'empty').length,
    };
  }, [records, activeTab]);

  const filteredTabRecords = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return records.filter((r) => {
      if (r.tab !== activeTab) return false;
      if (!matchesStatusFilter(r, statusFilter)) return false;
      if (!kw) return true;
      return `${r.ownerMail} ${r.customer} ${r.contact} ${r.code} ${r.capacity} ${r.plan} ${r.note || ''}`
        .toLowerCase()
        .includes(kw);
    });
  }, [records, activeTab, statusFilter, query, matchesStatusFilter]);

  const bulkAllMatchedRecords = useMemo(() => {
    const targetFilter: StatusFilter =
      statusFilter === 'all' || statusFilter === 'empty' ? 'expiring_0_10' : statusFilter;
    return records.filter((r) => matchesStatusFilter(r, targetFilter));
  }, [records, statusFilter, matchesStatusFilter]);

  const bulkTabMatchedRecords = useMemo(
    () => bulkAllMatchedRecords.filter((r) => r.tab === activeTab),
    [bulkAllMatchedRecords, activeTab],
  );

  const bulkFilterLabel =
    statusFilter === 'expiring_10_20'
      ? 'Hạn còn 10–20 ngày'
      : statusFilter === 'expiring_20_30'
        ? 'Hạn còn 20–30 ngày'
        : statusFilter === 'expired'
          ? 'Đã quá hạn'
          : 'Hạn còn 0–10 ngày';

  const familyGroups = useMemo(() => groupByFamily(filteredTabRecords), [filteredTabRecords]);

  const rowKeyOf = (r: CustomerRecord) => `${r.tab}:${r.row}`;

  const handleInlineSavePrice = async (record: CustomerRecord, nextPrice: number | null) => {
    if (!session || !canWriteCustomers) return;
    const key = rowKeyOf(record);
    setSavingRowKey(key);
    try {
      await adminUpdateCustomer(siteConfig.adminApiUrl, session.token, {
        tab: record.tab,
        row: record.row,
        expectedOwner: record.ownerMail,
        expectedCustomer: record.customer,
        price: nextPrice,
      });
      setRecords((prev) =>
        prev.map((item) => (rowKeyOf(item) === key ? { ...item, price: nextPrice } : item)),
      );
      showToast(`Đã cập nhật giá cho ${record.customer}`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setSavingRowKey(null);
    }
  };

  const handleConfirmRenew = async (data: {
    plan: string;
    buyDate: string;
    expireDate: string;
    price: number | null;
  }) => {
    if (!session || !renewTarget || !canWriteCustomers) return;
    const { record } = renewTarget;
    const key = rowKeyOf(record);
    setSavingRowKey(key);
    try {
      await adminRenewCustomer(siteConfig.adminApiUrl, session.token, {
        tab: record.tab,
        row: record.row,
        expectedOwner: record.ownerMail,
        expectedCustomer: record.customer,
        ...data,
      });
      setRenewTarget(null);
      showToast(`Đã gia hạn ${record.customer} đến ${data.expireDate}`);
      await fetchAll();
    } catch (err) {
      handleApiError(err);
    } finally {
      setSavingRowKey(null);
    }
  };

  const handleSaveCustomerForm = async (data: {
    customer: string;
    capacity: string;
    plan: string;
    buyDate: string;
    expireDate: string;
    contact: string;
    price: number | null;
    note: string;
    status: boolean;
  }) => {
    if (!session || !formTarget || !canWriteCustomers) return;
    const { mode, record } = formTarget;
    const key = rowKeyOf(record);
    setSavingRowKey(key);
    try {
      if (mode === 'add') {
        await adminAddCustomer(siteConfig.adminApiUrl, session.token, {
          tab: record.tab,
          row: record.row,
          expectedOwner: record.ownerMail,
          ...data,
        });
        showToast(`Đã thêm ${data.customer} vào dòng ${record.row}`);
      } else {
        await adminUpdateCustomer(siteConfig.adminApiUrl, session.token, {
          tab: record.tab,
          row: record.row,
          expectedOwner: record.ownerMail,
          expectedCustomer: record.customer,
          ...data,
        });
        showToast(`Đã lưu thay đổi cho ${data.customer}`);
      }
      setFormTarget(null);
      await fetchAll();
    } catch (err) {
      handleApiError(err);
    } finally {
      setSavingRowKey(null);
    }
  };

  const handleClearSlot = async (record: CustomerRecord) => {
    if (!session || !canWriteCustomers) return;
    const ok = window.confirm(
      `Xóa khách "${record.customer}" khỏi dòng ${record.row} (${record.tab}) để trả về slot trống?\n(Ô gộp Mail chủ và công thức Số ngày còn lại vẫn giữ nguyên.)`,
    );
    if (!ok) return;

    const key = rowKeyOf(record);
    setSavingRowKey(key);
    try {
      await adminClearSlot(siteConfig.adminApiUrl, session.token, {
        tab: record.tab,
        row: record.row,
        expectedOwner: record.ownerMail,
        expectedCustomer: record.customer,
      });
      showToast(`Đã giải phóng slot dòng ${record.row}`);
      await fetchAll();
    } catch (err) {
      handleApiError(err);
    } finally {
      setSavingRowKey(null);
    }
  };

  const effectiveReminderTemplate =
    adminReminderTemplate || siteConfig.renewalReminderTemplate;

  const handleCopyReminder = async (record: CustomerRecord, remainingDays: number | null) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const qrUrl = buildRenewalQrLink(record, origin);
    const msg = buildRenewalReminderMessage(
      record,
      remainingDays,
      SITE_CONFIG.name,
      qrUrl,
      effectiveReminderTemplate,
    );
    try {
      await navigator.clipboard.writeText(msg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = msg;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    if (tokenRef.current && siteConfig.adminApiUrl) {
      void adminLogActivity(siteConfig.adminApiUrl, tokenRef.current, {
        category: 'Khách hàng',
        action: 'Nhắc gia hạn',
        target: `${record.tab} · ${record.customer}`,
        detail: `Copy tin nhắc gia hạn (Nhóm: ${record.ownerMail || '—'} | Hết hạn: ${record.expireDate || '—'})`,
      });
    }
    showToast(`Đã copy tin nhắc (kèm link VietQR) cho ${record.customer}`);
  };

  const handleConfirmMoveSlot = async (payload: {
    targetSlot: CustomerRecord;
    capacity?: string;
  }) => {
    if (!session || !moveTarget || !canWriteCustomers) return;
    const key = rowKeyOf(moveTarget);
    setSavingRowKey(key);
    try {
      await adminMoveSlot(siteConfig.adminApiUrl, session.token, {
        tab: moveTarget.tab,
        fromRow: moveTarget.row,
        expectedFromOwner: moveTarget.ownerMail,
        expectedCustomer: moveTarget.customer,
        toRow: payload.targetSlot.row,
        expectedToOwner: payload.targetSlot.ownerMail,
        ...(payload.capacity !== undefined ? { capacity: payload.capacity } : {}),
      });
      const movedName = moveTarget.customer;
      const destOwner = payload.targetSlot.ownerMail || `dòng ${payload.targetSlot.row}`;
      setMoveTarget(null);
      showToast(`Đã chuyển ${movedName} sang ${destOwner} (dòng ${payload.targetSlot.row})`);
      await fetchAll();
    } catch (err) {
      handleApiError(err);
    } finally {
      setSavingRowKey(null);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    if (newPass.trim().length < MIN_ADMIN_PASSWORD_LENGTH) {
      showToast(`Mật khẩu mới phải có ít nhất ${MIN_ADMIN_PASSWORD_LENGTH} ký tự.`);
      return;
    }
    setPassSaving(true);
    try {
      const next = await adminChangePassword(
        siteConfig.adminApiUrl,
        session.token,
        oldPass,
        newPass,
      );
      saveSession(next);
      setOldPass('');
      setNewPass('');
      setPassModalOpen(false);
      showToast('Đã đổi mật khẩu cá nhân thành công');
    } catch (err) {
      handleApiError(err);
    } finally {
      setPassSaving(false);
    }
  };

  const handleVaultLoadingChange = useCallback((loading: boolean) => {
    setSectionLoading((prev) => (prev.vault === loading ? prev : { ...prev, vault: loading }));
  }, []);

  const handlePricingLoadingChange = useCallback((loading: boolean) => {
    setSectionLoading((prev) =>
      prev.pricing === loading ? prev : { ...prev, pricing: loading },
    );
  }, []);

  const handleConfigLoadingChange = useCallback((loading: boolean) => {
    setSectionLoading((prev) => (prev.config === loading ? prev : { ...prev, config: loading }));
  }, []);

  const handleConfigSaved = useCallback(
    (savedItems?: ConfigSheetItem[]) => {
      if (Array.isArray(savedItems)) {
        const reminderRow = savedItems.find((item) => item.key === 'renewal_reminder_template');
        if (reminderRow) {
          setAdminReminderTemplate(reminderRow.value.trim());
        }
      }
      void refreshRemoteConfig();
    },
    [refreshRemoteConfig],
  );

  const activeSectionLoading =
    adminSection === 'customers' ? loadingList : sectionLoading[adminSection];

  const fetchAdminLogs = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (!activeToken || !siteConfig.adminApiUrl) return;
    setAdminLogLoading(true);
    setAdminLogError(null);
    try {
      const res = await adminFetchLogs(siteConfig.adminApiUrl, activeToken, 200);
      if (tokenRef.current !== activeToken) return;
      setAdminLogs(res.logs);
      setAdminLogTotal(res.total);
    } catch (err) {
      if (err instanceof AdminApiError && err.code === 'UNAUTHORIZED') {
        handleLogout('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        return;
      }
      setAdminLogError(
        err instanceof Error ? err.message : 'Không tải được nhật ký từ Google Sheet.',
      );
    } finally {
      setAdminLogLoading(false);
    }
  }, [siteConfig.adminApiUrl, handleLogout]);

  const handleOpenAdminLogs = () => {
    if (!allowLogs) return;
    setAdminLogOpen(true);
    void fetchAdminLogs();
  };

  const handleHeaderRefresh = () => {
    if (accessibleSections.length === 0) return;
    if (adminSection === 'customers') {
      if (canReadCustomers) void fetchAll();
    } else if (mountedSections[adminSection]) {
      setRefreshSeq((prev) => ({
        ...prev,
        [adminSection]: prev[adminSection] + 1,
      }));
    }
  };

  if (!session) {
    return (
      <LoginForm
        hasApiUrl={Boolean(siteConfig.adminApiUrl)}
        loading={loginLoading}
        error={loginError}
        onSubmit={handleLogin}
      />
    );
  }

  const roleMeta = ADMIN_ROLE_META[session.role];
  const showDisplayAndUsername =
    session.displayName.trim().toLowerCase() !== session.username.trim().toLowerCase();

  return (
    <div className="min-h-screen pb-14">
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl dark:bg-cyan-500 dark:text-slate-950"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Standalone Admin Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-white/10 dark:bg-night/90">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="ktit-admin-badge grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                  KTIT Admin CRM
                </h1>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold leading-none ${roleMeta.badgeClass}`}
                >
                  {roleMeta.label}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                {showDisplayAndUsername ? (
                  <>
                    <strong>{session.displayName}</strong>{' '}
                    <span className="font-mono text-[10px] opacity-80">(@{session.username})</span>
                  </>
                ) : (
                  <strong>@{session.username}</strong>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleHeaderRefresh}
              disabled={accessibleSections.length === 0 || activeSectionLoading}
              title="Tải lại dữ liệu mới nhất từ Google Sheet cho tab đang mở"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 sm:px-3"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${activeSectionLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>

            {allowManageAdmins && (
              <button
                type="button"
                onClick={() => setAdminUsersOpen(true)}
                title="Quản lý tài khoản Admin & phân quyền (Tab Admin_List)"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 sm:px-3"
              >
                <UserCog className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Tài khoản</span>
              </button>
            )}

            {allowLogs && (
              <button
                type="button"
                onClick={handleOpenAdminLogs}
                title="Xem nhật ký hoạt động Admin (Tab Admin_Log)"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 sm:px-3"
              >
                <History className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Nhật ký</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPassModalOpen(true)}
              title="Đổi mật khẩu cá nhân"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 sm:px-3"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Đổi MK</span>
            </button>

            <ThemeToggle theme={theme} onSelectTheme={setTheme} isAdminMode />

            <button
              type="button"
              onClick={() => handleLogout(undefined, 'manual')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 sm:px-3"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] space-y-6 px-4 pt-6 sm:px-6">
        {/* Thanh chuyển phân khu theo quyền (ẩn tab không có quyền, giữ nguyên Keep-Alive) */}
        {(() => {
          const allSectionTabs: Array<{
            id: AdminSection;
            label: string;
            icon: typeof Users;
          }> = [
            { id: 'customers', label: 'Khách hàng', icon: Users },
            { id: 'vault', label: 'Tài khoản gốc', icon: KeyRound },
            { id: 'pricing', label: 'Bảng giá', icon: Tags },
            { id: 'config', label: 'Cấu hình', icon: Settings },
          ];
          const visibleSectionTabs = allSectionTabs.filter((tab) =>
            accessibleSections.includes(tab.id),
          );

          if (visibleSectionTabs.length === 0) {
            return (
              <div className="cyber-pricing-card rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-white/15 dark:bg-zinc-900/70">
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Tài khoản chưa được cấp quyền xem phân khu nào
                </p>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
                  Hãy liên hệ Chủ shop để mở quyền truy cập các tab quản trị phù hợp
                  {allowLogs ? ', hoặc mở mục Nhật ký ở góc trên.' : '.'}
                </p>
              </div>
            );
          }

          const activeSectionIdx = Math.max(
            0,
            visibleSectionTabs.findIndex((t) => t.id === adminSection),
          );
          const containerCls =
            visibleSectionTabs.length === 1
              ? 'ktit-seg-track inline-flex w-auto gap-1'
              : 'ktit-seg-track grid w-full grid-cols-2 gap-1 sm:inline-flex sm:w-auto';

          return (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SlidingSegmentBar
                ariaLabel="Chuyển phân khu quản trị"
                selectedIndex={activeSectionIdx}
                onSelect={(idx) => {
                  const target = visibleSectionTabs[idx];
                  if (target) selectAdminSection(target.id);
                }}
                options={visibleSectionTabs.map((tab) => {
                  const Icon = tab.icon;
                  return {
                    id: tab.id,
                    label: (
                      <>
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{tab.label}</span>
                      </>
                    ),
                  };
                })}
                containerClassName={containerCls}
                thumbClassName="is-themed"
                getButtonClassName={(isSelected) =>
                  `ktit-seg-btn inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-xs sm:gap-2 sm:px-4${
                    isSelected ? ' is-selected-text' : ''
                  }`
                }
              />
            </div>
          );
        })()}

        {/* Lazy-mount + Keep-Alive: chỉ tải 1 lần khi mở tab lần đầu, ẩn bằng CSS hidden khi đổi tab */}
        {canReadVault && mountedSections.vault && (
          <div className={adminSection === 'vault' ? '' : 'hidden'}>
            <VaultSection
              apiUrl={siteConfig.adminApiUrl}
              token={session.token}
              isActive={adminSection === 'vault'}
              readOnly={!canWriteVault}
              refreshSeq={refreshSeq.vault}
              onLoadingChange={handleVaultLoadingChange}
              onApiError={handleApiError}
              onToast={showToast}
            />
          </div>
        )}

        {canReadPricing && mountedSections.pricing && (
          <div className={adminSection === 'pricing' ? '' : 'hidden'}>
            <PricingEditorSection
              apiUrl={siteConfig.adminApiUrl}
              token={session.token}
              isActive={adminSection === 'pricing'}
              readOnly={!canWritePricing}
              refreshSeq={refreshSeq.pricing}
              onLoadingChange={handlePricingLoadingChange}
              onApiError={handleApiError}
              onToast={showToast}
            />
          </div>
        )}

        {canReadConfig && mountedSections.config && (
          <div className={adminSection === 'config' ? '' : 'hidden'}>
            <ConfigEditorSection
              apiUrl={siteConfig.adminApiUrl}
              token={session.token}
              isActive={adminSection === 'config'}
              readOnly={!canWriteConfig}
              refreshSeq={refreshSeq.config}
              onLoadingChange={handleConfigLoadingChange}
              onApiError={handleApiError}
              onToast={showToast}
              onConfigSaved={handleConfigSaved}
            />
          </div>
        )}

        {canReadCustomers && mountedSections.customers && (
          <div className={adminSection === 'customers' ? 'space-y-6' : 'hidden'}>
            {!canWriteCustomers && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-2.5 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300">
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100">
                  <Eye className="h-3 w-3" />
                  Chế độ chỉ xem
                </span>
                <span>
                  Bạn có thể tra cứu danh sách khách &amp; sao chép tin nhắc gia hạn; các nút thêm,
                  sửa, gia hạn và xóa đang được khóa.
                </span>
              </div>
            )}
            <DashboardCards stats={stats} />

        {listError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
            {listError}
          </div>
        )}

        {/* Service Tabs + Search + Filter + View Mode */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SlidingTrack
              activeIndex={SERVICE_TABS.indexOf(activeTab)}
              className="ktit-seg-track inline-flex gap-1"
            >
              {SERVICE_TABS.map((tab) => {
                const active = activeTab === tab;
                const style = TAB_BRAND_STYLES[tab];
                const count = records.filter((r) => r.tab === tab && r.customer.trim()).length;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`ktit-seg-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs${
                      active ? ' is-active' : ''
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                    <span>{tab}</span>
                    <span className="ktit-seg-badge num rounded-full px-1.5 py-0.5 text-[10px]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </SlidingTrack>

            <SlidingTrack
              activeIndex={viewLayout === 'groups' ? 0 : 1}
              className="ktit-seg-track inline-flex gap-0.5"
            >
              <button
                type="button"
                onClick={() => setViewLayout('groups')}
                className={`ktit-seg-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs${
                  viewLayout === 'groups' ? ' is-active' : ''
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Nhóm Family
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('flat')}
                className={`ktit-seg-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs${
                  viewLayout === 'flat' ? ' is-active' : ''
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Danh sách phẳng
              </button>
            </SlidingTrack>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo email khách, mail chủ, liên hệ..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:border-cyan-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: 'all', label: 'Tất cả', count: tabFilterCounts.all },
                  { id: 'expiring_0_10', label: 'Còn 0–10 ngày', count: tabFilterCounts.expiring_0_10 },
                  { id: 'expiring_10_20', label: 'Còn 10–20 ngày', count: tabFilterCounts.expiring_10_20 },
                  { id: 'expiring_20_30', label: 'Còn 20–30 ngày', count: tabFilterCounts.expiring_20_30 },
                  { id: 'expired', label: 'Đã quá hạn', count: tabFilterCounts.expired },
                  { id: 'empty', label: 'Slot trống', count: tabFilterCounts.empty },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === f.id
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-cyan-400/60 dark:bg-cyan-500/20 dark:text-cyan-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300'
                  }`}
                >
                  <span>{f.label}</span>
                  <span
                    className={`num rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      statusFilter === f.id
                        ? 'bg-white/20 text-white dark:bg-cyan-400/25 dark:text-cyan-100'
                        : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-zinc-400'
                    }`}
                  >
                    {f.count}
                  </span>
                </button>
              ))}

              <button
                type="button"
                disabled={bulkAllMatchedRecords.length === 0}
                onClick={() => setBulkReminderOpen(true)}
                title={`Mở danh sách gửi tin nhắc hàng loạt (${bulkFilterLabel}) kèm link VietQR`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-40 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
              >
                <BellRing className="h-3.5 w-3.5" />
                <span>Nhắc hàng loạt ({bulkTabMatchedRecords.length})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Customer List / Family Groups */}
        {loadingList && records.length === 0 ? (
          <div className="cyber-pricing-card rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-400 dark:border-white/10 dark:bg-gray-900">
            Đang tải dữ liệu khách hàng từ Google Sheet...
          </div>
        ) : filteredTabRecords.length === 0 ? (
          <div className="cyber-pricing-card rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-gray-900 dark:text-zinc-400">
            Không có dòng dữ liệu nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : viewLayout === 'groups' ? (
          <div className="space-y-4">
            {familyGroups.map((group) => (
              <section
                key={group.groupKey}
                className="cyber-pricing-card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-gray-900"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-400">
                      <Users className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        {group.code && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                            {group.code}
                          </span>
                        )}
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {group.ownerMail || '(Chưa gắn Mail chủ)'}
                        </h2>
                      </div>
                    </div>
                  </div>
                  <span className="num rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
                    {group.usedSlots}/{group.totalSlots} slot · còn {group.emptySlots} trống
                  </span>
                </div>

                <div className="space-y-2">
                  {group.records.map((rec) => (
                    <CustomerRow
                      key={rowKeyOf(rec)}
                      record={rec}
                      readOnly={!canWriteCustomers}
                      saving={savingRowKey === rowKeyOf(rec)}
                      onAddToSlot={(r) => setFormTarget({ mode: 'add', record: r })}
                      onEdit={(r) => setFormTarget({ mode: 'edit', record: r })}
                      onQuickRenew={(r, m) => setRenewTarget({ record: r, months: m })}
                      onInlineSavePrice={handleInlineSavePrice}
                      onMoveSlot={setMoveTarget}
                      onClearSlot={handleClearSlot}
                      onCopyReminder={handleCopyReminder}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredTabRecords.map((rec) => (
              <CustomerRow
                key={rowKeyOf(rec)}
                record={rec}
                showOwner
                readOnly={!canWriteCustomers}
                saving={savingRowKey === rowKeyOf(rec)}
                onAddToSlot={(r) => setFormTarget({ mode: 'add', record: r })}
                onEdit={(r) => setFormTarget({ mode: 'edit', record: r })}
                onQuickRenew={(r, m) => setRenewTarget({ record: r, months: m })}
                onInlineSavePrice={handleInlineSavePrice}
                onMoveSlot={setMoveTarget}
                onClearSlot={handleClearSlot}
                onCopyReminder={handleCopyReminder}
              />
            ))}
          </div>
        )}
          </div>
        )}
      </main>

      {/* Dialogs */}
      {canWriteCustomers && renewTarget && (
        <RenewDialog
          record={renewTarget.record}
          initialMonths={renewTarget.months}
          saving={savingRowKey === rowKeyOf(renewTarget.record)}
          onClose={() => setRenewTarget(null)}
          onConfirm={handleConfirmRenew}
        />
      )}

      {canWriteCustomers && formTarget && (
        <CustomerFormDialog
          mode={formTarget.mode}
          record={formTarget.record}
          saving={savingRowKey === rowKeyOf(formTarget.record)}
          onClose={() => setFormTarget(null)}
          onSave={handleSaveCustomerForm}
        />
      )}

      {canReadCustomers && bulkReminderOpen && (
        <BulkReminderDialog
          title={bulkFilterLabel}
          activeTab={activeTab}
          tabRecords={bulkTabMatchedRecords}
          allRecords={bulkAllMatchedRecords}
          reminderTemplate={effectiveReminderTemplate}
          onToast={showToast}
          onLogReminder={(target, detail) => {
            if (!tokenRef.current || !siteConfig.adminApiUrl) return;
            void adminLogActivity(siteConfig.adminApiUrl, tokenRef.current, {
              category: 'Khách hàng',
              action: 'Nhắc gia hạn',
              target,
              detail,
            });
          }}
          onClose={() => setBulkReminderOpen(false)}
        />
      )}

      {canWriteCustomers && moveTarget && (
        <MoveSlotDialog
          source={moveTarget}
          sameTabRecords={records.filter((r) => r.tab === moveTarget.tab)}
          saving={savingRowKey === rowKeyOf(moveTarget)}
          onConfirm={(payload) => void handleConfirmMoveSlot(payload)}
          onClose={() => setMoveTarget(null)}
        />
      )}

      {passModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={passBackdrop.onMouseDown}
          onClick={passBackdrop.onClick}
          role="dialog"
          aria-modal="true"
          aria-label="Đổi mật khẩu Admin"
        >
          <div className="cyber-pricing-card w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-gray-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Đổi mật khẩu Admin
              </h3>
              <button
                type="button"
                disabled={passSaving}
                onClick={() => {
                  if (!passSaving) setPassModalOpen(false);
                }}
                aria-label="Đóng"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Mật khẩu hiện tại
                </label>
                <input
                  type="password"
                  required
                  value={oldPass}
                  onChange={(e) => setOldPass(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Mật khẩu mới (tối thiểu {MIN_ADMIN_PASSWORD_LENGTH} ký tự)
                </label>
                <input
                  type="password"
                  required
                  minLength={MIN_ADMIN_PASSWORD_LENGTH}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={passSaving}
                  onClick={() => {
                    if (!passSaving) setPassModalOpen(false);
                  }}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40 dark:border-white/10 dark:text-zinc-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={passSaving}
                  className="ktit-admin-primary-btn rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950"
                >
                  {passSaving ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Quản lý tài khoản Admin (chỉ Chủ shop / super_admin) */}
      {allowManageAdmins && adminUsersOpen && (
        <AdminUsersModal
          apiUrl={siteConfig.adminApiUrl}
          session={session}
          onSelfSessionUpdated={saveSession}
          onApiError={handleApiError}
          onToast={showToast}
          onClose={() => setAdminUsersOpen(false)}
        />
      )}

      {/* Modal nhật ký hoạt động Admin (Tab Admin_Log) */}
      {allowLogs && adminLogOpen && (
        <AdminLogModal
          logs={adminLogs}
          total={adminLogTotal}
          loading={adminLogLoading}
          error={adminLogError}
          onRefresh={() => void fetchAdminLogs()}
          onClose={() => setAdminLogOpen(false)}
        />
      )}

      {/* Modal cảnh báo sắp tự động đăng xuất do không thao tác */}
      {warningSecondsLeft !== null && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Phiên làm việc sắp hết hạn"
        >
          <div className="cyber-pricing-card w-full max-w-sm rounded-2xl border border-amber-300/60 bg-white p-6 shadow-2xl dark:border-amber-400/40 dark:bg-gray-900">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
                <Clock className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Phiên làm việc sắp hết hạn
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Bạn không thao tác trong thời gian dài
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-2.5 text-center text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              Hệ thống sẽ tự động đăng xuất sau{' '}
              <strong className="num text-base font-extrabold">{warningSecondsLeft}s</strong>
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleIdleLogout}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
              >
                Đăng xuất ngay
              </button>
              <button
                type="button"
                onClick={keepAlive}
                className="ktit-admin-primary-btn rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-cyan-400 hover:to-teal-400"
              >
                Tiếp tục làm việc
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
