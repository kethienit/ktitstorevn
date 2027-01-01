import { describe, expect, it } from 'vitest';
import type {
  AdminPermissionTarget,
  AdminRole,
  AdminSession,
  AdminUserRecord,
} from '../types';
import {
  ALL_ADMIN_TABS,
  canManageAdmins,
  canViewLogs,
  getAccessibleSections,
  getRolePresetTabs,
  hasTabPermission,
  isLastActiveSuperAdmin,
  isValidAdminPassword,
  isValidAdminRole,
  isValidAdminUsername,
  normalizeAdminUsername,
  normalizeAllowedTabs,
} from './rbac';

function makeSession(
  role: AdminRole,
  allowedTabs = getRolePresetTabs(role),
): Pick<AdminSession, 'role' | 'allowedTabs'> {
  return {
    role,
    allowedTabs: normalizeAllowedTabs(role, allowedTabs),
  };
}

describe('Admin RBAC — 5 roles & 2-layer read/write matrix', () => {
  it('cấp đúng preset tab mặc định cho cả 5 vai trò', () => {
    expect(getRolePresetTabs('super_admin')).toEqual([
      'customers',
      'vault',
      'pricing',
      'config',
      'logs',
    ]);
    expect(getRolePresetTabs('manager')).toEqual(['customers', 'vault', 'pricing', 'logs']);
    expect(getRolePresetTabs('cs_staff')).toEqual(['customers', 'pricing']);
    expect(getRolePresetTabs('pricing_editor')).toEqual(['pricing']);
    expect(getRolePresetTabs('viewer')).toEqual(['customers', 'pricing']);
  });

  it('super_admin có toàn quyền đọc/ghi mọi phân khu, Nhật ký và quản lý Admin', () => {
    const sess = makeSession('super_admin', []);
    const allTargets: AdminPermissionTarget[] = [
      'customers',
      'vault',
      'pricing',
      'config',
      'logs',
      'admins',
    ];
    for (const target of allTargets) {
      expect(hasTabPermission(sess, target, 'read')).toBe(true);
      expect(hasTabPermission(sess, target, 'write')).toBe(true);
    }
    expect(canManageAdmins(sess)).toBe(true);
    expect(canViewLogs(sess)).toBe(true);
    expect(getAccessibleSections(sess)).toEqual(['customers', 'vault', 'pricing', 'config']);
  });

  it('manager đọc/ghi customers, vault, pricing và đọc logs; mặc định chặn config & luôn chặn admins', () => {
    const sess = makeSession('manager');
    expect(hasTabPermission(sess, 'customers', 'read')).toBe(true);
    expect(hasTabPermission(sess, 'customers', 'write')).toBe(true);
    expect(hasTabPermission(sess, 'vault', 'read')).toBe(true);
    expect(hasTabPermission(sess, 'vault', 'write')).toBe(true);
    expect(hasTabPermission(sess, 'pricing', 'read')).toBe(true);
    expect(hasTabPermission(sess, 'pricing', 'write')).toBe(true);
    expect(hasTabPermission(sess, 'logs', 'read')).toBe(true);
    expect(hasTabPermission(sess, 'logs', 'write')).toBe(false);
    expect(hasTabPermission(sess, 'config', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'config', 'write')).toBe(false);
    expect(hasTabPermission(sess, 'admins', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'admins', 'write')).toBe(false);
    expect(canManageAdmins(sess)).toBe(false);
    expect(canViewLogs(sess)).toBe(true);
    expect(getAccessibleSections(sess)).toEqual(['customers', 'vault', 'pricing']);
  });

  it('cs_staff đọc/ghi customers, chỉ xem pricing, chặn vault/config/logs/admins', () => {
    const sess = makeSession('cs_staff');
    expect(hasTabPermission(sess, 'customers', 'read')).toBe(true);
    expect(hasTabPermission(sess, 'customers', 'write')).toBe(true);
    expect(hasTabPermission(sess, 'pricing', 'read')).toBe(true);
    expect(hasTabPermission(sess, 'pricing', 'write')).toBe(false);
    expect(hasTabPermission(sess, 'vault', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'vault', 'write')).toBe(false);
    expect(hasTabPermission(sess, 'config', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'logs', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'admins', 'read')).toBe(false);
    expect(canManageAdmins(sess)).toBe(false);
    expect(canViewLogs(sess)).toBe(false);
    expect(getAccessibleSections(sess)).toEqual(['customers', 'pricing']);
  });

  it('pricing_editor chỉ đọc/ghi pricing và bị chặn toàn bộ tab khác', () => {
    const sess = makeSession('pricing_editor');
    expect(hasTabPermission(sess, 'pricing', 'read')).toBe(true);
    expect(hasTabPermission(sess, 'pricing', 'write')).toBe(true);
    expect(hasTabPermission(sess, 'customers', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'customers', 'write')).toBe(false);
    expect(hasTabPermission(sess, 'vault', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'config', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'logs', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'admins', 'read')).toBe(false);
    expect(getAccessibleSections(sess)).toEqual(['pricing']);
  });

  it('viewer bị khóa chỉ xem 100% (read-only) trên mọi tab kể cả khi được cấp thêm tab tùy chỉnh', () => {
    const sess = makeSession('viewer', [...ALL_ADMIN_TABS]);
    for (const tab of ALL_ADMIN_TABS) {
      expect(hasTabPermission(sess, tab, 'read')).toBe(true);
      expect(hasTabPermission(sess, tab, 'write')).toBe(false);
    }
    expect(hasTabPermission(sess, 'admins', 'read')).toBe(false);
    expect(hasTabPermission(sess, 'admins', 'write')).toBe(false);
    expect(canManageAdmins(sess)).toBe(false);
    expect(canViewLogs(sess)).toBe(true);
  });

  it('hỗ trợ tùy chỉnh lẻ allowed_tabs nhưng không bao giờ cho phép leo thang lên admins', () => {
    const customManager = {
      role: 'manager' as const,
      allowedTabs: normalizeAllowedTabs('manager', 'customers,config,admins,unknown_tab'),
    };
    expect(customManager.allowedTabs).toEqual(['customers', 'config']);
    expect(hasTabPermission(customManager, 'config', 'write')).toBe(true);
    expect(hasTabPermission(customManager, 'vault', 'read')).toBe(false);
    expect(hasTabPermission(customManager, 'admins', 'read')).toBe(false);
    expect(hasTabPermission(customManager, 'admins', 'write')).toBe(false);

    // cs_staff dù được tick thêm vault vẫn bị khóa ghi pricing
    const customCs = makeSession('cs_staff', ['customers', 'vault', 'pricing']);
    expect(hasTabPermission(customCs, 'vault', 'write')).toBe(true);
    expect(hasTabPermission(customCs, 'pricing', 'read')).toBe(true);
    expect(hasTabPermission(customCs, 'pricing', 'write')).toBe(false);
  });

  it('xử lý an toàn session rỗng hoặc không có tab section nào (chỉ có logs)', () => {
    expect(hasTabPermission(null, 'customers', 'read')).toBe(false);
    expect(getAccessibleSections(null)).toEqual([]);
    expect(canManageAdmins(null)).toBe(false);
    expect(canViewLogs(null)).toBe(false);

    const logsOnlyViewer = makeSession('viewer', ['logs']);
    expect(getAccessibleSections(logsOnlyViewer)).toEqual([]);
    expect(canViewLogs(logsOnlyViewer)).toBe(true);
  });
});

