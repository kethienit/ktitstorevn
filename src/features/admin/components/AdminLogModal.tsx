import {
  History,
  KeyRound,
  Monitor,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Tags,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useBackdropClose } from '../hooks/useBackdropClose';
import type { AdminLogEntry } from '../lib/adminApi';

interface Props {
  logs: AdminLogEntry[];
  total: number;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onClose: () => void;
}

type CategoryFilter =
  | 'all'
  | 'Khách hàng'
  | 'Tài khoản gốc'
  | 'Bảng giá'
  | 'Cấu hình'
  | 'Bảo mật';

function actionBadgeClass(category: string, action: string): string {
  if (/thất bại|khóa/i.test(action)) {
    return 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300';
  }
  if (/xóa/i.test(action)) {
    return 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300';
  }
  if (/thêm|đăng nhập/i.test(action)) {
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
  }
  if (/gia hạn|chuyển nhóm|nhắc/i.test(action)) {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300';
  }
  if (category === 'Bảo mật') {
    return 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300';
  }
  if (category === 'Tài khoản gốc') {
    return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300';
  }
  if (category === 'Bảng giá') {
    return 'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300';
  }
  if (category === 'Cấu hình') {
    return 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300';
  }
  return 'bg-blue-100 text-blue-700 dark:bg-cyan-500/20 dark:text-cyan-200';
}

export function AdminLogModal({ logs, total, loading, error, onRefresh, onClose }: Props) {
  const backdrop = useBackdropClose(onClose);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const counts = useMemo(() => {
    let customers = 0;
    let vault = 0;
    let pricing = 0;
    let config = 0;
    let security = 0;
    for (const item of logs) {
      if (item.category === 'Khách hàng') customers += 1;
      else if (item.category === 'Tài khoản gốc') vault += 1;
      else if (item.category === 'Bảng giá') pricing += 1;
      else if (item.category === 'Cấu hình') config += 1;
      else if (item.category === 'Bảo mật') security += 1;
    }
    return { all: logs.length, customers, vault, pricing, config, security };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        entry.target.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.user.toLowerCase().includes(q) ||
        entry.device.toLowerCase().includes(q) ||
        entry.time.toLowerCase().includes(q)
      );
    });
  }, [logs, categoryFilter, query]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label="Nhật ký hoạt động Admin CRM (Admin_Log)"
    >
      <div className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="ktit-admin-badge grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-300">
              <History className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Nhật ký hoạt động (Tab Admin_Log)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {total > logs.length
                  ? `Hiển thị ${logs.length} / ${total} dòng gần nhất (lưu toàn bộ trên Sheet)`
                  : `Tổng cộng ${total} dòng lịch sử`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title="Tải lại nhật ký từ Google Sheet"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Tải lại</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Bộ lọc & Tìm kiếm */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200/80 bg-slate-50/70 px-4 py-2.5 dark:border-white/10 dark:bg-white/[0.02]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'Tất cả', count: counts.all },
                { id: 'Khách hàng', label: 'Khách hàng', count: counts.customers },
                { id: 'Tài khoản gốc', label: 'Tài khoản gốc', count: counts.vault },
                { id: 'Bảng giá', label: 'Bảng giá', count: counts.pricing },
                { id: 'Cấu hình', label: 'Cấu hình', count: counts.config },
                { id: 'Bảo mật', label: 'Bảo mật', count: counts.security },
              ] as const
            ).map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                    active
                      ? 'border-blue-500/40 bg-blue-50 text-blue-700 dark:border-cyan-400/50 dark:bg-cyan-500/15 dark:text-cyan-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300'
                  }`}
                >
                  {tab.id === 'Khách hàng' && <Users className="h-3 w-3" />}
                  {tab.id === 'Tài khoản gốc' && <KeyRound className="h-3 w-3" />}
                  {tab.id === 'Bảng giá' && <Tags className="h-3 w-3" />}
                  {tab.id === 'Cấu hình' && <Settings className="h-3 w-3" />}
                  {tab.id === 'Bảo mật' && <ShieldAlert className="h-3 w-3" />}
                  <span>{tab.label}</span>
                  <span className="num rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] dark:bg-white/10">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm email, hành động, chi tiết..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs font-medium text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-white dark:focus:border-cyan-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa từ khóa"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Nội dung danh sách log */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          ) : loading && logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs font-semibold text-slate-500 dark:text-zinc-400">
              <RefreshCw className="h-5 w-5 animate-spin" />
              <span>Đang tải nhật ký từ Google Sheet...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-xs font-semibold text-slate-500 dark:text-zinc-400">
              {logs.length === 0
                ? 'Chưa có hoạt động nào được ghi vào tab Admin_Log.'
                : 'Không có dòng nhật ký nào khớp bộ lọc hiện tại.'}
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((entry, idx) => (
                <div
                  key={`${entry.time}-${entry.action}-${entry.target}-${idx}`}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${actionBadgeClass(
                          entry.category,
                          entry.action,
                        )}`}
                      >
                        {entry.action}
                      </span>
                      <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-white/10 dark:text-zinc-300">
                        {entry.category || 'Hệ thống'}
                      </span>
                      <strong className="break-all text-slate-900 dark:text-white">
                        {entry.target}
                      </strong>
                    </div>
                    <div className="num text-[11px] text-slate-400 dark:text-zinc-500">
                      {entry.time} · <span className="font-semibold">{entry.user}</span>
                    </div>
                  </div>
                  {entry.detail && (
                    <p className="mt-1.5 break-words text-[11px] leading-relaxed text-slate-600 dark:text-zinc-300">
                      {entry.detail}
                    </p>
                  )}
                  {entry.device && (
                    <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-slate-200/60 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-white/[0.05] dark:text-zinc-400">
                      <Monitor className="h-3 w-3 shrink-0" />
                      <span className="break-all">{entry.device}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
