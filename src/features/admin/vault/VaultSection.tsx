import { Eye, KeyRound, Plus, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SlidingTrack } from '../../../components/ui/SlidingTrack';
import { getTotpRemainingSeconds } from './lib/totp';
import {
  vaultAddAccount,
  vaultDeleteAccount,
  vaultListAccounts,
  vaultUpdateAccount,
} from './lib/vaultApi';
import { VaultAccountCard } from './components/VaultAccountCard';
import { VaultFormDialog } from './components/VaultFormDialog';
import { VAULT_TABS, type VaultAccountInput, type VaultAccountRecord, type VaultTabName } from './types';

interface Props {
  apiUrl: string;
  token: string;
  isActive?: boolean;
  readOnly?: boolean;
  refreshSeq?: number;
  onLoadingChange?: (loading: boolean) => void;
  onApiError: (err: unknown) => void;
  onToast: (msg: string) => void;
}

const VAULT_TAB_STYLES: Record<
  VaultTabName,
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

export function VaultSection({
  apiUrl,
  token,
  isActive = true,
  readOnly = false,
  refreshSeq = 0,
  onLoadingChange,
  onApiError,
  onToast,
}: Props) {
  const [records, setRecords] = useState<VaultAccountRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<VaultTabName>('YTB VN');
  const [query, setQuery] = useState('');
  const [formState, setFormState] = useState<{
    mode: 'add' | 'edit';
    record?: VaultAccountRecord;
  } | null>(null);

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const hasLoadedRef = useRef(false);
  const lastRefreshSeqRef = useRef(refreshSeq);
  const fetchReqIdRef = useRef(0);

  // Đồng hồ TOTP 1 giây chỉ chạy khi tab đang hiển thị & tab trình duyệt không bị ẩn (tự cập nhật tức thì khi quay lại)
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!isActive) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 1000);
    const onVisibility = () => {
      if (!document.hidden) setNowMs(Date.now());
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isActive]);

  useEffect(() => {
    onLoadingChange?.(loading);
  }, [loading, onLoadingChange]);

  const totpWindow = Math.floor(nowMs / 30_000);
  const remainingSec = getTotpRemainingSeconds(nowMs);

  const fetchVault = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (!apiUrl || !activeToken) return;
    const reqId = ++fetchReqIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await vaultListAccounts(apiUrl, activeToken);
      if (reqId !== fetchReqIdRef.current) return;
      setRecords(res.items);
    } catch (err) {
      if (reqId !== fetchReqIdRef.current) return;
      const msg = err instanceof Error ? err.message : 'Không tải được Kho tài khoản gốc.';
      setError(msg);
      onApiError(err);
    } finally {
      if (reqId === fetchReqIdRef.current) {
        setLoading(false);
      }
    }
  }, [apiUrl, onApiError]);

  // Chỉ tải 1 lần duy nhất khi tab được mở lần đầu trong phiên
  useEffect(() => {
    if (hasLoadedRef.current || !apiUrl || !tokenRef.current) return;
    hasLoadedRef.current = true;
    void fetchVault();
  }, [apiUrl, fetchVault]);

  // Tải lại khi bấm nút Làm mới trên Header của Admin
  useEffect(() => {
    if (refreshSeq === lastRefreshSeqRef.current) return;
    lastRefreshSeqRef.current = refreshSeq;
    void fetchVault();
  }, [refreshSeq, fetchVault]);

  const filtered = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return records.filter((r) => {
      if (r.tab !== activeTab) return false;
      if (!kw) return true;
      return `${r.name} ${r.code} ${r.familyOwner} ${r.email} ${r.country} ${r.card} ${r.capacity} ${r.planType} ${r.source}`
        .toLowerCase()
        .includes(kw);
    });
  }, [records, activeTab, query]);

  const totalWith2fa = useMemo(
    () => records.filter((r) => r.totpSecret.trim().length > 0).length,
    [records],
  );

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    onToast(`Đã sao chép ${label}`);
  };

  const handleSave = async (data: VaultAccountInput) => {
    const key = data.row ? `${data.tab}:${data.row}` : 'new';
    setSavingKey(key);
    try {
      if (formState?.mode === 'edit' && data.row) {
        await vaultUpdateAccount(apiUrl, token, {
          ...data,
          row: data.row,
          expectedEmail: formState.record?.email,
          expectedName: formState.record?.name,
        });
        onToast(`Đã cập nhật tài khoản dòng #${data.row}`);
      } else {
        const res = await vaultAddAccount(apiUrl, token, data);
        onToast(`Đã thêm tài khoản mới vào ${data.tab}${res.row ? ` (dòng #${res.row})` : ''}`);
      }
      setFormState(null);
      await fetchVault();
    } catch (err) {
      onApiError(err);
    } finally {
      setSavingKey(null);
    }
  };

  const handleDelete = async (record: VaultAccountRecord) => {
    const warning = record.sharedCreds
      ? '\n(Lưu ý: Dòng này đang dùng chung Email/Mật khẩu/2FA — hệ thống chỉ xóa thông tin riêng của dòng này và giữ nguyên tài khoản dùng chung.)'
      : '\n(Hệ thống chỉ xóa trắng dữ liệu trên dòng này, giữ nguyên công thức cột Thời gian còn lại.)';
    const ok = window.confirm(
      `Xóa tài khoản "${record.name || record.code || record.email}" tại dòng #${record.row} (${record.tab})?${warning}`,
    );
    if (!ok) return;

    const key = `${record.tab}:${record.row}`;
    setSavingKey(key);
    try {
      await vaultDeleteAccount(apiUrl, token, {
        tab: record.tab,
        row: record.row,
        expectedEmail: record.email,
        expectedName: record.name,
      });
      onToast(`Đã xóa trắng dòng #${record.row} (${record.tab})`);
      await fetchVault();
    } catch (err) {
      onApiError(err);
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Thẻ tóm tắt nhanh Kho tài khoản gốc */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="cyber-pricing-card rounded-2xl border border-slate-200/80 bg-white/90 p-4 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-zinc-400">
            <span>Tổng tài khoản gốc</span>
            <KeyRound className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
          </div>
          <div className="num mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {records.length}
          </div>
        </div>
        <div className="cyber-pricing-card rounded-2xl border border-slate-200/80 bg-white/90 p-4 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-zinc-400">
            <span>Có mã 2FA (TOTP)</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="num mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {totalWith2fa}
          </div>
        </div>
        <div className="cyber-pricing-card rounded-2xl border border-slate-200/80 bg-white/90 p-4 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Đang xem</div>
          <div className="mt-1.5 text-lg font-extrabold text-slate-900 dark:text-white">
            {activeTab} ({filtered.length})
          </div>
        </div>
        <div className="cyber-pricing-card rounded-2xl border border-slate-200/80 bg-white/90 p-4 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
            Chu kỳ TOTP hiện tại
          </div>
          <div className="num mt-1.5 text-2xl font-extrabold text-cyan-600 dark:text-cyan-400">
            {remainingSec}s
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* 3 tab con + Tìm kiếm + Thêm mới + Làm mới */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SlidingTrack
            activeIndex={VAULT_TABS.indexOf(activeTab)}
            className="ktit-seg-track inline-flex gap-1"
          >
            {VAULT_TABS.map((tab) => {
              const active = activeTab === tab;
              const style = VAULT_TAB_STYLES[tab];
              const count = records.filter((r) => r.tab === tab).length;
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

          <div className="flex items-center gap-2">
            {readOnly && (
              <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/70 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200">
                <Eye className="h-3.5 w-3.5" />
                Chế độ chỉ xem
              </span>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchVault()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setFormState({ mode: 'add' })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:from-cyan-400 hover:to-teal-400"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm tài khoản
              </button>
            )}
          </div>
        </div>

        <div className="relative sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo Tên, Mã, Email, Chủ Family, Nguồn..."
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
      </div>

      {/* Danh sách thẻ tài khoản */}
      {loading && records.length === 0 ? (
        <div className="cyber-pricing-card rounded-2xl border border-slate-200/80 bg-white/80 py-14 text-center text-sm font-medium text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400">
          Đang tải Kho tài khoản gốc từ MK KTIT APP...
        </div>
      ) : filtered.length === 0 ? (
        <div className="cyber-pricing-card rounded-2xl border border-dashed border-slate-200 bg-white/80 py-14 text-center text-sm font-medium text-slate-500 dark:border-white/15 dark:bg-white/[0.02] dark:text-zinc-400">
          {query
            ? `Không tìm thấy tài khoản nào khớp với "${query}" trong tab ${activeTab}.`
            : `Chưa có tài khoản nào trong tab ${activeTab}.`}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rec) => (
            <VaultAccountCard
              key={`${rec.tab}:${rec.row}`}
              record={rec}
              totpWindow={totpWindow}
              remainingSec={remainingSec}
              saving={savingKey === `${rec.tab}:${rec.row}`}
              readOnly={readOnly}
              onEdit={(r) => setFormState({ mode: 'edit', record: r })}
              onDelete={(r) => void handleDelete(r)}
              onCopy={(label, value) => void handleCopy(label, value)}
            />
          ))}
        </div>
      )}

      {isActive && !readOnly && formState && (
        <VaultFormDialog
          mode={formState.mode}
          tab={formState.record?.tab ?? activeTab}
          record={formState.record}
          saving={Boolean(savingKey)}
          onClose={() => setFormState(null)}
          onSave={(data) => void handleSave(data)}
        />
      )}
    </div>
  );
}
