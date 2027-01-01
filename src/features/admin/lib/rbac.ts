import type {
  AdminPermissionMode,
  AdminPermissionTarget,
  AdminRole,
  AdminSection,
  AdminSession,
  AdminTabPermission,
  AdminUserRecord,
} from '../types';

export const MIN_ADMIN_PASSWORD_LENGTH = 6;
export const ADMIN_USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;

export const ALL_ADMIN_ROLES: readonly AdminRole[] = [
  'super_admin',
  'manager',
  'cs_staff',
  'pricing_editor',
  'viewer',
] as const;

export const ALL_ADMIN_TABS: readonly AdminTabPermission[] = [
  'customers',
  'vault',
  'pricing',
  'config',
  'logs',
] as const;

export const ALL_ADMIN_SECTIONS: readonly AdminSection[] = [
  'customers',
  'vault',
  'pricing',
  'config',
] as const;

export interface AdminRoleMeta {
  role: AdminRole;
  label: string;
  description: string;
  presetTabs: AdminTabPermission[];
  badgeClass: string;
}

export const ADMIN_ROLE_META: Record<AdminRole, AdminRoleMeta> = {
  super_admin: {
    role: 'super_admin',
    label: 'Chủ shop',
    description: 'Toàn quyền đọc/ghi mọi phân khu, xem Nhật ký & quản lý tài khoản Admin.',
    presetTabs: ['customers', 'vault', 'pricing', 'config', 'logs'],
    badgeClass:
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/45 dark:bg-amber-500/20 dark:text-amber-200',
  },
  manager: {
    role: 'manager',
    label: 'Quản lý',
    description: 'Đọc/ghi trên các tab được cấp & xem Nhật ký (không sửa Cấu hình & Admin).',
    presetTabs: ['customers', 'vault', 'pricing', 'logs'],
    badgeClass:
      'border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-400/45 dark:bg-violet-500/20 dark:text-violet-200',
  },
  cs_staff: {
    role: 'cs_staff',
    label: 'CSKH / Bán hàng',
    description: 'Đọc/ghi Khách hàng; Bảng giá ở chế độ chỉ xem để tra cứu báo giá.',
    presetTabs: ['customers', 'pricing'],
    badgeClass:
      'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/45 dark:bg-emerald-500/20 dark:text-emerald-200',
  },
  pricing_editor: {
    role: 'pricing_editor',
    label: 'Quản lý Bảng giá',
    description: 'Chuyên trách cập nhật sản phẩm, giá bán & kỳ hạn trên tab Bảng giá.',
    presetTabs: ['pricing'],
    badgeClass:
      'border-sky-300 bg-sky-50 text-sky-700 dark:border-cyan-400/45 dark:bg-cyan-500/20 dark:text-cyan-200',
  },
  viewer: {
    role: 'viewer',
    label: 'Chỉ xem',
    description: 'Chỉ xem 100% (Read-only) trên các phân khu được cấp, khóa toàn bộ thao tác ghi.',
    presetTabs: ['customers', 'pricing'],
    badgeClass:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-white/20 dark:bg-white/10 dark:text-zinc-200',
  },
};

export interface AdminTabMeta {
  id: AdminTabPermission;
  label: string;
  shortLabel: string;
}

export const ADMIN_TAB_META: Record<AdminTabPermission, AdminTabMeta> = {
  customers: { id: 'customers', label: 'Khách hàng', shortLabel: 'Khách hàng' },
  vault: { id: 'vault', label: 'Tài khoản gốc (2FA)', shortLabel: 'TK gốc' },
  pricing: { id: 'pricing', label: 'Bảng giá', shortLabel: 'Bảng giá' },
  config: { id: 'config', label: 'Cấu hình', shortLabel: 'Cấu hình' },
  logs: { id: 'logs', label: 'Nhật ký (Admin_Log)', shortLabel: 'Nhật ký' },
};

export function normalizeAdminUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidAdminUsername(raw: string): boolean {
  return ADMIN_USERNAME_RE.test(normalizeAdminUsername(raw));
}

export function isValidAdminPassword(raw: string): boolean {
  return raw.trim().length >= MIN_ADMIN_PASSWORD_LENGTH;
}

export function isValidAdminRole(raw: unknown): raw is AdminRole {
  return typeof raw === 'string' && raw in ADMIN_ROLE_META;
}

export function getRolePresetTabs(role: AdminRole): AdminTabPermission[] {
  return [...ADMIN_ROLE_META[role].presetTabs];
}

export function normalizeAllowedTabs(
  role: AdminRole,
  rawTabs: readonly string[] | string | undefined,
): AdminTabPermission[] {
  if (role === 'super_admin') {
    return [...ALL_ADMIN_TABS];
  }
  const items: string[] = Array.isArray(rawTabs)
    ? rawTabs
    : typeof rawTabs === 'string'
      ? rawTabs.trim().toLowerCase() === 'all'
        ? [...ALL_ADMIN_TABS]
        : rawTabs.split(/[\s,;]+/)
      : [];

  const set = new Set<string>();
  for (const item of items) {
    const clean = item.trim().toLowerCase();
    if ((ALL_ADMIN_TABS as readonly string[]).includes(clean)) {
      set.add(clean);
    }
  }
  return ALL_ADMIN_TABS.filter((tab) => set.has(tab));
}

/**
 * Kiểm tra quyền 2 lớp (tab + mode 'read' | 'write') đồng bộ 100% với Code.gs:
 * - `super_admin`: toàn quyền đọc/ghi mọi phân khu + quản lý Admin (`admins`).
 * - `admins`: CHỈ `super_admin`.
 * - `viewer`: chỉ xem 100% (`mode === 'write'` luôn false).
 * - `cs_staff`: tab `pricing` luôn chỉ xem (`mode === 'write'` luôn false).
 * - `logs`: chỉ hỗ trợ `read` (không có thao tác ghi trực tiếp).
 */
export function hasTabPermission(
  session: Pick<AdminSession, 'role' | 'allowedTabs'> | null | undefined,
  tab: AdminPermissionTarget,
  mode: AdminPermissionMode = 'read',
): boolean {
  if (!session) return false;
  if (session.role === 'super_admin') return true;
  if (tab === 'admins') return false;
  if (!session.allowedTabs.includes(tab)) return false;
  if (mode === 'read') return true;
  if (session.role === 'viewer') return false;
  if (session.role === 'cs_staff' && tab === 'pricing') return false;
  if (tab === 'logs') return false;
  return true;
}

export function canManageAdmins(
  session: Pick<AdminSession, 'role' | 'allowedTabs'> | null | undefined,
): boolean {
  return hasTabPermission(session, 'admins', 'write');
}

export function canViewLogs(
  session: Pick<AdminSession, 'role' | 'allowedTabs'> | null | undefined,
): boolean {
  return hasTabPermission(session, 'logs', 'read');
}

export function getAccessibleSections(
  session: Pick<AdminSession, 'role' | 'allowedTabs'> | null | undefined,
): AdminSection[] {
  if (!session) return [];
  return ALL_ADMIN_SECTIONS.filter((sec) => hasTabPermission(session, sec, 'read'));
}

export function isLastActiveSuperAdmin(
  users: readonly AdminUserRecord[],
  target: Pick<AdminUserRecord, 'row' | 'role' | 'status'>,
): boolean {
  if (target.role !== 'super_admin' || target.status !== 'active') return false;
  const others = users.filter(
    (u) => u.row !== target.row && u.role === 'super_admin' && u.status === 'active',
  );
  return others.length === 0;
}
