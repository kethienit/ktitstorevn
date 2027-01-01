import {
  KeyRound,
  Lock,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useBackdropClose } from '../hooks/useBackdropClose';
import {
  adminCreateUser,
  adminDeleteUser,
  adminListUsers,
  adminResetUserPassword,
  adminToggleUserStatus,
  adminUpdateUser,
} from '../lib/adminApi';
import { ADMIN_ROLE_META, ADMIN_TAB_META, isLastActiveSuperAdmin } from '../lib/rbac';
import type {
  AdminRole,
  AdminSession,
  AdminTabPermission,
  AdminUserRecord,
  AdminUserStatus,
} from '../types';
import { AdminUserFormDialog, type AdminUserFormMode } from './AdminUserFormDialog';

interface Props {
  apiUrl: string;
  session: AdminSession;
  onSelfSessionUpdated: (nextSession: AdminSession) => void;
  onApiError: (err: unknown) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

type StatusFilter = 'all' | 'active' | 'locked';

export function AdminUsersModal({
  apiUrl,
  session,
  onSelfSessionUpdated,
  onApiError,
  onToast,
  onClose,
}: Props) {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [formMode, setFormMode] = useState<AdminUserFormMode | null>(null);

  const backdrop = useBackdropClose(onClose, saving || formMode !== null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminListUsers(apiUrl, session.token);
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách tài khoản Admin.');
      onApiError(err);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, session.token, onApiError]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !formMode) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, saving, formMode]);

  const counts = useMemo(() => {
    let active = 0;
    let locked = 0;
    for (const u of users) {
      if (u.status === 'locked') locked += 1;
      else active += 1;
    }
    return { all: users.length, active, locked };
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      const roleLabel = ADMIN_ROLE_META[u.role].label.toLowerCase();
      return (
        u.username.includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        roleLabel.includes(q) ||
        u.role.includes(q)
      );
    });
  }, [users, query, statusFilter]);

  const handleCreate = async (payload: {
    username: string;
    displayName: string;
    password: string;
    role: AdminRole;
    allowedTabs: AdminTabPermission[];
  }) => {
    setSaving(true);
    try {
      const res = await adminCreateUser(apiUrl, session.token, payload);
      setUsers(res.users);
      setFormMode(null);
      onToast(`Đã tạo tài khoản @${payload.username}`);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (payload: {
    row: number;
    targetUsername: string;
    username: string;
    displayName: string;
    role: AdminRole;
    allowedTabs: AdminTabPermission[];
    status: AdminUserStatus;
  }) => {
    setSaving(true);
    try {
      const res = await adminUpdateUser(apiUrl, session.token, payload);
      setUsers(res.users);
      if (res.refreshedSession) {
        onSelfSessionUpdated(res.refreshedSession);
      }
      setFormMode(null);
      onToast(
        payload.targetUsername !== payload.username
          ? `Đã đổi username @${payload.targetUsername} → @${payload.username}`
          : `Đã cập nhật tài khoản @${payload.username}`,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (
    row: number,
    expectedUsername: string,
    newPassword: string,
  ) => {
    setSaving(true);
    try {
      const res = await adminResetUserPassword(
        apiUrl,
        session.token,
        row,
        expectedUsername,
        newPassword,
      );
      setUsers(res.users);
      if (res.refreshedSession) {
        onSelfSessionUpdated(res.refreshedSession);
      }
      setFormMode(null);
      onToast('Đã đặt lại mật khẩu & thu hồi phiên cũ');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (user: AdminUserRecord) => {
    if (saving) return;
    const locking = user.status === 'active';
    if (
      locking &&
      !window.confirm(
        `Khóa tài khoản @${user.username} (${user.displayName})? Phiên đăng nhập hiện tại của họ sẽ bị ngắt ngay lập tức.`,
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await adminToggleUserStatus(apiUrl, session.token, user.row, user.username);
      setUsers(res.users);
      onToast(locking ? `Đã khóa tài khoản @${user.username}` : `Đã mở khóa @${user.username}`);
    } catch (err) {
      onApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user: AdminUserRecord) => {
    if (saving) return;
    if (
      !window.confirm(
        `Xóa vĩnh viễn tài khoản @${user.username} (${user.displayName}) khỏi tab Admin_List?`,
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await adminDeleteUser(apiUrl, session.token, user.row, user.username);
      setUsers(res.users);
      onToast(`Đã xóa tài khoản @${user.username}`);
    } catch (err) {
      onApiError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-sm sm:p-5"
        onMouseDown={backdrop.onMouseDown}
        onClick={backdrop.onClick}
        role="dialog"
        aria-modal="true"
        aria-label="Quản lý tài khoản Admin (Admin_List)"
      >
        <div className="cyber-pricing-card flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-900">
          {/* Header */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 px-4 py-3.5 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <span className="ktit-admin-badge grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
                <UserCog className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Quản lý tài khoản (Tab Admin_List)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  {counts.active} đang hoạt động · {counts.locked} đang khóa · Phân quyền 5 vai trò
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={loading || saving}
                onClick={() => void fetchUsers()}
                title="Tải lại danh sách tài khoản"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Tải lại</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => setFormMode({ kind: 'create' })}
                className="ktit-admin-primary-btn inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Thêm tài khoản</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                aria-label="Đóng"
                className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Thanh lọc & tìm kiếm */}
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200/80 bg-slate-50/70 px-4 py-2.5 dark:border-white/10 dark:bg-white/[0.02]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Tất cả', count: counts.all },
                  { id: 'active', label: 'Hoạt động', count: counts.active },
                  { id: 'locked', label: 'Đã khóa', count: counts.locked },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                      active
                        ? 'ktit-admin-accent-btn border-blue-500/40 bg-blue-50 text-blue-700 dark:border-cyan-400/50 dark:bg-cyan-500/15 dark:text-cyan-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="num rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] dark:bg-white/10">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-[160px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm username, tên, vai trò..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs font-medium text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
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

          {/* Danh sách tài khoản */}
          <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-4">
            {error ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                {error}
              </div>
            ) : loading && users.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs font-semibold text-slate-500 dark:text-zinc-400">
                <RefreshCw className="h-5 w-5 animate-spin" />
                <span>Đang tải danh sách tài khoản...</span>
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-12 text-center text-xs font-semibold text-slate-500 dark:text-zinc-400">
                Không có tài khoản nào khớp bộ lọc.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filtered.map((user) => {
                  const roleMeta = ADMIN_ROLE_META[user.role];
                  const isSelf = user.username === session.username;
                  const lastSuper = isLastActiveSuperAdmin(users, user);
                  const isLocked = user.status === 'locked';

                  return (
                    <div
                      key={`${user.row}-${user.username}`}
                      className={`rounded-2xl border p-3.5 transition ${
                        isLocked
                          ? 'border-rose-200/80 bg-rose-50/40 dark:border-rose-500/25 dark:bg-rose-500/[0.04]'
                          : 'border-slate-200/80 bg-slate-50/70 dark:border-white/10 dark:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <strong className="text-sm font-extrabold text-slate-900 dark:text-white">
                              {user.displayName}
                            </strong>
                            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-zinc-400">
                              @{user.username}
                            </span>
                            {isSelf && (
                              <span className="rounded-md bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-cyan-500/20 dark:text-cyan-200">
                                Bạn
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${roleMeta.badgeClass}`}
                            >
                              {user.role === 'super_admin' && <ShieldCheck className="h-3 w-3" />}
                              {roleMeta.label}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                isLocked
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              }`}
                            >
                              {isLocked ? 'Đã khóa' : 'Hoạt động'}
                            </span>
                          </div>

                          {/* Chip các phân khu được cấp */}
                          <div className="flex flex-wrap items-center gap-1">
                            {user.allowedTabs.map((tab) => (
                              <span
                                key={tab}
                                className="rounded-md border border-slate-200/90 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300"
                              >
                                {ADMIN_TAB_META[tab].shortLabel}
                                {user.role === 'viewer' ||
                                (user.role === 'cs_staff' && tab === 'pricing')
                                  ? ' (xem)'
                                  : ''}
                              </span>
                            ))}
                            {user.role === 'super_admin' && (
                              <span className="rounded-md border border-amber-300/60 bg-amber-50/80 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200">
                                Quản lý Admin
                              </span>
                            )}
                          </div>

                          <p className="num text-[11px] text-slate-400 dark:text-zinc-500">
                            Đăng nhập gần nhất: {user.lastLogin || 'Chưa đăng nhập'} · Tạo lúc:{' '}
                            {user.createdAt || '—'}
                          </p>
                        </div>

                        {/* Nút thao tác (gọn đẹp trên cả Mobile 390px) */}
                        <div className="grid shrink-0 grid-cols-4 gap-1.5 sm:flex sm:items-center">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              setFormMode({
                                kind: 'edit',
                                user,
                                isLastSuperAdmin: lastSuper,
                                isSelf,
                              })
                            }
                            title="Sửa tên, username & phân quyền"
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 disabled:opacity-45 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span className="sm:hidden">Sửa</span>
                          </button>

                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => setFormMode({ kind: 'reset_password', user })}
                            title="Đặt lại mật khẩu"
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-amber-400 hover:text-amber-600 disabled:opacity-45 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span className="sm:hidden">MK</span>
                          </button>

                          <button
                            type="button"
                            disabled={saving || (lastSuper && !isLocked)}
                            onClick={() => void handleToggleStatus(user)}
                            title={
                              lastSuper && !isLocked
                                ? 'Không thể khóa Chủ shop đang hoạt động cuối cùng'
                                : isLocked
                                  ? 'Mở khóa tài khoản'
                                  : 'Khóa tài khoản tức thì'
                            }
                            className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              isLocked
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300'
                            }`}
                          >
                            {isLocked ? (
                              <Unlock className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                            <span className="sm:hidden">{isLocked ? 'Mở' : 'Khóa'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={saving || isSelf || lastSuper}
                            onClick={() => void handleDelete(user)}
                            title={
                              isSelf
                                ? 'Không thể tự xóa tài khoản đang đăng nhập'
                                : lastSuper
                                  ? 'Không thể xóa Chủ shop đang hoạt động cuối cùng'
                                  : 'Xóa tài khoản'
                            }
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span className="sm:hidden">Xóa</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {formMode && (
        <AdminUserFormDialog
          mode={formMode}
          saving={saving}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onResetPassword={handleResetPassword}
          onClose={() => setFormMode(null)}
        />
      )}
    </>
  );
}