describe('Admin RBAC — Last active super_admin protection & validators', () => {
  const mkUser = (
    row: number,
    username: string,
    role: AdminRole,
    status: 'active' | 'locked' = 'active',
  ): AdminUserRecord => ({
    row,
    username,
    displayName: username,
    role,
    allowedTabs: getRolePresetTabs(role),
    status,
    createdAt: '',
    lastLogin: '',
    tokenVersion: 1,
  });

  it('chặn xóa/khóa/hạ quyền super_admin active cuối cùng (không hardcode username)', () => {
    const soloOwner = mkUser(2, 'owner_renamed', 'super_admin', 'active');
    const lockedBackup = mkUser(3, 'backup_owner', 'super_admin', 'locked');
    const staff = mkUser(4, 'nhanvien1', 'cs_staff', 'active');
    const list = [soloOwner, lockedBackup, staff];

    expect(isLastActiveSuperAdmin(list, soloOwner)).toBe(true);
    expect(isLastActiveSuperAdmin(list, lockedBackup)).toBe(false);
    expect(isLastActiveSuperAdmin(list, staff)).toBe(false);

    // Khi có thêm 1 super_admin active thứ hai thì cả hai đều được phép thay đổi
    const activeSecond = mkUser(5, 'co_owner', 'super_admin', 'active');
    const twoActive = [...list, activeSecond];
    expect(isLastActiveSuperAdmin(twoActive, soloOwner)).toBe(false);
    expect(isLastActiveSuperAdmin(twoActive, activeSecond)).toBe(false);
  });

  it('validate & chuẩn hóa username, password (tối thiểu 6 ký tự) và role', () => {
    expect(normalizeAdminUsername('  KeThien.IT_01  ')).toBe('kethien.it_01');
    expect(isValidAdminUsername('kethienit')).toBe(true);
    expect(isValidAdminUsername('CS.Staff_02-hn')).toBe(true);
    expect(isValidAdminUsername('007')).toBe(true);
    expect(isValidAdminUsername('a'.repeat(32))).toBe(true);
    expect(isValidAdminUsername('-abc')).toBe(false);
    expect(isValidAdminUsername('.admin')).toBe(false);
    expect(isValidAdminUsername('_staff')).toBe(false);
    expect(isValidAdminUsername('ab')).toBe(false);
    expect(isValidAdminUsername('user name')).toBe(false);
    expect(isValidAdminUsername('admin@ktit')).toBe(false);
    expect(isValidAdminUsername('a'.repeat(33))).toBe(false);

    expect(isValidAdminPassword('12345')).toBe(false);
    expect(isValidAdminPassword('   12345   ')).toBe(false);
    expect(isValidAdminPassword('123456')).toBe(true);

    expect(isValidAdminRole('super_admin')).toBe(true);
    expect(isValidAdminRole('pricing_editor')).toBe(true);
    expect(isValidAdminRole('admin')).toBe(false);
    expect(isValidAdminRole(null)).toBe(false);
  });
});
