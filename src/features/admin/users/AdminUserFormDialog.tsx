import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useBackdropClose } from '../hooks/useBackdropClose';
import {
  ADMIN_ROLE_META,
  ADMIN_TAB_META,
  ALL_ADMIN_ROLES,
  ALL_ADMIN_TABS,
  getRolePresetTabs,
  isValidAdminPassword,
  isValidAdminUsername,
  MIN_ADMIN_PASSWORD_LENGTH,
  normalizeAdminUsername,
  normalizeAllowedTabs,
} from '../lib/rbac';
import type { AdminRole, AdminTabPermission, AdminUserRecord, AdminUserStatus } from '../types';

export type AdminUserFormMode =
  | { kind: 'create' }
  | { kind: 'edit'; user: AdminUserRecord; isLastSuperAdmin: boolean; isSelf: boolean }
  | { kind: 'reset_password'; user: AdminUserRecord };

interface Props {
  mode: AdminUserFormMode;
  saving: boolean;
  onCreate: (payload: {
    username: string;
    displayName: string;
    password: string;
    role: AdminRole;
    allowedTabs: AdminTabPermission[];
  }) => Promise<void>;
  onUpdate: (payload: {
    row: number;
    targetUsername: string;
    username: string;
    displayName: string;
    role: AdminRole;
    allowedTabs: AdminTabPermission[];
    status: AdminUserStatus;
  }) => Promise<void>;
  onResetPassword: (row: number, expectedUsername: string, newPassword: string) => Promise<void>;
  onClose: () => void;
}

export function AdminUserFormDialog({
  mode,
  saving,
  onCreate,
  onUpdate,
  onResetPassword,
  onClose,
}: Props) {
  const backdrop = useBackdropClose(onClose, saving);

  const [username, setUsername] = useState(() =>
    mode.kind === 'edit' ? mode.user.username : '',
  );
  const [displayName, setDisplayName] = useState(() =>
    mode.kind === 'edit' ? mode.user.displayName : '',
  );
  const [role, setRole] = useState<AdminRole>(() =>
    mode.kind === 'edit' ? mode.user.role : 'cs_staff',
  );
  const [allowedTabs, setAllowedTabs] = useState<AdminTabPermission[]>(() =>
    mode.kind === 'edit'
      ? normalizeAllowedTabs(mode.user.role, mode.user.allowedTabs)
      : getRolePresetTabs('cs_staff'),
  );
  const [status, setStatus] = useState<AdminUserStatus>(() =>
    mode.kind === 'edit' ? mode.user.status : 'active',
  );
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const handleSelectRole = (nextRole: AdminRole) => {
    if (mode.kind === 'edit' && mode.isLastSuperAdmin && nextRole !== 'super_admin') {
      return;
    }
    setRole(nextRole);
    setAllowedTabs(getRolePresetTabs(nextRole));
    setFormError(null);
  };

  const toggleTab = (tab: AdminTabPermission) => {
    if (role === 'super_admin') return;
    setAllowedTabs((prev) =>
      prev.includes(tab) ? prev.filter((t) => t !== tab) : normalizeAllowedTabs(role, [...prev, tab]),
    );
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError(null);

    if (mode.kind === 'reset_password') {
      if (!isValidAdminPassword(password)) {
        setFormError(`Mật khẩu mới cần tối thiểu ${MIN_ADMIN_PASSWORD_LENGTH} ký tự.`);
        return;
      }
      try {
        await onResetPassword(mode.user.row, mode.user.username, password);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Đặt lại mật khẩu thất bại.');
      }
      return;
    }

    const cleanUser = normalizeAdminUsername(username);
    if (!isValidAdminUsername(cleanUser)) {
      setFormError('Tên đăng nhập gồm chữ thường, số, ".", "_", "-" (3–32 ký tự, bắt đầu bằng chữ hoặc số).');
      return;
    }
    if (!displayName.trim()) {
      setFormError('Vui lòng nhập tên hiển thị.');
      return;
    }
    const finalTabs = normalizeAllowedTabs(role, allowedTabs);
    if (role !== 'super_admin' && finalTabs.length === 0) {
      setFormError('Tài khoản cần được cấp ít nhất 1 phân khu.');
      return;
    }

    if (mode.kind === 'create') {
      if (!isValidAdminPassword(password)) {
        setFormError(`Mật khẩu cần tối thiểu ${MIN_ADMIN_PASSWORD_LENGTH} ký tự.`);
        return;
      }
      try {
        await onCreate({
          username: cleanUser,
          displayName: displayName.trim(),
          password,
          role,
          allowedTabs: finalTabs,
        });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Tạo tài khoản thất bại.');
      }
      return;
    }

    try {
      await onUpdate({
        row: mode.user.row,
        targetUsername: mode.user.username,
        username: cleanUser,
        displayName: displayName.trim(),
        role,
        allowedTabs: finalTabs,
        status,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Cập nhật tài khoản thất bại.');
    }
  };

  const isReset = mode.kind === 'reset_password';
  const isEdit = mode.kind === 'edit';
  const isLastSuper = isEdit && mode.isLastSuperAdmin;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={
        isReset
          ? 'Đặt lại mật khẩu tài khoản'
          : isEdit
            ? 'Chỉnh sửa tài khoản quản trị'
            : 'Thêm tài khoản quản trị mới'
      }
    >
      <div className="cyber-pricing-card flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="ktit-admin-badge grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
              {isReset ? (
                <KeyRound className="h-4 w-4" />
              ) : isEdit ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isReset
                  ? `Đặt lại mật khẩu · @${mode.user.username}`
                  : isEdit
                    ? `Chỉnh sửa · @${mode.user.username}`
                    : 'Thêm tài khoản quản trị'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {isReset
                  ? 'Phiên đăng nhập cũ của tài khoản này sẽ bị thu hồi ngay lập tức'
                  : 'Mật khẩu được băm salt + SHA-256 trước khi lưu vào Admin_List'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
              {formError}
            </div>
          )}

          {isReset ? (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-zinc-200">
                Mật khẩu mới (tối thiểu {MIN_ADMIN_PASSWORD_LENGTH} ký tự)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={MIN_ADMIN_PASSWORD_LENGTH}
                  required
                  autoFocus
                  placeholder="Nhập mật khẩu mới..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-zinc-200">
                    Tên đăng nhập (username) *
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder="vd: nv_huy"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                  />
                  <p className="mt-1 text-[10px] text-slate-400 dark:text-zinc-500">
                    3–32 ký tự (a–z, 0–9, `.`, `_`, `-`; bắt đầu bằng chữ/số)
                    {isEdit && mode.isSelf ? ' (có thể đổi tên đăng nhập của chính bạn)' : ''}
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-zinc-200">
                    Tên hiển thị *
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="vd: Huy CSKH"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                  />
                </div>
              </div>

              {mode.kind === 'create' && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-zinc-200">
                    Mật khẩu khởi tạo (tối thiểu {MIN_ADMIN_PASSWORD_LENGTH} ký tự) *
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={MIN_ADMIN_PASSWORD_LENGTH}
                      required
                      placeholder="Nhập mật khẩu..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-10 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Chọn 1 trong 5 Vai trò (Preset tự động tick tab) */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-zinc-200">
                  Vai trò (Role) — chọn để điền nhanh quyền mẫu
                </label>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {ALL_ADMIN_ROLES.map((r) => {
                    const meta = ADMIN_ROLE_META[r];
                    const selected = role === r;
                    const disabled = isLastSuper && r !== 'super_admin';
                    return (
                      <button
                        key={r}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectRole(r)}
                        title={
                          disabled
                            ? 'Không thể hạ quyền Chủ shop đang hoạt động cuối cùng'
                            : meta.description
                        }
                        className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                          selected
                            ? 'ktit-admin-kpi-active border-blue-500/60 bg-blue-50/80 ring-1 ring-blue-400/30 dark:border-cyan-400/60 dark:bg-cyan-500/15'
                            : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20'
                        } disabled:cursor-not-allowed disabled:opacity-45`}
                      >
                        <div className="flex w-full items-center justify-between gap-1.5">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {meta.label}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                          >
                            {r}
                          </span>
                        </div>
                        <span className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">
                          {meta.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tick tùy chỉnh từng tab được phép */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                    Phân khu được phép truy cập
                  </label>
                  {role === 'super_admin' && (
                    <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                      Chủ shop luôn mở toàn bộ quyền
                    </span>
                  )}
                  {role === 'viewer' && (
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                      Khóa chế độ Chỉ xem (Read-only)
                    </span>
                  )}
                  {role === 'cs_staff' && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                      Bảng giá tự động khóa Chỉ xem
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ALL_ADMIN_TABS.map((tab) => {
                    const checked = role === 'super_admin' || allowedTabs.includes(tab);
                    const locked = role === 'super_admin';
                    return (
                      <button
                        key={tab}
                        type="button"
                        disabled={locked}
                        onClick={() => toggleTab(tab)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          checked
                            ? 'ktit-admin-accent-btn border-blue-500/45 bg-blue-50 text-blue-700 dark:border-cyan-400/50 dark:bg-cyan-500/15 dark:text-cyan-200'
                            : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400'
                        } disabled:cursor-default disabled:opacity-80`}
                      >
                        <span
                          className={`grid h-3.5 w-3.5 place-items-center rounded text-[10px] ${
                            checked
                              ? 'bg-current/15 font-black'
                              : 'border border-slate-300 dark:border-white/25'
                          }`}
                        >
                          {checked ? '✓' : ''}
                        </span>
                        <span>{ADMIN_TAB_META[tab].label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {isEdit && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-zinc-100">
                      Trạng thái tài khoản
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {isLastSuper
                        ? 'Chủ shop hoạt động cuối cùng không thể tự khóa.'
                        : 'Khóa tài khoản sẽ ngắt phiên đăng nhập ngay lập tức.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isLastSuper}
                    onClick={() => setStatus((s) => (s === 'active' ? 'locked' : 'active'))}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                      status === 'active'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-300'
                    }`}
                  >
                    {status === 'active' ? 'Đang hoạt động' : 'Đang bị khóa'}
                  </button>
                </div>
              )}
            </>
          )}

          {/* Footer buttons */}
          <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-3.5 dark:border-white/10">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="ktit-admin-primary-btn rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950"
            >
              {saving
                ? 'Đang lưu...'
                : isReset
                  ? 'Cập nhật mật khẩu'
                  : isEdit
                    ? 'Lưu thay đổi'
                    : 'Tạo tài khoản'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
