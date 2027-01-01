/**
 * ============================================================================
 * KTIT STORE — UNIFIED ADMIN CRM & PUBLIC API (Google Apps Script Web App)
 * ============================================================================
 * Kiến trúc 1 file Google Sheet duy nhất (`KTIT Store App`):
 * - Khách hàng:      YTB VN, GG One, Office 365
 * - Kho TK gốc 2FA:  MK YTB VN, MK GG One, MK Office 365
 * - Bảng giá & Web:  Bảng Giá, Config, Features, Album_Links, Drive_TuMo, Drive_ChiaSe, Version
 * - Quản trị & Log:  Admin_List, Admin_Log, Price_Log
 *
 * Hướng dẫn cài đặt:
 * 1. Mở file `KTIT Store App` -> Tiện ích mở rộng (Extensions) -> Apps Script.
 * 2. Dán toàn bộ file này vào Code.gs -> bấm Lưu (Ctrl+S).
 * 3. Chọn hàm `setupAdmin` -> bấm Run (Chạy) -> cấp quyền (tạo TOKEN_SECRET; nếu
 *    tab Admin_List đã có sẵn tài khoản thì giữ nguyên 100% mật khẩu hiện tại).
 * 4. Vào Project Settings -> Script Properties -> thêm `ADMIN_PROXY_SECRET`
 *    (khớp đúng giá trị trên Vercel).
 * 5. Bấm Triển khai (Deploy) -> Tùy chọn triển khai mới (New deployment):
 *    - Loại: Ứng dụng web (Web app)
 *    - Thực thi dưới tư cách (Execute as): Tôi (Me)
 *    - Ai có quyền truy cập (Who has access): Bất kỳ ai (Anyone)
 * 6. Copy URL Web App (.../exec) cập nhật vào biến `APPS_SCRIPT_URL` trên Vercel
 *    (và `.env.local` nếu chạy local) -> Redeploy Vercel.
 * 7. Giữ quyền chia sẻ file `KTIT Store App` ở chế độ "Hạn chế (Restricted)".
 * ============================================================================
 */

var SESSION_TTL_MS = 6 * 60 * 60 * 1000; // 6 giờ (khớp max TTL 21.600s của CacheService)
var MAX_LOGIN_FAILS = 5;
var MAX_GLOBAL_LOGIN_FAILS = 20;
var LOCK_SECONDS = 15 * 60; // 15 phút
var MIN_PASSWORD_LENGTH = 6;
var ADMIN_LIST_TAB_NAME = 'Admin_List';
var ADMIN_USER_CACHE_PREFIX_ = 'admin_user_state_v2:';
var ADMIN_REVOKED_JTI_PREFIX_ = 'admin_revoked_jti_v2:';
var IS_HOLDING_SCRIPT_LOCK_ = false;
var VALID_ADMIN_TABS_ = ['customers', 'vault', 'pricing', 'config', 'logs'];
var ADMIN_ROLE_PRESETS_ = {
  super_admin: ['customers', 'vault', 'pricing', 'config', 'logs'],
  manager: ['customers', 'vault', 'pricing', 'logs'],
  cs_staff: ['customers', 'pricing'],
  pricing_editor: ['pricing'],
  viewer: ['customers', 'pricing'],
};
var ADMIN_ROLE_LABELS_ = {
  super_admin: 'Chủ shop',
  manager: 'Quản lý',
  cs_staff: 'CSKH / Bán hàng',
  pricing_editor: 'Quản lý Bảng giá',
  viewer: 'Chỉ xem',
};

/**
 * Bản đồ cột chính xác cho 3 tab (1-based column index).
 * Cột formulaCol (SỐ NGÀY CÒN LẠI) TUYỆT ĐỐI CHỈ ĐỌC, KHÔNG BAO GIỜ GHI ĐÈ.
 */
var TAB_SCHEMAS = {
  'YTB VN': {
    headerRow: 1,
    statusCol: 2,   // B: TRUE / FALSE
    ownerCol: 3,    // C: MAIL CHỦ (merge)
    customerCol: 4, // D: MAIL KHÁCH
    planCol: 5,     // E: THỜI HẠN MUA
    buyDateCol: 6,  // F: NGÀY MUA (dd-mm-yyyy)
    expDateCol: 7,  // G: NGÀY HẾT HẠN (dd-mm-yyyy)
    formulaCol: 8,  // H: SỐ NGÀY CÒN LẠI (CÔNG THỨC - CẤM GHI)
    contactCol: 9,  // I: Link / Liên hệ
    priceCol: 10,   // J: Giá đã bán
    noteCol: 11,    // K: Ghi chú
  },
  'GG One': {
    headerRow: 1,
    codeCol: 2,     // B: MÃ (01 - 10TB...)
    ownerCol: 3,    // C: MAIL CHỦ (merge)
    customerCol: 4, // D: MAIL KHÁCH
    capacityCol: 5, // E: DUNG LƯỢNG (1TB, 2TB, 5TB, Gemini Pro)
    planCol: 6,     // F: THỜI HẠN MUA
    buyDateCol: 7,  // G: NGÀY MUA
    expDateCol: 8,  // H: NGÀY HẾT HẠN
    formulaCol: 9,  // I: SỐ NGÀY CÒN LẠI (CÔNG THỨC - CẤM GHI)
    contactCol: 10, // J: Link / Liên hệ
    priceCol: 11,   // K: Giá đã bán
    noteCol: 12,    // L: Ghi chú
  },
  'Office 365': {
    headerRow: 1,
    ownerCol: 2,    // B: MAIL CHỦ (merge)
    customerCol: 3, // C: MAIL KHÁCH
    planCol: 4,     // D: THỜI HẠN MUA
    buyDateCol: 5,  // E: NGÀY MUA
    expDateCol: 6,  // F: NGÀY HẾT HẠN
    formulaCol: 7,  // G: SỐ NGÀY CÒN LẠI (CÔNG THỨC - CẤM GHI)
    contactCol: 8,  // H: Link / Liên hệ
    priceCol: 9,    // I: Giá đã bán
    noteCol: 10,    // J: Ghi chú
  },
};

/**
 * Chạy 1 lần duy nhất trong Apps Script Editor để khởi tạo mật khẩu & khóa ký token.
 * Bảo vệ: không cho ghi đè nếu TOKEN_SECRET đã tồn tại (tránh làm văng toàn bộ phiên đang chạy).
 */
function setupAdmin() {
  var props = PropertiesService.getScriptProperties();
  var existingSecret = String(props.getProperty('TOKEN_SECRET') || '').trim();
  if (existingSecret.length >= 16) {
    Logger.log(
      'KTIT Admin CRM đã được khởi tạo trước đó. Nếu thực sự muốn cài lại, hãy xóa TOKEN_SECRET trong ScriptProperties trước.'
    );
    return;
  }

  var salt = Utilities.getUuid();
  var tokenSecret = Utilities.getUuid() + '-' + Utilities.getUuid();
  var defaultUser = 'admin';
  var defaultPass = 'admin';

  props.setProperties({
    ADMIN_USER: defaultUser,
    ADMIN_SALT: salt,
    ADMIN_PASS_HASH: sha256Hex(salt + ':' + defaultPass),
    TOKEN_SECRET: tokenSecret,
  });

  Logger.log('KTIT Admin CRM đã khởi tạo thành công! User: admin | Pass mặc định: admin');
}

function verifyProxySecret_(body) {
  var expectedSecret = String(
    PropertiesService.getScriptProperties().getProperty('ADMIN_PROXY_SECRET') || ''
  ).trim();
  if (!expectedSecret) {
    return { ok: true, trustedProxy: false };
  }
  var incomingSecret = String((body && body._proxySecret) || '').trim();
  if (!incomingSecret || !constantTimeEqual(incomingSecret, expectedSecret)) {
    return {
      ok: false,
      trustedProxy: false,
      error: {
        ok: false,
        code: 'FORBIDDEN',
        error: 'Yêu cầu không hợp lệ (chỉ chấp nhận đi qua máy chủ trung gian chính chủ).',
      },
    };
  }
  return { ok: true, trustedProxy: true };
}

function doGet() {
  return jsonOut({
    ok: true,
    service: 'KTIT Store Unified CRM API',
    mode: 'single-sheet',
    version: '2.8.4',
  });
}

function doPost(e) {
  IS_HOLDING_SCRIPT_LOCK_ = false;
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);

    var proxyCheck = verifyProxySecret_(body);
    if (!proxyCheck.ok) {
      return jsonOut(proxyCheck.error);
    }

    var action = String(body.action || '');
    setRequestDeviceContext_(body, proxyCheck.trustedProxy);

    if (action === 'login') {
      return jsonOut(handleLogin(body));
    }

    // Action đọc dữ liệu công khai (Bảng Giá đang bật + Features + Config công khai, ẩn tab nội bộ)
    if (action === 'publicData') {
      return jsonOut(handlePublicData());
    }

    // Action ghi lịch sử xem Drive công khai (chỉ ghi nối thêm dòng, không đọc hay trả dữ liệu nhạy cảm)
    if (action === 'logDriveHistory') {
      return jsonOut(handleLogDriveHistory(body));
    }

    // Action lưu & tra cứu link rút gọn album gửi khách (/album/:slug) trên tab Album_Links
    if (action === 'saveAlbumLink') {
      return jsonOut(handleSaveAlbumLink(body));
    }
    if (action === 'getAlbumLink') {
      return jsonOut(handleGetAlbumLink(body));
    }

    // Mọi action khác đều bắt buộc xác thực token HMAC + trạng thái sống trong Admin_List
    var auth = verifyToken(body.token);
    if (!auth.ok) {
      return jsonOut({ ok: false, code: 'UNAUTHORIZED', error: auth.error });
    }

    // Đăng xuất & đổi mật khẩu cá nhân: mọi tài khoản đang active đều được phép
    if (action === 'logout') {
      return jsonOut(handleLogout(body, auth));
    }

    if (action === 'changePassword') {
      var pwLock = LockService.getScriptLock();
      if (!pwLock.tryLock(15000)) {
        return jsonOut({ ok: false, error: 'Hệ thống đang bận lưu dữ liệu khác, vui lòng thử lại.' });
      }
      IS_HOLDING_SCRIPT_LOCK_ = true;
      try {
        return jsonOut(handleChangePassword(body, auth));
      } finally {
        IS_HOLDING_SCRIPT_LOCK_ = false;
        pwLock.releaseLock();
      }
    }

    // Nhóm API ĐỌC — kiểm tra quyền 2 lớp (tab + mode 'read')
    if (action === 'list') {
      var denyList = requirePermission_(auth, 'customers', 'read');
      if (denyList) return jsonOut(denyList);
      return jsonOut(handleList());
    }

    if (action === 'vaultList') {
      var denyVaultList = requirePermission_(auth, 'vault', 'read');
      if (denyVaultList) return jsonOut(denyVaultList);
      return jsonOut(handleVaultList());
    }

    if (action === 'priceList') {
      var denyPriceList = requirePermission_(auth, 'pricing', 'read');
      if (denyPriceList) return jsonOut(denyPriceList);
      return jsonOut(handlePriceList());
    }

    if (action === 'configList') {
      var denyConfigList = requirePermission_(auth, 'config', 'read');
      if (denyConfigList) return jsonOut(denyConfigList);
      return jsonOut(handleConfigList());
    }

    if (action === 'featuresList') {
      var denyFeaturesList = requirePermission_(auth, 'config', 'read');
      if (denyFeaturesList) return jsonOut(denyFeaturesList);
      return jsonOut(handleFeaturesList());
    }

    if (action === 'adminLogList') {
      var denyLogList = requirePermission_(auth, 'logs', 'read');
      if (denyLogList) return jsonOut(denyLogList);
      return jsonOut(handleAdminLogList(body));
    }

    if (action === 'adminUsersList') {
      var denyAdminList = requirePermission_(auth, 'admins', 'read');
      if (denyAdminList) return jsonOut(denyAdminList);
      return jsonOut(handleAdminUsersList());
    }

    if (action === 'adminLogEvent') {
      return jsonOut(handleAdminLogEvent(body, auth));
    }

    // Các thao tác GHI đều kiểm tra quyền (tab + mode 'write') và khóa LockService
    var writeCheck = checkWriteActionPermission_(auth, action);
    if (writeCheck) return jsonOut(writeCheck);

    var lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return jsonOut({ ok: false, error: 'Hệ thống đang bận lưu dữ liệu khác, vui lòng thử lại.' });
    }
    IS_HOLDING_SCRIPT_LOCK_ = true;

    try {
      if (action === 'addCustomer') return jsonOut(handleAddCustomer(body, auth.user));
      if (action === 'updateCustomer') return jsonOut(handleUpdateCustomer(body, auth.user));
      if (action === 'renew') return jsonOut(handleRenew(body, auth.user));
      if (action === 'clearSlot') return jsonOut(handleClearSlot(body, auth.user));
      if (action === 'moveSlot') return jsonOut(handleMoveSlot(body, auth.user));
      if (action === 'vaultAdd') return jsonOut(handleVaultAdd(body, auth.user));
      if (action === 'vaultUpdate') return jsonOut(handleVaultUpdate(body, auth.user));
      if (action === 'vaultDelete') return jsonOut(handleVaultDelete(body, auth.user));
      if (action === 'priceBatchUpdate') return jsonOut(handlePriceBatchUpdate(body, auth.user));
      if (action === 'priceAddVariant') return jsonOut(handlePriceAddVariant(body, auth.user));
      if (action === 'priceDeleteVariant') return jsonOut(handlePriceDeleteVariant(body, auth.user));
      if (action === 'priceAddProduct') return jsonOut(handlePriceAddProduct(body, auth.user));
      if (action === 'configBatchUpdate') return jsonOut(handleConfigBatchUpdate(body, auth.user));
      if (action === 'featuresBatchUpdate') return jsonOut(handleFeaturesBatchUpdate(body, auth.user));
      if (action === 'adminUserCreate') return jsonOut(handleAdminUserCreate(body, auth));
      if (action === 'adminUserUpdate') return jsonOut(handleAdminUserUpdate(body, auth));
      if (action === 'adminUserResetPassword') return jsonOut(handleAdminUserResetPassword(body, auth));
      if (action === 'adminUserToggleStatus') return jsonOut(handleAdminUserToggleStatus(body, auth));
      if (action === 'adminUserDelete') return jsonOut(handleAdminUserDelete(body, auth));
      return jsonOut({ ok: false, error: 'Action không hợp lệ: ' + action });
    } finally {
      IS_HOLDING_SCRIPT_LOCK_ = false;
      lock.releaseLock();
    }
  } catch (err) {
    return jsonOut({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

// ============================================================================
// AUTHENTICATION, MULTI-ADMIN (Admin_List) & 5-ROLE RBAC
// ============================================================================

function normalizeAdminUsername_(raw) {
  return String(raw || '').trim().toLowerCase();
}

function isValidAdminUsername_(username) {
  return /^[a-z0-9][a-z0-9._-]{2,31}$/.test(username);
}

function sanitizeSheetText_(raw) {
  var s = String(raw === undefined || raw === null ? '' : raw).trim();
  if (!s) return '';
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function isValidAdminRole_(role) {
  return Boolean(ADMIN_ROLE_PRESETS_[role]);
}

function normalizeAllowedTabs_(role, rawTabs) {
  if (role === 'super_admin') {
    return VALID_ADMIN_TABS_.slice();
  }
  var list = [];
  if (Array.isArray(rawTabs)) {
    list = rawTabs;
  } else {
    var str = String(rawTabs || '').trim().toLowerCase();
    if (str === 'all') {
      list = VALID_ADMIN_TABS_.slice();
    } else if (str) {
      list = str.split(/[\s,;]+/);
    }
  }
  var seen = {};
  for (var i = 0; i < list.length; i++) {
    var t = String(list[i] || '').trim().toLowerCase();
    if (VALID_ADMIN_TABS_.indexOf(t) !== -1) {
      seen[t] = true;
    }
  }
  var out = [];
  for (var j = 0; j < VALID_ADMIN_TABS_.length; j++) {
    var tab = VALID_ADMIN_TABS_[j];
    if (seen[tab]) out.push(tab);
  }
  return out;
}

function serializeAllowedTabs_(role, tabs) {
  if (role === 'super_admin') return 'all';
  return normalizeAllowedTabs_(role, tabs).join(',');
}

function hasTabPermission_(auth, tab, mode) {
  if (!auth || !auth.ok) return false;
  if (auth.role === 'super_admin') return true;
  if (tab === 'admins') return false;
  var tabs = Array.isArray(auth.allowedTabs) ? auth.allowedTabs : [];
  if (tabs.indexOf(tab) === -1) return false;
  if (mode === 'read') return true;
  // Quyền ghi (write):
  if (auth.role === 'viewer') return false;
  if (auth.role === 'cs_staff' && tab === 'pricing') return false;
  if (tab === 'logs') return false;
  return true;
}

function requirePermission_(auth, tab, mode) {
  if (hasTabPermission_(auth, tab, mode)) return null;
  var actionWord = mode === 'write' ? 'chỉnh sửa' : 'xem';
  return {
    ok: false,
    code: 'FORBIDDEN',
    error: 'Bạn không có quyền ' + actionWord + ' phân khu này (' + tab + ').',
  };
}

function checkWriteActionPermission_(auth, action) {
  if (
    action === 'addCustomer' ||
    action === 'updateCustomer' ||
    action === 'renew' ||
    action === 'clearSlot' ||
    action === 'moveSlot'
  ) {
    return requirePermission_(auth, 'customers', 'write');
  }
  if (action === 'vaultAdd' || action === 'vaultUpdate' || action === 'vaultDelete') {
    return requirePermission_(auth, 'vault', 'write');
  }
  if (
    action === 'priceBatchUpdate' ||
    action === 'priceAddVariant' ||
    action === 'priceDeleteVariant' ||
    action === 'priceAddProduct'
  ) {
    return requirePermission_(auth, 'pricing', 'write');
  }
  if (action === 'configBatchUpdate' || action === 'featuresBatchUpdate') {
    return requirePermission_(auth, 'config', 'write');
  }
  if (
    action === 'adminUserCreate' ||
    action === 'adminUserUpdate' ||
    action === 'adminUserResetPassword' ||
    action === 'adminUserToggleStatus' ||
    action === 'adminUserDelete'
  ) {
    return requirePermission_(auth, 'admins', 'write');
  }
  return null;
}

function resolveSeedUsername_(ss, props) {
  var fromConfig = '';
  try {
    var cfgSheet = ss.getSheetByName('Config');
    if (cfgSheet && cfgSheet.getLastRow() >= 2) {
      var rows = cfgSheet.getRange(2, 1, cfgSheet.getLastRow() - 1, 2).getDisplayValues();
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][0] || '').trim().toLowerCase() === 'admin_user') {
          fromConfig = normalizeAdminUsername_(rows[i][1]);
          break;
        }
      }
    }
  } catch (err) {
    // ignore
  }
  var fromProp = normalizeAdminUsername_(props.getProperty('ADMIN_USER'));
  if (isValidAdminUsername_(fromConfig)) return fromConfig;
  if (isValidAdminUsername_(fromProp) && fromProp !== 'admin') return fromProp;
  return 'kethienit';
}

/**
 * Đảm bảo tab Admin_List đã được khởi tạo và di trú tự động tài khoản chủ shop đầu tiên.
 * Bọc trong LockService (double-checked locking) để 2 request đồng thời không tạo trùng dòng.
 */
function ensureAdminListInitialized_() {
  var ss = getPricingSpreadsheet_();
  var sheet = ss.getSheetByName(ADMIN_LIST_TAB_NAME);
  if (sheet && sheet.getLastRow() >= 2) {
    return sheet;
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('Hệ thống đang khởi tạo danh sách tài khoản, vui lòng thử lại.');
  }
  try {
    sheet = ss.getSheetByName(ADMIN_LIST_TAB_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(ADMIN_LIST_TAB_NAME);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, 9).setValues([
        [
          'username',
          'display_name',
          'password_hash',
          'role',
          'allowed_tabs',
          'status',
          'created_at',
          'last_login',
          'token_version',
        ],
      ]);
      sheet
        .getRange(1, 1, 1, 9)
        .setFontWeight('bold')
        .setHorizontalAlignment('center')
        .setBackground('#1E293B')
        .setFontColor('#FFFFFF');
      sheet.setFrozenRows(1);
    }
    if (sheet.getLastRow() < 2) {
      var props = PropertiesService.getScriptProperties();
      var storedHash = props.getProperty('ADMIN_PASS_HASH');
      var salt = props.getProperty('ADMIN_SALT');
      if (!storedHash || !salt) {
        return null;
      }
      var seedUser = resolveSeedUsername_(ss, props);
      var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
      var nowStr = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
      var initialVer = Date.now();
      sheet.getRange(2, 1).setNumberFormat('@');
      sheet.getRange(2, 1, 1, 9).setValues([
        [
          seedUser,
          'Chủ shop',
          salt + ':' + storedHash,
          'super_admin',
          'all',
          'active',
          nowStr,
          '',
          initialVer,
        ],
      ]);
      SpreadsheetApp.flush();
    }
    return sheet;
  } finally {
    lock.releaseLock();
  }
}

function readAllAdminUsers_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getDisplayValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var username = normalizeAdminUsername_(r[0]);
    if (!username) continue;
    var rawRole = String(r[3] || '').trim().toLowerCase();
    var role = isValidAdminRole_(rawRole) ? rawRole : 'viewer';
    var rawStatus = String(r[5] || '').trim().toLowerCase();
    var status = rawStatus === 'locked' ? 'locked' : 'active';
    var verNum = Number(r[8]);
    var tokenVersion = isFinite(verNum) && verNum >= 1 ? Math.floor(verNum) : 1;
    out.push({
      row: i + 2,
      username: username,
      displayName: String(r[1] || '').trim() || username,
      passwordHash: String(r[2] || '').trim(),
      role: role,
      allowedTabs: normalizeAllowedTabs_(role, r[4]),
      status: status,
      createdAt: String(r[6] || '').trim(),
      lastLogin: String(r[7] || '').trim(),
      tokenVersion: tokenVersion,
    });
  }
  return out;
}

function toPublicAdminUser_(u) {
  return {
    row: u.row,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    allowedTabs: u.allowedTabs,
    status: u.status,
    createdAt: u.createdAt,
    lastLogin: u.lastLogin,
    tokenVersion: u.tokenVersion,
  };
}

function clearAdminUserStateCache_(username) {
  var u = normalizeAdminUsername_(username);
  if (!u) return;
  try {
    CacheService.getScriptCache().remove(ADMIN_USER_CACHE_PREFIX_ + u);
  } catch (err) {
    // ignore
  }
}

function getCachedAdminUserState_(username) {
  var u = normalizeAdminUsername_(username);
  if (!u) return null;
  var cache = CacheService.getScriptCache();
  var cacheKey = ADMIN_USER_CACHE_PREFIX_ + u;
  try {
    var cached = cache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (err) {
    // ignore
  }

  var sheet = ensureAdminListInitialized_();
  if (!sheet) return null;
  var users = readAllAdminUsers_(sheet);
  for (var i = 0; i < users.length; i++) {
    if (users[i].username === u) {
      var snap = {
        username: users[i].username,
        displayName: users[i].displayName,
        role: users[i].role,
        allowedTabs: users[i].allowedTabs,
        status: users[i].status,
        tokenVersion: users[i].tokenVersion,
      };
      try {
        cache.put(cacheKey, JSON.stringify(snap), 60);
      } catch (err) {
        // ignore
      }
      return snap;
    }
  }
  return null;
}

function verifyPasswordAgainstStoredHash_(inputPass, storedPair) {
  var str = String(storedPair || '');
  var idx = str.indexOf(':');
  if (idx <= 0) return false;
  var salt = str.slice(0, idx);
  var hash = str.slice(idx + 1);
  if (!salt || !hash) return false;
  return constantTimeEqual(sha256Hex(salt + ':' + inputPass), hash);
}

function makePasswordPair_(rawPass) {
  var salt = Utilities.getUuid();
  return salt + ':' + sha256Hex(salt + ':' + rawPass);
}

function countOtherActiveSuperAdmins_(users, excludeRow) {
  var count = 0;
  for (var i = 0; i < users.length; i++) {
    if (users[i].row !== excludeRow && users[i].role === 'super_admin' && users[i].status === 'active') {
      count++;
    }
  }
  return count;
}

function handleLogin(body) {
  var sheet = ensureAdminListInitialized_();
  if (!sheet) {
    return {
      ok: false,
      error: 'Chưa chạy hàm setupAdmin() trong Apps Script. Vui lòng chạy setupAdmin() trước.',
    };
  }

  var inputUser = normalizeAdminUsername_(body.username);
  var inputPass = String(body.password || '');

  if (!inputUser || !inputPass) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ tài khoản và mật khẩu.' };
  }

  var cache = CacheService.getScriptCache();
  var ipScope = CURRENT_REQUEST_IP_ ? CURRENT_REQUEST_IP_.toLowerCase() : 'noip';
  var ipFailKey = 'ktit_login_fails_ip:' + ipScope + ':' + inputUser;
  var ipLockKey = 'ktit_login_locked_ip:' + ipScope + ':' + inputUser;
  var globalFailKey = 'ktit_login_fails_all:' + inputUser;
  var globalLockKey = 'ktit_login_locked_all:' + inputUser;

  if (cache.get(ipLockKey) || cache.get(globalLockKey)) {
    appendAdminLog_(
      inputUser,
      'Bảo mật',
      'Bị khóa tạm',
      'Admin CRM',
      'Thử đăng nhập trong thời gian tạm khóa 15 phút'
    );
    return {
      ok: false,
      code: 'LOCKED',
      error: 'Đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.',
    };
  }

  // Tuyệt đối chỉ đối chiếu trên Admin_List (không fallback về ScriptProperties)
  var users = readAllAdminUsers_(sheet);
  var found = null;
  for (var i = 0; i < users.length; i++) {
    if (users[i].username === inputUser) {
      found = users[i];
      break;
    }
  }

  // Chống User Enumeration: luôn kiểm tra mật khẩu TRƯỚC khi kiểm tra trạng thái locked
  var passOk = found ? verifyPasswordAgainstStoredHash_(inputPass, found.passwordHash) : false;

  if (!found || !passOk) {
    var ipFails = Number(cache.get(ipFailKey) || '0') + 1;
    var globalFails = Number(cache.get(globalFailKey) || '0') + 1;
    cache.put(ipFailKey, String(ipFails), LOCK_SECONDS);
    cache.put(globalFailKey, String(globalFails), LOCK_SECONDS);

    if (ipFails >= MAX_LOGIN_FAILS || globalFails >= MAX_GLOBAL_LOGIN_FAILS) {
      if (ipFails >= MAX_LOGIN_FAILS) cache.put(ipLockKey, '1', LOCK_SECONDS);
      if (globalFails >= MAX_GLOBAL_LOGIN_FAILS) cache.put(globalLockKey, '1', LOCK_SECONDS);
      appendAdminLog_(
        inputUser,
        'Bảo mật',
        'Khóa 15 phút',
        'Admin CRM',
        'Sai tài khoản/mật khẩu (IP: ' + ipFails + '/' + MAX_LOGIN_FAILS + ', tổng: ' + globalFails + '/' + MAX_GLOBAL_LOGIN_FAILS + ') — tạm khóa 15 phút'
      );
      return {
        ok: false,
        code: 'LOCKED',
        error: 'Sai thông tin quá 5 lần. Vui lòng thử lại sau 15 phút.',
      };
    }
    appendAdminLog_(
      inputUser,
      'Bảo mật',
      'Đăng nhập thất bại',
      'Admin CRM',
      'Sai tài khoản hoặc mật khẩu (lần ' + ipFails + '/' + MAX_LOGIN_FAILS + ')'
    );
    return {
      ok: false,
      error: 'Sai tài khoản hoặc mật khẩu (còn ' + (MAX_LOGIN_FAILS - ipFails) + ' lần thử).',
    };
  }

  if (found.status !== 'active') {
    appendAdminLog_(
      inputUser,
      'Bảo mật',
      'Đăng nhập bị chặn',
      'Admin CRM',
      'Tài khoản đang ở trạng thái bị khóa (locked)'
    );
    return {
      ok: false,
      code: 'LOCKED',
      error: 'Tài khoản này đang bị khóa. Vui lòng liên hệ Chủ shop.',
    };
  }

  cache.remove(ipFailKey);
  cache.remove(globalFailKey);

  // Cập nhật last_login an toàn trong LockService & xác nhận đúng username trên dòng (chống lệch dòng)
  try {
    var loginLock = LockService.getScriptLock();
    if (loginLock.tryLock(5000)) {
      try {
        var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
        var nowStr = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
        var freshUsers = readAllAdminUsers_(sheet);
        for (var uIdx = 0; uIdx < freshUsers.length; uIdx++) {
          if (freshUsers[uIdx].username === found.username) {
            sheet.getRange(freshUsers[uIdx].row, 8).setValue(nowStr);
            break;
          }
        }
      } finally {
        loginLock.releaseLock();
      }
    }
  } catch (err) {
    // ignore
  }

  clearAdminUserStateCache_(found.username);

  var exp = Date.now() + SESSION_TTL_MS;
  var token = signToken(found, exp);

  appendAdminLog_(
    found.username,
    'Bảo mật',
    'Đăng nhập',
    'Admin CRM',
    'Đăng nhập thành công (' + (ADMIN_ROLE_LABELS_[found.role] || found.role) + ')'
  );

  return {
    ok: true,
    token: token,
    username: found.username,
    displayName: found.displayName,
    role: found.role,
    allowedTabs: found.allowedTabs,
    expiresAt: exp,
  };
}

function handleLogout(body, auth) {
  if (auth && auth.jti) {
    var remainingSec = Math.max(60, Math.min(21600, Math.ceil((auth.exp - Date.now()) / 1000)));
    try {
      CacheService.getScriptCache().put(ADMIN_REVOKED_JTI_PREFIX_ + auth.jti, '1', remainingSec);
    } catch (err) {
      // ignore
    }
  }
  var logKind = String(body.logKind || 'manual');
  var idleMinutes = Number(body.idleMinutes) || 0;
  appendAdminLog_(
    auth.user,
    'Bảo mật',
    logKind === 'idle' ? 'Tự đăng xuất' : 'Đăng xuất',
    'Admin CRM',
    logKind === 'idle'
      ? 'Tự động đăng xuất do không thao tác' + (idleMinutes > 0 ? ' trong ' + idleMinutes + ' phút' : '')
      : 'Đăng xuất thủ công & thu hồi phiên'
  );
  return { ok: true };
}

function handleChangePassword(body, auth) {
  var sheet = ensureAdminListInitialized_();
  if (!sheet) return { ok: false, error: 'Chưa khởi tạo tab Admin_List.' };

  var oldPass = String(body.oldPassword || '');
  var newPass = String(body.newPassword || '');

  if (newPass.trim().length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: 'Mật khẩu mới cần tối thiểu ' + MIN_PASSWORD_LENGTH + ' ký tự.' };
  }

  var users = readAllAdminUsers_(sheet);
  var me = null;
  for (var i = 0; i < users.length; i++) {
    if (users[i].username === auth.user) {
      me = users[i];
      break;
    }
  }
  if (!me) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Không tìm thấy tài khoản.' };
  }

  if (!verifyPasswordAgainstStoredHash_(oldPass, me.passwordHash)) {
    appendAdminLog_(auth.user, 'Bảo mật', 'Đổi MK thất bại', 'Admin CRM', 'Nhập sai mật khẩu hiện tại');
    return { ok: false, error: 'Mật khẩu hiện tại không chính xác.' };
  }

  var nextVer = me.tokenVersion + 1;
  sheet.getRange(me.row, 3).setValue(makePasswordPair_(newPass));
  sheet.getRange(me.row, 9).setValue(nextVer);
  SpreadsheetApp.flush();
  clearAdminUserStateCache_(me.username);

  appendAdminLog_(auth.user, 'Bảo mật', 'Đổi mật khẩu', 'Admin CRM', 'Đã đổi mật khẩu cá nhân & vô hiệu hóa phiên cũ');

  me.tokenVersion = nextVer;
  var exp = Date.now() + SESSION_TTL_MS;
  return {
    ok: true,
    token: signToken(me, exp),
    username: me.username,
    displayName: me.displayName,
    role: me.role,
    allowedTabs: me.allowedTabs,
    expiresAt: exp,
  };
}

function handleAdminUsersList() {
  var sheet = ensureAdminListInitialized_();
  if (!sheet) return { ok: false, error: 'Chưa khởi tạo tab Admin_List.' };
  var users = readAllAdminUsers_(sheet);
  var list = [];
  for (var i = 0; i < users.length; i++) {
    list.push(toPublicAdminUser_(users[i]));
  }
  return {
    ok: true,
    users: list,
    syncedAt: Date.now(),
  };
}

function handleAdminUserCreate(body, auth) {
  var sheet = ensureAdminListInitialized_();
  if (!sheet) return { ok: false, error: 'Chưa khởi tạo tab Admin_List.' };

  var username = normalizeAdminUsername_(body.username);
  var displayName = sanitizeSheetText_(body.displayName);
  var password = String(body.password || '');
  var role = String(body.role || 'viewer').trim().toLowerCase();

  if (!isValidAdminUsername_(username)) {
    return {
      ok: false,
      error: 'Tên đăng nhập gồm chữ thường, số, ".", "_", "-" (3–32 ký tự, bắt đầu bằng chữ hoặc số).',
    };
  }
  if (!displayName) {
    return { ok: false, error: 'Vui lòng nhập tên hiển thị.' };
  }
  if (password.trim().length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: 'Mật khẩu cần tối thiểu ' + MIN_PASSWORD_LENGTH + ' ký tự.' };
  }
  if (!isValidAdminRole_(role)) {
    return { ok: false, error: 'Vai trò không hợp lệ.' };
  }

  var allowedTabs = normalizeAllowedTabs_(role, body.allowedTabs);
  if (role !== 'super_admin' && allowedTabs.length === 0) {
    return { ok: false, error: 'Tài khoản cần được cấp ít nhất 1 phân khu.' };
  }

  var users = readAllAdminUsers_(sheet);
  for (var i = 0; i < users.length; i++) {
    if (users[i].username === username) {
      return { ok: false, error: 'Tên đăng nhập "' + username + '" đã tồn tại.' };
    }
  }

  var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var nowStr = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
  var nextRow = Math.max(sheet.getLastRow() + 1, 2);
  // Dùng epoch milliseconds để chống hồi sinh token cũ nếu tái sử dụng username đã xóa/đổi tên trong 6 giờ
  var initialTokenVer = Date.now();

  sheet.getRange(nextRow, 1).setNumberFormat('@');
  sheet.getRange(nextRow, 1, 1, 9).setValues([
    [
      username,
      displayName,
      makePasswordPair_(password),
      role,
      serializeAllowedTabs_(role, allowedTabs),
      'active',
      nowStr,
      '',
      initialTokenVer,
    ],
  ]);
  SpreadsheetApp.flush();
  clearAdminUserStateCache_(username);

  appendAdminLog_(
    auth.user,
    'Bảo mật',
    'Tạo Admin',
    username,
    'Tên: ' +
      displayName.replace(/^'/, '') +
      ' | Vai trò: ' +
      (ADMIN_ROLE_LABELS_[role] || role) +
      ' | Quyền: ' +
      serializeAllowedTabs_(role, allowedTabs)
  );

  return {
    ok: true,
    users: readAllAdminUsers_(sheet).map(toPublicAdminUser_),
  };
}

/**
 * Tìm đúng tài khoản đích trong Admin_List (chống race condition lệch dòng khi có user bị xóa):
 * - Nếu client gửi expectedUsername/targetUsername -> tìm CHÍNH XÁC theo username duy nhất (không dùng || với row).
 * - Chỉ fallback theo row khi caller cũ không gửi expectedUsername.
 */
function findAdminUserTarget_(users, targetRow, expectedUsername) {
  var expUser = normalizeAdminUsername_(expectedUsername);
  if (expUser) {
    for (var i = 0; i < users.length; i++) {
      if (users[i].username === expUser) return users[i];
    }
    return null;
  }
  if (targetRow) {
    for (var j = 0; j < users.length; j++) {
      if (users[j].row === targetRow) return users[j];
    }
  }
  return null;
}

function handleAdminUserUpdate(body, auth) {
  var sheet = ensureAdminListInitialized_();
  if (!sheet) return { ok: false, error: 'Chưa khởi tạo tab Admin_List.' };

  var targetRow = Number(body.row);
  var targetUsername = normalizeAdminUsername_(body.targetUsername || body.expectedUsername);
  var users = readAllAdminUsers_(sheet);
  var target = findAdminUserTarget_(users, targetRow, targetUsername);
  if (!target) {
    return { ok: false, error: 'Danh sách tài khoản vừa thay đổi hoặc không tìm thấy tài khoản cần cập nhật. Vui lòng bấm Làm mới.' };
  }

  var nextUsername = body.username !== undefined ? normalizeAdminUsername_(body.username) : target.username;
  var nextDisplayName =
    body.displayName !== undefined ? sanitizeSheetText_(body.displayName) : sanitizeSheetText_(target.displayName);
  var nextRole = body.role !== undefined ? String(body.role || '').trim().toLowerCase() : target.role;
  var nextStatus =
    body.status !== undefined
      ? String(body.status).trim().toLowerCase() === 'locked'
        ? 'locked'
        : 'active'
      : target.status;

  if (!isValidAdminUsername_(nextUsername)) {
    return {
      ok: false,
      error: 'Tên đăng nhập gồm chữ thường, số, ".", "_", "-" (3–32 ký tự, bắt đầu bằng chữ hoặc số).',
    };
  }
  if (!nextDisplayName) {
    return { ok: false, error: 'Tên hiển thị không được để trống.' };
  }
  if (!isValidAdminRole_(nextRole)) {
    return { ok: false, error: 'Vai trò không hợp lệ.' };
  }

  var nextAllowedTabs =
    body.allowedTabs !== undefined
      ? normalizeAllowedTabs_(nextRole, body.allowedTabs)
      : normalizeAllowedTabs_(nextRole, target.allowedTabs);

  if (nextRole !== 'super_admin' && nextAllowedTabs.length === 0) {
    return { ok: false, error: 'Tài khoản cần được cấp ít nhất 1 phân khu.' };
  }

  // Kiểm tra trùng username với tài khoản khác
  for (var j = 0; j < users.length; j++) {
    if (users[j].row !== target.row && users[j].username === nextUsername) {
      return { ok: false, error: 'Tên đăng nhập "' + nextUsername + '" đã được tài khoản khác sử dụng.' };
    }
  }

  // Bảo vệ động: không bao giờ cho hạ quyền hoặc khóa tài khoản super_admin đang active cuối cùng
  if (
    target.role === 'super_admin' &&
    target.status === 'active' &&
    (nextRole !== 'super_admin' || nextStatus !== 'active') &&
    countOtherActiveSuperAdmins_(users, target.row) === 0
  ) {
    return {
      ok: false,
      error: 'Không thể khóa hoặc hạ quyền tài khoản Chủ shop đang hoạt động cuối cùng.',
    };
  }

  var oldUsername = target.username;
  var oldTabsStr = serializeAllowedTabs_(target.role, target.allowedTabs);
  var nextTabsStr = serializeAllowedTabs_(nextRole, nextAllowedTabs);
  var shouldBumpVersion =
    nextUsername !== oldUsername ||
    nextRole !== target.role ||
    nextTabsStr !== oldTabsStr ||
    nextStatus !== target.status;
  var nextVer = shouldBumpVersion ? target.tokenVersion + 1 : target.tokenVersion;

  var usernameCell = sheet.getRange(target.row, 1);
  usernameCell.setNumberFormat('@');
  usernameCell.setValue(nextUsername);
  sheet.getRange(target.row, 2).setValue(nextDisplayName);
  sheet.getRange(target.row, 4).setValue(nextRole);
  sheet.getRange(target.row, 5).setValue(nextTabsStr);
  sheet.getRange(target.row, 6).setValue(nextStatus);
  sheet.getRange(target.row, 9).setValue(nextVer);
  SpreadsheetApp.flush();

  clearAdminUserStateCache_(oldUsername);
  clearAdminUserStateCache_(nextUsername);

  var changes = [];
  if (nextUsername !== oldUsername) changes.push('Username: ' + oldUsername + ' → ' + nextUsername);
  if (nextDisplayName.replace(/^'/, '') !== target.displayName) {
    changes.push('Tên: ' + target.displayName + ' → ' + nextDisplayName.replace(/^'/, ''));
  }
  if (nextRole !== target.role) {
    changes.push(
      'Vai trò: ' + (ADMIN_ROLE_LABELS_[target.role] || target.role) + ' → ' + (ADMIN_ROLE_LABELS_[nextRole] || nextRole)
    );
  }
  if (nextTabsStr !== oldTabsStr) changes.push('Quyền: ' + oldTabsStr + ' → ' + nextTabsStr);
  if (nextStatus !== target.status) changes.push('Trạng thái: ' + target.status + ' → ' + nextStatus);

  appendAdminLog_(
    auth.user,
    'Bảo mật',
    'Sửa Admin',
    oldUsername !== nextUsername ? oldUsername + ' → ' + nextUsername : nextUsername,
    changes.length > 0 ? changes.join(' | ') : 'Cập nhật tài khoản quản trị'
  );

  var result = {
    ok: true,
    users: readAllAdminUsers_(sheet).map(toPublicAdminUser_),
  };

  // Nếu Chủ shop vừa sửa chính mình (đổi username hoặc displayName), cấp luôn phiên mới sạch sẽ
  if (oldUsername === auth.user && nextStatus === 'active') {
    var updatedSelf = {
      username: nextUsername,
      displayName: nextDisplayName.replace(/^'/, ''),
      role: nextRole,
      allowedTabs: nextAllowedTabs,
      tokenVersion: nextVer,
    };
    var exp = Date.now() + SESSION_TTL_MS;
    result.refreshedSession = {
      token: signToken(updatedSelf, exp),
      username: updatedSelf.username,
      displayName: updatedSelf.displayName,
      role: updatedSelf.role,
      allowedTabs: updatedSelf.allowedTabs,
      expiresAt: exp,
    };
  }

  return result;
}

function handleAdminUserResetPassword(body, auth) {
  var sheet = ensureAdminListInitialized_();
  if (!sheet) return { ok: false, error: 'Chưa khởi tạo tab Admin_List.' };

  var targetRow = Number(body.row);
  var expectedUsername = normalizeAdminUsername_(body.expectedUsername || body.targetUsername);
  var newPass = String(body.newPassword || '');
  if (newPass.trim().length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: 'Mật khẩu mới cần tối thiểu ' + MIN_PASSWORD_LENGTH + ' ký tự.' };
  }

  var users = readAllAdminUsers_(sheet);
  var target = findAdminUserTarget_(users, targetRow, expectedUsername);
  if (!target) {
    return { ok: false, error: 'Danh sách tài khoản vừa thay đổi hoặc không tìm thấy tài khoản. Vui lòng bấm Làm mới.' };
  }

  var nextVer = target.tokenVersion + 1;
  sheet.getRange(target.row, 3).setValue(makePasswordPair_(newPass));
  sheet.getRange(target.row, 9).setValue(nextVer);
  SpreadsheetApp.flush();
  clearAdminUserStateCache_(target.username);

  appendAdminLog_(
    auth.user,
    'Bảo mật',
    'Đặt lại MK Admin',
    target.username,
    'Đã đặt lại mật khẩu & thu hồi toàn bộ phiên đăng nhập cũ'
  );

  var result = {
    ok: true,
    users: readAllAdminUsers_(sheet).map(toPublicAdminUser_),
  };
  if (target.username === auth.user) {
    target.tokenVersion = nextVer;
    var exp = Date.now() + SESSION_TTL_MS;
    result.refreshedSession = {
      token: signToken(target, exp),
      username: target.username,
      displayName: target.displayName,
      role: target.role,
      allowedTabs: target.allowedTabs,
      expiresAt: exp,
    };
  }
  return result;
}

function handleAdminUserToggleStatus(body, auth) {
  var sheet = ensureAdminListInitialized_();
  if (!sheet) return { ok: false, error: 'Chưa khởi tạo tab Admin_List.' };

  var targetRow = Number(body.row);
  var expectedUsername = normalizeAdminUsername_(body.expectedUsername || body.targetUsername);
  var users = readAllAdminUsers_(sheet);
  var target = findAdminUserTarget_(users, targetRow, expectedUsername);
  if (!target) {
    return { ok: false, error: 'Danh sách tài khoản vừa thay đổi hoặc không tìm thấy tài khoản. Vui lòng bấm Làm mới.' };
  }

  var nextStatus = target.status === 'active' ? 'locked' : 'active';
  if (
    nextStatus === 'locked' &&
    target.role === 'super_admin' &&
    countOtherActiveSuperAdmins_(users, target.row) === 0
  ) {
    return {
      ok: false,
      error: 'Không thể khóa tài khoản Chủ shop đang hoạt động cuối cùng.',
    };
  }

  var nextVer = target.tokenVersion + 1;
  sheet.getRange(target.row, 6).setValue(nextStatus);
  sheet.getRange(target.row, 9).setValue(nextVer);
  SpreadsheetApp.flush();
  clearAdminUserStateCache_(target.username);

  appendAdminLog_(
    auth.user,
    'Bảo mật',
    nextStatus === 'locked' ? 'Khóa Admin' : 'Mở khóa Admin',
    target.username,
    nextStatus === 'locked'
      ? 'Đã khóa tài khoản & vô hiệu hóa phiên đăng nhập tức thì'
      : 'Đã mở khóa lại tài khoản'
  );

  return {
    ok: true,
    users: readAllAdminUsers_(sheet).map(toPublicAdminUser_),
  };
}

function handleAdminUserDelete(body, auth) {
  var sheet = ensureAdminListInitialized_();
  if (!sheet) return { ok: false, error: 'Chưa khởi tạo tab Admin_List.' };

  var targetRow = Number(body.row);
  var expectedUsername = normalizeAdminUsername_(body.expectedUsername || body.targetUsername);
  var users = readAllAdminUsers_(sheet);
  var target = findAdminUserTarget_(users, targetRow, expectedUsername);
  if (!target) {
    return { ok: false, error: 'Danh sách tài khoản vừa thay đổi hoặc không tìm thấy tài khoản. Vui lòng bấm Làm mới.' };
  }

  if (target.username === auth.user) {
    return { ok: false, error: 'Không thể tự xóa tài khoản đang đăng nhập.' };
  }

  if (
    target.role === 'super_admin' &&
    target.status === 'active' &&
    countOtherActiveSuperAdmins_(users, target.row) === 0
  ) {
    return {
      ok: false,
      error: 'Không thể xóa tài khoản Chủ shop đang hoạt động cuối cùng.',
    };
  }

  sheet.deleteRow(target.row);
  SpreadsheetApp.flush();
  clearAdminUserStateCache_(target.username);

  appendAdminLog_(
    auth.user,
    'Bảo mật',
    'Xóa Admin',
    target.username,
    'Đã xóa tài khoản (' + (ADMIN_ROLE_LABELS_[target.role] || target.role) + ')'
  );

  return {
    ok: true,
    users: readAllAdminUsers_(sheet).map(toPublicAdminUser_),
  };
}

function signToken(userObj, expMs) {
  var secret = String(PropertiesService.getScriptProperties().getProperty('TOKEN_SECRET') || '').trim();
  if (!secret || secret.length < 16) {
    throw new Error('TOKEN_SECRET chưa được cấu hình hợp lệ trong ScriptProperties.');
  }
  var payloadObj = {
    u: normalizeAdminUsername_(userObj.username),
    dn: String(userObj.displayName || userObj.username),
    role: userObj.role,
    tabs: userObj.allowedTabs,
    ver: Number(userObj.tokenVersion) || 1,
    jti: Utilities.getUuid(),
    exp: expMs,
  };
  var payload = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  var sigBytes = Utilities.computeHmacSha256Signature(payload, secret);
  var sig = Utilities.base64EncodeWebSafe(sigBytes);
  return payload + '.' + sig;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') {
    return { ok: false, error: 'Thiếu token xác thực.' };
  }
  var parts = token.split('.');
  if (parts.length !== 2) {
    return { ok: false, error: 'Token không hợp lệ.' };
  }
  var secret = String(PropertiesService.getScriptProperties().getProperty('TOKEN_SECRET') || '').trim();
  if (!secret || secret.length < 16) {
    return { ok: false, error: 'Hệ thống xác thực chưa sẵn sàng (thiếu TOKEN_SECRET).' };
  }
  var expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(parts[0], secret),
  );
  if (!constantTimeEqual(parts[1], expectedSig)) {
    return { ok: false, error: 'Phiên đăng nhập không hợp lệ hoặc đã bị thu hồi.' };
  }
  var data;
  try {
    data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  } catch (err) {
    return { ok: false, error: 'Token không đọc được.' };
  }
  if (!data.exp || Date.now() > Number(data.exp)) {
    return { ok: false, error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' };
  }
  if (data.jti) {
    try {
      if (CacheService.getScriptCache().get(ADMIN_REVOKED_JTI_PREFIX_ + data.jti)) {
        return { ok: false, error: 'Phiên đăng nhập đã được đăng xuất. Vui lòng đăng nhập lại.' };
      }
    } catch (err) {
      // ignore
    }
  }

  var username = normalizeAdminUsername_(data.u);
  var liveUser = getCachedAdminUserState_(username);
  if (!liveUser) {
    return { ok: false, error: 'Tài khoản không còn tồn tại hoặc đã đổi tên đăng nhập. Vui lòng đăng nhập lại.' };
  }
  if (liveUser.status !== 'active') {
    return { ok: false, error: 'Tài khoản của bạn đã bị khóa bởi Chủ shop.' };
  }
  if (Number(liveUser.tokenVersion) !== Number(data.ver || 0)) {
    return {
      ok: false,
      error: 'Mật khẩu hoặc phân quyền tài khoản vừa được cập nhật. Vui lòng đăng nhập lại.',
    };
  }

  return {
    ok: true,
    user: liveUser.username,
    displayName: liveUser.displayName,
    role: liveUser.role,
    allowedTabs: liveUser.allowedTabs,
    jti: data.jti || '',
    exp: Number(data.exp),
  };
}

function sha256Hex(input) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  var out = '';
  for (var i = 0; i < digest.length; i++) {
    var b = (digest[i] + 256) % 256;
    out += (b < 16 ? '0' : '') + b.toString(16);
  }
  return out;
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// ============================================================================
// READ & NORMALIZE 3 TABS
// ============================================================================

function readSingleConfigValue_(ss, targetKey) {
  try {
    var sheet = ss.getSheetByName(CONFIG_TAB_NAME);
    if (!sheet || sheet.getLastRow() < 2) return '';
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues();
    var needle = String(targetKey || '').trim().toLowerCase();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toLowerCase() === needle) {
        return String(rows[i][1] || '').trim();
      }
    }
  } catch (err) {
    // ignore
  }
  return '';
}

function handleList() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tabNames = ['YTB VN', 'GG One', 'Office 365'];
  var items = [];

  for (var t = 0; t < tabNames.length; t++) {
    var tabName = tabNames[t];
    var sheet = ss.getSheetByName(tabName);
    if (!sheet) continue;
    var schema = TAB_SCHEMAS[tabName];
    var tabItems = readTabRecords(sheet, tabName, schema);
    items = items.concat(tabItems);
  }

  var renewalReminderTemplate = readSingleConfigValue_(
    getPricingSpreadsheet_(),
    'renewal_reminder_template'
  );

  return {
    ok: true,
    fetchedAt: Date.now(),
    items: items,
    renewalReminderTemplate: renewalReminderTemplate,
  };
}

function readTabRecords(sheet, tabName, schema) {
  var lastRow = sheet.getLastRow();
  var maxCol = Math.max(schema.priceCol, schema.noteCol || 0);
  if (lastRow <= 1) return [];

  var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var range = sheet.getRange(1, 1, lastRow, maxCol);
  var values = range.getValues();
  var displayValues = range.getDisplayValues();

  // Thu thập vùng gộp dọc ở cột MAIL CHỦ và cột MÃ (GG One)
  var mergedRanges = range.getMergedRanges();
  var ownerByRow = {};
  var groupIdByRow = {};
  var codeByRow = {};

  for (var m = 0; m < mergedRanges.length; m++) {
    var mr = mergedRanges[m];
    var startR = mr.getRow();
    var endR = mr.getLastRow();
    var startC = mr.getColumn();
    var endC = mr.getLastColumn();

    if (startC <= schema.ownerCol && endC >= schema.ownerCol) {
      var ownerVal = String(displayValues[startR - 1][schema.ownerCol - 1] || '').trim();
      if (ownerVal) {
        for (var r = startR; r <= endR; r++) {
          ownerByRow[r] = ownerVal;
          groupIdByRow[r] = tabName + ':' + startR;
        }
      }
    }
    if (schema.codeCol && startC <= schema.codeCol && endC >= schema.codeCol) {
      var codeVal = String(displayValues[startR - 1][schema.codeCol - 1] || '').trim();
      if (codeVal) {
        for (var rc = startR; rc <= endR; rc++) {
          codeByRow[rc] = codeVal;
        }
      }
    }
  }

  var records = [];
  for (var rowIdx = 1; rowIdx <= lastRow; rowIdx++) {
    var rowVals = values[rowIdx - 1];
    var rowDisp = displayValues[rowIdx - 1];

    var rawOwnerCell = String(rowDisp[schema.ownerCol - 1] || '').trim();
    var ownerMail = ownerByRow[rowIdx] || rawOwnerCell;
    var customer = String(rowDisp[schema.customerCol - 1] || '').trim();

    // Bỏ qua dòng tiêu đề
    if (/mail\s*chủ|mail\s*khách|thông\s*tin\s*liên\s*hệ/i.test(ownerMail + ' ' + customer)) {
      continue;
    }

    // Bỏ qua dòng trống ngăn cách giữa các nhóm Family (không có cả mail chủ lẫn mail khách)
    if (!ownerMail && !customer) {
      continue;
    }

    var groupKey = groupIdByRow[rowIdx] || (tabName + ':single:' + ownerMail);
    var buyDateStr = formatCellDate(rowVals[schema.buyDateCol - 1], rowDisp[schema.buyDateCol - 1], tz);
    var expDateStr = formatCellDate(rowVals[schema.expDateCol - 1], rowDisp[schema.expDateCol - 1], tz);
    var priceRaw = rowVals[schema.priceCol - 1];
    var priceNum = parsePriceNumber(priceRaw, rowDisp[schema.priceCol - 1]);

    records.push({
      tab: tabName,
      row: rowIdx,
      groupKey: groupKey,
      code: schema.codeCol ? (codeByRow[rowIdx] || String(rowDisp[schema.codeCol - 1] || '').trim()) : '',
      ownerMail: ownerMail,
      customer: customer,
      capacity: schema.capacityCol ? String(rowDisp[schema.capacityCol - 1] || '').trim() : '',
      plan: String(rowDisp[schema.planCol - 1] || '').trim(),
      buyDate: buyDateStr,
      expireDate: expDateStr,
      contact: String(rowDisp[schema.contactCol - 1] || '').trim(),
      price: priceNum,
      note: schema.noteCol ? String(rowDisp[schema.noteCol - 1] || '').trim() : '',
      status: schema.statusCol ? parseBool(rowVals[schema.statusCol - 1], rowDisp[schema.statusCol - 1]) : true,
    });
  }

  return records;
}

// ============================================================================
// SAFE WRITE OPERATIONS (NEVER TOUCH FORMULA COLUMN OR MERGED OWNER CELL)
// ============================================================================

function validateRowTarget(sheet, tabName, schema, row, expectedOwner, expectedCustomer) {
  if (!row || row < 2 || row > sheet.getLastRow() + 5) {
    throw new Error('Số dòng không hợp lệ.');
  }
  var currentCustomer = String(sheet.getRange(row, schema.customerCol).getDisplayValue() || '').trim();
  if (
    expectedCustomer !== undefined &&
    expectedCustomer !== null &&
    currentCustomer !== String(expectedCustomer).trim()
  ) {
    throw new Error('Dữ liệu trên Google Sheet đã thay đổi, vui lòng bấm Làm mới rồi thử lại.');
  }
  if (expectedOwner !== undefined && expectedOwner !== null) {
    var ownerCell = sheet.getRange(row, schema.ownerCol);
    var actualOwner = String(ownerCell.getDisplayValue() || '').trim();
    if (!actualOwner && ownerCell.isPartOfMerge()) {
      var mrs = ownerCell.getMergedRanges();
      if (mrs.length > 0) {
        actualOwner = String(mrs[0].getCell(1, 1).getDisplayValue() || '').trim();
      }
    }
    if (actualOwner && actualOwner !== String(expectedOwner).trim()) {
      throw new Error('Nhóm Mail chủ của dòng này đã thay đổi, vui lòng tải lại.');
    }
  }
}

function writeSafeCell(sheet, schema, row, col, value) {
  if (!col || col === schema.formulaCol) return; // Bảo vệ tuyệt đối cột công thức
  sheet.getRange(row, col).setValue(value);
}

function parseFinitePriceOrNull_(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  var n = Number(raw);
  return isFinite(n) && n >= 0 ? n : null;
}

function handleAddCustomer(body, currentUser) {
  var tabName = String(body.tab || '');
  var schema = TAB_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab không hợp lệ.' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName };
  var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';

  var row = Number(body.row);
  validateRowTarget(sheet, tabName, schema, row, body.expectedOwner, '');

  var customerStr = sanitizeSheetText_(body.customer);
  var capacityStr = schema.capacityCol && body.capacity !== undefined ? sanitizeSheetText_(body.capacity) : '';
  var planStr = sanitizeSheetText_(body.plan);
  var buyDateStr = String(body.buyDate || '').trim();
  var expDateStr = String(body.expireDate || '').trim();
  var contactStr = sanitizeSheetText_(body.contact);
  var hasPriceInput = body.price !== undefined && body.price !== null && body.price !== '';
  var parsedPriceNum = parseFinitePriceOrNull_(body.price);
  if (hasPriceInput && parsedPriceNum === null) {
    return { ok: false, error: 'Giá tiền không hợp lệ (chỉ chấp nhận số >= 0).' };
  }
  var priceStr = parsedPriceNum !== null ? String(parsedPriceNum) : '';
  var noteStr = schema.noteCol && body.note !== undefined ? sanitizeSheetText_(body.note) : '';

  writeSafeCell(sheet, schema, row, schema.customerCol, customerStr);
  if (schema.capacityCol && body.capacity !== undefined) {
    writeSafeCell(sheet, schema, row, schema.capacityCol, capacityStr);
  }
  writeSafeCell(sheet, schema, row, schema.planCol, planStr);
  writeSafeCell(sheet, schema, row, schema.buyDateCol, parseDateForSheet(body.buyDate, tz));
  writeSafeCell(sheet, schema, row, schema.expDateCol, parseDateForSheet(body.expireDate, tz));
  writeSafeCell(sheet, schema, row, schema.contactCol, contactStr);
  if (parsedPriceNum !== null) {
    writeSafeCell(sheet, schema, row, schema.priceCol, parsedPriceNum);
  }
  if (schema.noteCol && body.note !== undefined) {
    writeSafeCell(sheet, schema, row, schema.noteCol, noteStr);
  }
  if (schema.statusCol) {
    writeSafeCell(sheet, schema, row, schema.statusCol, body.status !== false);
  }

  var addParts = [];
  if (body.expectedOwner) addParts.push('Nhóm: ' + body.expectedOwner);
  if (capacityStr) addParts.push('Dung lượng: ' + capacityStr);
  if (planStr) addParts.push('Gói: ' + planStr);
  if (buyDateStr || expDateStr) addParts.push('Hạn: ' + (buyDateStr || '—') + ' → ' + (expDateStr || '—'));
  if (priceStr !== '') addParts.push('Giá: ' + formatAdminPrice_(priceStr));
  if (noteStr) addParts.push('Ghi chú: ' + noteStr);
  appendAdminLog_(
    currentUser,
    'Khách hàng',
    'Thêm khách',
    tabName + ' · #' + row + ' · ' + (customerStr || '(trống)'),
    addParts.join(' | ')
  );

  return { ok: true, row: row };
}

function handleUpdateCustomer(body, currentUser) {
  var tabName = String(body.tab || '');
  var schema = TAB_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab không hợp lệ.' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName };
  var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';

  var row = Number(body.row);
  validateRowTarget(sheet, tabName, schema, row, body.expectedOwner, body.expectedCustomer);

  // Đọc giá trị cũ trước khi ghi để ghi log chính xác các trường thay đổi
  var oldCustomer = String(sheet.getRange(row, schema.customerCol).getDisplayValue() || '').trim();
  var oldCapacity = schema.capacityCol ? String(sheet.getRange(row, schema.capacityCol).getDisplayValue() || '').trim() : '';
  var oldPlan = String(sheet.getRange(row, schema.planCol).getDisplayValue() || '').trim();
  var oldBuy = formatCellDate(sheet.getRange(row, schema.buyDateCol).getValue(), sheet.getRange(row, schema.buyDateCol).getDisplayValue(), tz);
  var oldExp = formatCellDate(sheet.getRange(row, schema.expDateCol).getValue(), sheet.getRange(row, schema.expDateCol).getDisplayValue(), tz);
  var oldContact = String(sheet.getRange(row, schema.contactCol).getDisplayValue() || '').trim();
  var oldPrice = String(sheet.getRange(row, schema.priceCol).getDisplayValue() || '').trim();
  var oldNote = schema.noteCol ? String(sheet.getRange(row, schema.noteCol).getDisplayValue() || '').trim() : '';

  var changes = [];

  if (body.customer !== undefined) {
    var nextCustomer = String(body.customer || '').trim();
    writeSafeCell(sheet, schema, row, schema.customerCol, sanitizeSheetText_(nextCustomer));
    if (nextCustomer !== oldCustomer) changes.push('Khách: ' + (oldCustomer || '(trống)') + ' → ' + (nextCustomer || '(trống)'));
  }
  if (schema.capacityCol && body.capacity !== undefined) {
    var nextCap = String(body.capacity || '').trim();
    writeSafeCell(sheet, schema, row, schema.capacityCol, sanitizeSheetText_(nextCap));
    if (nextCap !== oldCapacity) changes.push('Dung lượng: ' + (oldCapacity || '(trống)') + ' → ' + (nextCap || '(trống)'));
  }
  if (body.plan !== undefined) {
    var nextPlan = String(body.plan || '').trim();
    writeSafeCell(sheet, schema, row, schema.planCol, sanitizeSheetText_(nextPlan));
    if (nextPlan !== oldPlan) changes.push('Gói: ' + (oldPlan || '(trống)') + ' → ' + (nextPlan || '(trống)'));
  }
  if (body.buyDate !== undefined) {
    var nextBuy = String(body.buyDate || '').trim();
    writeSafeCell(sheet, schema, row, schema.buyDateCol, parseDateForSheet(body.buyDate, tz));
    if (nextBuy !== oldBuy) changes.push('Ngày mua: ' + (oldBuy || '(trống)') + ' → ' + (nextBuy || '(trống)'));
  }
  if (body.expireDate !== undefined) {
    var nextExp = String(body.expireDate || '').trim();
    writeSafeCell(sheet, schema, row, schema.expDateCol, parseDateForSheet(body.expireDate, tz));
    if (nextExp !== oldExp) changes.push('Hết hạn: ' + (oldExp || '(trống)') + ' → ' + (nextExp || '(trống)'));
  }
  if (body.contact !== undefined) {
    var nextContact = String(body.contact || '').trim();
    writeSafeCell(sheet, schema, row, schema.contactCol, sanitizeSheetText_(nextContact));
    if (nextContact !== oldContact) changes.push('Liên hệ: ' + (oldContact || '(trống)') + ' → ' + (nextContact || '(trống)'));
  }
  if (body.price !== undefined) {
    var isBlankPrice = body.price === '' || body.price === null;
    var pNum = parseFinitePriceOrNull_(body.price);
    if (!isBlankPrice && pNum === null) {
      return { ok: false, error: 'Giá tiền không hợp lệ (chỉ chấp nhận số >= 0).' };
    }
    var pVal = isBlankPrice ? '' : pNum;
    writeSafeCell(sheet, schema, row, schema.priceCol, pVal);
    var nextPriceStr = pVal === '' ? '' : String(pVal);
    if (nextPriceStr !== oldPrice.replace(/[^\d.-]/g, '')) {
      changes.push(
        'Giá: ' +
          (oldPrice ? formatAdminPrice_(oldPrice) : '(trống)') +
          ' → ' +
          (nextPriceStr ? formatAdminPrice_(nextPriceStr) : '(trống)')
      );
    }
  }
  if (schema.noteCol && body.note !== undefined) {
    var nextNote = String(body.note || '').trim();
    writeSafeCell(sheet, schema, row, schema.noteCol, sanitizeSheetText_(nextNote));
    if (nextNote !== oldNote) changes.push('Ghi chú: ' + (oldNote || '(trống)') + ' → ' + (nextNote || '(trống)'));
  }
  if (schema.statusCol && body.status !== undefined) {
    writeSafeCell(sheet, schema, row, schema.statusCol, Boolean(body.status));
  }

  var targetCustomer = body.customer !== undefined ? String(body.customer || '').trim() : oldCustomer;
  var updatePrefix = body.expectedOwner ? 'Nhóm: ' + body.expectedOwner + ' | ' : '';
  appendAdminLog_(
    currentUser,
    'Khách hàng',
    'Sửa khách',
    tabName + ' · #' + row + ' · ' + (targetCustomer || oldCustomer || '(trống)'),
    updatePrefix + (changes.length > 0 ? changes.join(' | ') : 'Cập nhật trạng thái / không đổi nội dung')
  );

  return { ok: true, row: row };
}

function handleRenew(body, currentUser) {
  var tabName = String(body.tab || '');
  var schema = TAB_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab không hợp lệ.' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName };
  var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';

  var row = Number(body.row);
  validateRowTarget(sheet, tabName, schema, row, body.expectedOwner, body.expectedCustomer);

  var oldPlan = String(sheet.getRange(row, schema.planCol).getDisplayValue() || '').trim();
  var oldExp = formatCellDate(sheet.getRange(row, schema.expDateCol).getValue(), sheet.getRange(row, schema.expDateCol).getDisplayValue(), tz);

  if (body.plan !== undefined) {
    writeSafeCell(sheet, schema, row, schema.planCol, sanitizeSheetText_(body.plan));
  }
  if (body.buyDate !== undefined) {
    writeSafeCell(sheet, schema, row, schema.buyDateCol, parseDateForSheet(body.buyDate, tz));
  }
  if (body.expireDate !== undefined) {
    writeSafeCell(sheet, schema, row, schema.expDateCol, parseDateForSheet(body.expireDate, tz));
  }
  if (body.price !== undefined && body.price !== null && body.price !== '') {
    var renewPriceNum = parseFinitePriceOrNull_(body.price);
    if (renewPriceNum === null) {
      return { ok: false, error: 'Giá gia hạn không hợp lệ (chỉ chấp nhận số >= 0).' };
    }
    writeSafeCell(sheet, schema, row, schema.priceCol, renewPriceNum);
  }
  if (schema.noteCol && body.note !== undefined) {
    writeSafeCell(sheet, schema, row, schema.noteCol, sanitizeSheetText_(body.note));
  }
  if (schema.statusCol) {
    writeSafeCell(sheet, schema, row, schema.statusCol, true);
  }

  var renewParts = [];
  if (body.expectedOwner) renewParts.push('Nhóm: ' + body.expectedOwner);
  if (body.plan !== undefined) renewParts.push('Gói: ' + (oldPlan || '—') + ' → ' + String(body.plan || '').trim());
  if (body.expireDate !== undefined) renewParts.push('Hết hạn: ' + (oldExp || '—') + ' → ' + String(body.expireDate || '').trim());
  if (body.price !== undefined && body.price !== null && body.price !== '') {
    renewParts.push('Thu: ' + formatAdminPrice_(body.price));
  }
  appendAdminLog_(
    currentUser,
    'Khách hàng',
    'Gia hạn',
    tabName + ' · #' + row + ' · ' + (body.expectedCustomer || '(trống)'),
    renewParts.join(' | ')
  );

  return { ok: true, row: row };
}

function handleClearSlot(body, currentUser) {
  var tabName = String(body.tab || '');
  var schema = TAB_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab không hợp lệ.' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName };
  var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';

  var row = Number(body.row);
  validateRowTarget(sheet, tabName, schema, row, body.expectedOwner, body.expectedCustomer);

  var oldCustomer = String(sheet.getRange(row, schema.customerCol).getDisplayValue() || '').trim();
  var oldPlan = String(sheet.getRange(row, schema.planCol).getDisplayValue() || '').trim();
  var oldExp = formatCellDate(sheet.getRange(row, schema.expDateCol).getValue(), sheet.getRange(row, schema.expDateCol).getDisplayValue(), tz);

  // Chỉ xóa thông tin khách hàng, giữ nguyên ô gộp MAIL CHỦ và cột CÔNG THỨC
  writeSafeCell(sheet, schema, row, schema.customerCol, '');
  if (schema.capacityCol) writeSafeCell(sheet, schema, row, schema.capacityCol, '');
  writeSafeCell(sheet, schema, row, schema.planCol, '');
  writeSafeCell(sheet, schema, row, schema.buyDateCol, '');
  writeSafeCell(sheet, schema, row, schema.expDateCol, '');
  writeSafeCell(sheet, schema, row, schema.contactCol, '');
  writeSafeCell(sheet, schema, row, schema.priceCol, '');
  if (schema.noteCol) writeSafeCell(sheet, schema, row, schema.noteCol, '');
  if (schema.statusCol) writeSafeCell(sheet, schema, row, schema.statusCol, false);

  var clearParts = [];
  if (body.expectedOwner) clearParts.push('Nhóm: ' + body.expectedOwner);
  if (oldPlan) clearParts.push('Gói cũ: ' + oldPlan);
  if (oldExp) clearParts.push('Hết hạn cũ: ' + oldExp);
  appendAdminLog_(
    currentUser,
    'Khách hàng',
    'Xóa slot',
    tabName + ' · #' + row + ' · ' + (oldCustomer || body.expectedCustomer || '(trống)'),
    clearParts.join(' | ') || 'Đã giải phóng slot trống'
  );

  return { ok: true, row: row };
}

/**
 * Chuyển toàn bộ thông tin khách từ 1 slot đang dùng sang 1 slot trống ở nhóm Family khác
 * trong cùng tab (giữ nguyên cột công thức và ô gộp Mail chủ ở cả 2 dòng).
 */
function handleMoveSlot(body, currentUser) {
  var tabName = String(body.tab || '');
  var schema = TAB_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab không hợp lệ.' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName };

  var fromRow = Number(body.fromRow);
  var toRow = Number(body.toRow);
  if (!fromRow || !toRow || fromRow === toRow) {
    return { ok: false, error: 'Dòng nguồn và dòng đích không hợp lệ.' };
  }

  // Kiểm tra cả 2 dòng trước khi ghi để đảm bảo không ghi đè hoặc mất dữ liệu
  validateRowTarget(sheet, tabName, schema, fromRow, body.expectedFromOwner, body.expectedCustomer);
  validateRowTarget(sheet, tabName, schema, toRow, body.expectedToOwner, '');

  var customerVal = sheet.getRange(fromRow, schema.customerCol).getValue();
  var capacityVal = schema.capacityCol ? sheet.getRange(fromRow, schema.capacityCol).getValue() : '';
  var planVal = sheet.getRange(fromRow, schema.planCol).getValue();
  var buyDateVal = sheet.getRange(fromRow, schema.buyDateCol).getValue();
  var expDateVal = sheet.getRange(fromRow, schema.expDateCol).getValue();
  var contactVal = sheet.getRange(fromRow, schema.contactCol).getValue();
  var priceVal = sheet.getRange(fromRow, schema.priceCol).getValue();
  var noteVal = schema.noteCol ? sheet.getRange(fromRow, schema.noteCol).getValue() : '';
  var statusVal = schema.statusCol ? sheet.getRange(fromRow, schema.statusCol).getValue() : true;

  if (schema.capacityCol && body.capacity !== undefined) {
    capacityVal = sanitizeSheetText_(body.capacity);
  }

  // Bước 1: Ghi sang slot đích trước
  writeSafeCell(sheet, schema, toRow, schema.customerCol, customerVal);
  if (schema.capacityCol) writeSafeCell(sheet, schema, toRow, schema.capacityCol, capacityVal);
  writeSafeCell(sheet, schema, toRow, schema.planCol, planVal);
  writeSafeCell(sheet, schema, toRow, schema.buyDateCol, buyDateVal);
  writeSafeCell(sheet, schema, toRow, schema.expDateCol, expDateVal);
  writeSafeCell(sheet, schema, toRow, schema.contactCol, contactVal);
  writeSafeCell(sheet, schema, toRow, schema.priceCol, priceVal);
  if (schema.noteCol) writeSafeCell(sheet, schema, toRow, schema.noteCol, noteVal);
  if (schema.statusCol) writeSafeCell(sheet, schema, toRow, schema.statusCol, Boolean(statusVal));

  // Bước 2: Giải phóng slot nguồn
  writeSafeCell(sheet, schema, fromRow, schema.customerCol, '');
  if (schema.capacityCol) writeSafeCell(sheet, schema, fromRow, schema.capacityCol, '');
  writeSafeCell(sheet, schema, fromRow, schema.planCol, '');
  writeSafeCell(sheet, schema, fromRow, schema.buyDateCol, '');
  writeSafeCell(sheet, schema, fromRow, schema.expDateCol, '');
  writeSafeCell(sheet, schema, fromRow, schema.contactCol, '');
  writeSafeCell(sheet, schema, fromRow, schema.priceCol, '');
  if (schema.noteCol) writeSafeCell(sheet, schema, fromRow, schema.noteCol, '');
  if (schema.statusCol) writeSafeCell(sheet, schema, fromRow, schema.statusCol, false);

  SpreadsheetApp.flush();

  appendAdminLog_(
    currentUser,
    'Khách hàng',
    'Chuyển nhóm',
    tabName + ' · ' + String(customerVal || body.expectedCustomer || '(trống)'),
    'Từ #' + fromRow + ' (' + (body.expectedFromOwner || '—') + ') → #' + toRow + ' (' + (body.expectedToOwner || '—') + ')'
  );

  return { ok: true, fromRow: fromRow, toRow: toRow };
}

// ============================================================================
// HELPERS
// ============================================================================

function formatCellDate(val, disp, tz) {
  // Ưu tiên lấy đúng chuỗi ngày đang hiển thị trên Google Sheet (tránh tuyệt đối lệch múi giờ +-1 ngày)
  var s = String(disp || '').trim();
  var dispMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dispMatch) {
    var dd = ('0' + dispMatch[1]).slice(-2);
    var mm = ('0' + dispMatch[2]).slice(-2);
    return dd + '-' + mm + '-' + dispMatch[3];
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, tz || 'Asia/Ho_Chi_Minh', 'dd-MM-yyyy');
  }
  if (!s) return '';
  return s.replace(/\//g, '-');
}

function parseDateForSheet(str, tz) {
  var s = String(str || '').trim();
  if (!s) return '';
  var m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    var dd = ('0' + m[1]).slice(-2);
    var mm = ('0' + m[2]).slice(-2);
    // Dùng đúng múi giờ của file Sheet để ghi vào ô không bao giờ bị lệch +-1 ngày
    return Utilities.parseDate(dd + '-' + mm + '-' + m[3], tz || 'Asia/Ho_Chi_Minh', 'dd-MM-yyyy');
  }
  return s;
}

function parsePriceNumber(val, disp) {
  if (typeof val === 'number' && isFinite(val)) return val;
  var s = String(disp || '').replace(/[^\d.-]/g, '');
  if (!s) return null;
  var n = Number(s);
  return isFinite(n) ? n : null;
}

function parseBool(val, disp) {
  if (typeof val === 'boolean') return val;
  var s = String(disp || '').trim().toUpperCase();
  if (s === 'FALSE' || s === 'F' || s === '0') return false;
  return true;
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

// ============================================================================
// KHO TÀI KHOẢN GỐC 2FA (Tabs `MK YTB VN`, `MK GG One`, `MK Office 365` trong KTIT Store App)
// ============================================================================

var VAULT_SCHEMAS = {
  'YTB VN': {
    sheetName: 'MK YTB VN',
    headerRow: 5,
    dataStartRow: 8,
    nameCol: 2,         // B: Tên
    emailCol: 3,        // C: Email
    passCol: 4,         // D: Mật khẩu
    totpCol: 5,         // E: 2FA
    countryCol: 6,      // F: Quốc gia Đăng ký
    cardCol: 7,         // G: Thẻ gia hạn
    monthlyRenewCol: 8, // H: Ngày gia hạn hằng tháng
    maxCol: 8,
  },
  'GG One': {
    sheetName: 'MK GG One',
    headerRow: 5,
    dataStartRow: 8,
    codeCol: 2,         // B: Mã (01 - 10TB...)
    familyOwnerCol: 3,  // C: Chủ Family
    nameCol: 4,         // D: Tên
    emailCol: 5,        // E: Email (có thể merge)
    passCol: 6,         // F: Mật khẩu (có thể merge)
    totpCol: 7,         // G: 2FA (có thể merge)
    capacityCol: 8,     // H: Dung lượng
    buyDateCol: 9,      // I: Ngày mua
    expDateCol: 10,     // J: Ngày hết hạn
    maxCol: 10,
  },
  'Office 365': {
    sheetName: 'MK Office 365',
    headerRow: 5,
    dataStartRow: 7,
    nameCol: 2,         // B: Tên
    emailCol: 3,        // C: Email
    passCol: 4,         // D: Mật khẩu
    totpCol: 5,         // E: 2FA
    buyDateCol: 6,      // F: Ngày Mua Fam
    expDateCol: 7,      // G: Ngày Hết hạn
    formulaCol: 8,      // H: Thời gian còn lại (CÔNG THỨC - CẤM GHI)
    planTypeCol: 9,     // I: Loại
    priceCol: 10,       // J: Giá
    sourceCol: 11,      // K: Nguồn
    maxCol: 11,
  },
};

function getVaultSpreadsheet() {
  return getAppSpreadsheet_();
}

function getVaultSheet_(ss, tabName) {
  var schema = VAULT_SCHEMAS[tabName];
  if (!schema) return null;
  return ss.getSheetByName(schema.sheetName || tabName);
}

function handleVaultList() {
  var ss = getVaultSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var tabNames = ['YTB VN', 'GG One', 'Office 365'];
  var items = [];

  for (var t = 0; t < tabNames.length; t++) {
    var tabName = tabNames[t];
    var sheet = getVaultSheet_(ss, tabName);
    if (!sheet) continue;
    var schema = VAULT_SCHEMAS[tabName];
    var tabItems = readVaultTabRecords(sheet, tabName, schema, tz);
    items = items.concat(tabItems);
  }

  return {
    ok: true,
    fetchedAt: Date.now(),
    items: items,
  };
}

function readVaultTabRecords(sheet, tabName, schema, tz) {
  var lastRow = sheet.getLastRow();
  if (lastRow < schema.dataStartRow) return [];

  var numRows = lastRow - schema.dataStartRow + 1;
  var range = sheet.getRange(schema.dataStartRow, 1, numRows, schema.maxCol);
  var values = range.getValues();
  var displayValues = range.getDisplayValues();
  var mergedRanges = range.getMergedRanges();

  // Lưu giá trị kế thừa cho các ô bị merge dọc (đặc biệt E/F/G ở GG One)
  var mergedValByKey = {};
  var sharedRows = {};
  var mergeMasterByRow = {};

  for (var m = 0; m < mergedRanges.length; m++) {
    var mr = mergedRanges[m];
    var startR = mr.getRow();
    var endR = mr.getLastRow();
    var startC = mr.getColumn();
    var endC = mr.getLastColumn();
    var localStartR = startR - schema.dataStartRow;
    if (localStartR < 0 || localStartR >= displayValues.length) continue;

    for (var c = startC; c <= endC; c++) {
      if (c > schema.maxCol) continue;
      var masterVal = String(displayValues[localStartR][c - 1] || '').trim();
      for (var r = startR; r <= endR; r++) {
        mergedValByKey[r + ':' + c] = masterVal;
        if (endR > startR && (c === schema.emailCol || c === schema.passCol || c === schema.totpCol)) {
          sharedRows[r] = true;
          mergeMasterByRow[r] = startR;
        }
      }
    }
  }

  function cellStr(rowIdx, localIdx, col) {
    if (!col) return '';
    var key = rowIdx + ':' + col;
    if (mergedValByKey[key] !== undefined) return mergedValByKey[key];
    return String(displayValues[localIdx][col - 1] || '').trim();
  }

  var records = [];
  for (var i = 0; i < numRows; i++) {
    var rowIdx = schema.dataStartRow + i;
    var rowVals = values[i];
    var rowDisp = displayValues[i];

    var name = cellStr(rowIdx, i, schema.nameCol);
    var code = cellStr(rowIdx, i, schema.codeCol);
    var familyOwner = cellStr(rowIdx, i, schema.familyOwnerCol);
    var email = cellStr(rowIdx, i, schema.emailCol);
    var password = cellStr(rowIdx, i, schema.passCol);
    var totpSecret = cellStr(rowIdx, i, schema.totpCol);

    // Bỏ qua dòng trống phân cách
    if (!name && !code && !email && !familyOwner) continue;

    // Bỏ qua nếu vô tình gặp dòng tiêu đề phụ
    if (/^(tên|mã|email|mật khẩu)$/i.test(name) && /email/i.test(email)) continue;

    records.push({
      tab: tabName,
      row: rowIdx,
      name: name,
      code: code,
      familyOwner: familyOwner,
      email: email,
      password: password,
      totpSecret: totpSecret,
      country: cellStr(rowIdx, i, schema.countryCol),
      card: cellStr(rowIdx, i, schema.cardCol),
      monthlyRenewDay: cellStr(rowIdx, i, schema.monthlyRenewCol),
      capacity: cellStr(rowIdx, i, schema.capacityCol),
      buyDate: schema.buyDateCol
        ? formatCellDate(rowVals[schema.buyDateCol - 1], rowDisp[schema.buyDateCol - 1], tz)
        : '',
      expireDate: schema.expDateCol
        ? formatCellDate(rowVals[schema.expDateCol - 1], rowDisp[schema.expDateCol - 1], tz)
        : '',
      planType: cellStr(rowIdx, i, schema.planTypeCol),
      price: cellStr(rowIdx, i, schema.priceCol),
      source: cellStr(rowIdx, i, schema.sourceCol),
      sharedCreds: Boolean(sharedRows[rowIdx]),
      mergeMasterRow: mergeMasterByRow[rowIdx] || undefined,
    });
  }

  return records;
}

function writeVaultCellSafe(sheet, schema, row, col, value, forcePlainText) {
  if (!col || col === schema.formulaCol) return; // Bảo vệ tuyệt đối cột công thức
  var cell = sheet.getRange(row, col);
  var targetCell = cell;
  if (cell.isPartOfMerge()) {
    var mrs = cell.getMergedRanges();
    if (mrs.length > 0) {
      targetCell = mrs[0].getCell(1, 1);
    }
  }
  if (forcePlainText) {
    // Ép định dạng text thuần '@' để mật khẩu / 2FA bắt đầu bằng =,+,-,@ không bị thực thi công thức mà vẫn giữ nguyên ký tự gốc
    targetCell.setNumberFormat('@');
  }
  targetCell.setValue(value);
}

function readVaultEffectiveCell_(sheet, row, col) {
  if (!col) return '';
  var cell = sheet.getRange(row, col);
  var val = String(cell.getDisplayValue() || '').trim();
  if (!val && cell.isPartOfMerge()) {
    var mrs = cell.getMergedRanges();
    if (mrs.length > 0) {
      val = String(mrs[0].getCell(1, 1).getDisplayValue() || '').trim();
    }
  }
  return val;
}

function validateVaultRowTarget_(sheet, schema, row, expectedEmail, expectedName) {
  if (expectedEmail !== undefined && expectedEmail !== null && schema.emailCol) {
    var actualEmail = readVaultEffectiveCell_(sheet, row, schema.emailCol);
    if (actualEmail !== String(expectedEmail).trim()) {
      throw new Error('Dữ liệu Kho tài khoản trên Google Sheet đã thay đổi (Email không khớp), vui lòng bấm Làm mới rồi thử lại.');
    }
  }
  if (expectedName !== undefined && expectedName !== null && schema.nameCol) {
    var actualName = readVaultEffectiveCell_(sheet, row, schema.nameCol);
    if (actualName !== String(expectedName).trim()) {
      throw new Error('Dữ liệu Kho tài khoản trên Google Sheet đã thay đổi (Tên không khớp), vui lòng bấm Làm mới rồi thử lại.');
    }
  }
}

function applyVaultPayloadToRow(sheet, schema, row, body, tz) {
  if (schema.codeCol && body.code !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.codeCol, sanitizeSheetText_(body.code), false);
  }
  if (schema.familyOwnerCol && body.familyOwner !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.familyOwnerCol, sanitizeSheetText_(body.familyOwner), false);
  }
  if (schema.nameCol && body.name !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.nameCol, sanitizeSheetText_(body.name), false);
  }
  if (schema.emailCol && body.email !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.emailCol, sanitizeSheetText_(body.email), false);
  }
  if (schema.passCol && body.password !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.passCol, String(body.password || '').trim(), true);
  }
  if (schema.totpCol && body.totpSecret !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.totpCol, String(body.totpSecret || '').trim(), true);
  }
  if (schema.countryCol && body.country !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.countryCol, sanitizeSheetText_(body.country), false);
  }
  if (schema.cardCol && body.card !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.cardCol, sanitizeSheetText_(body.card), false);
  }
  if (schema.monthlyRenewCol && body.monthlyRenewDay !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.monthlyRenewCol, sanitizeSheetText_(body.monthlyRenewDay), false);
  }
  if (schema.capacityCol && body.capacity !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.capacityCol, sanitizeSheetText_(body.capacity), false);
  }
  if (schema.buyDateCol && body.buyDate !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.buyDateCol, parseDateForSheet(body.buyDate, tz), false);
  }
  if (schema.expDateCol && body.expireDate !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.expDateCol, parseDateForSheet(body.expireDate, tz), false);
  }
  if (schema.planTypeCol && body.planType !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.planTypeCol, sanitizeSheetText_(body.planType), false);
  }
  if (schema.priceCol && body.price !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.priceCol, sanitizeSheetText_(body.price), false);
  }
  if (schema.sourceCol && body.source !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.sourceCol, sanitizeSheetText_(body.source), false);
  }
}

function handleVaultAdd(body, currentUser) {
  var tabName = String(body.tab || '');
  var schema = VAULT_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab Kho tài khoản không hợp lệ.' };

  var ss = getVaultSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var sheet = getVaultSheet_(ss, tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + (schema.sheetName || tabName) + ' trong KTIT Store App.' };

  var lastRow = Math.max(sheet.getLastRow(), schema.dataStartRow - 1);
  var targetRow = lastRow + 1;

  applyVaultPayloadToRow(sheet, schema, targetRow, body, tz);

  var label = String(body.email || body.name || body.familyOwner || body.code || '(trống)').trim();
  var parts = [];
  if (body.code) parts.push('Mã: ' + String(body.code).trim());
  if (body.name && String(body.name).trim() !== label) parts.push('Tên: ' + String(body.name).trim());
  if (body.familyOwner && String(body.familyOwner).trim() !== label) parts.push('Nhóm: ' + String(body.familyOwner).trim());
  if (body.password) parts.push('Có mật khẩu (ẩn)');
  if (body.totpSecret) parts.push('Có mã 2FA (ẩn)');
  appendAdminLog_(
    currentUser,
    'Tài khoản gốc',
    'Thêm TK gốc',
    tabName + ' · #' + targetRow + ' · ' + label,
    parts.join(' | ') || 'Đã thêm tài khoản gốc mới'
  );

  return { ok: true, row: targetRow };
}

function handleVaultUpdate(body, currentUser) {
  var tabName = String(body.tab || '');
  var schema = VAULT_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab Kho tài khoản không hợp lệ.' };

  var ss = getVaultSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var sheet = getVaultSheet_(ss, tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + (schema.sheetName || tabName) + ' trong KTIT Store App.' };

  var row = Number(body.row);
  if (!row || row < schema.dataStartRow || row > sheet.getLastRow() + 5) {
    return { ok: false, error: 'Số dòng không hợp lệ.' };
  }

  validateVaultRowTarget_(sheet, schema, row, body.expectedEmail, body.expectedName);

  var oldEmail = schema.emailCol ? readVaultEffectiveCell_(sheet, row, schema.emailCol) : '';
  var oldName = schema.nameCol ? readVaultEffectiveCell_(sheet, row, schema.nameCol) : '';
  var oldPass = schema.passCol ? readVaultEffectiveCell_(sheet, row, schema.passCol) : '';
  var oldTotp = schema.totpCol ? readVaultEffectiveCell_(sheet, row, schema.totpCol) : '';

  applyVaultPayloadToRow(sheet, schema, row, body, tz);

  var vChanges = [];
  if (schema.emailCol && body.email !== undefined && String(body.email || '').trim() !== oldEmail) {
    vChanges.push('Email: ' + (oldEmail || '(trống)') + ' → ' + (String(body.email || '').trim() || '(trống)'));
  }
  if (schema.nameCol && body.name !== undefined && String(body.name || '').trim() !== oldName) {
    vChanges.push('Tên: ' + (oldName || '(trống)') + ' → ' + (String(body.name || '').trim() || '(trống)'));
  }
  if (schema.passCol && body.password !== undefined && String(body.password || '').trim() !== oldPass) {
    vChanges.push('Đã đổi mật khẩu (ẩn)');
  }
  if (schema.totpCol && body.totpSecret !== undefined && String(body.totpSecret || '').trim() !== oldTotp) {
    vChanges.push('Đã cập nhật mã 2FA (ẩn)');
  }
  var label = String(body.email || oldEmail || body.name || oldName || body.code || '(trống)').trim();
  appendAdminLog_(
    currentUser,
    'Tài khoản gốc',
    'Sửa TK gốc',
    tabName + ' · #' + row + ' · ' + label,
    vChanges.length > 0 ? vChanges.join(' | ') : 'Cập nhật thông tin tài khoản gốc'
  );

  return { ok: true, row: row };
}

function isMultiRowMergedCell(sheet, row, col) {
  if (!col) return false;
  var cell = sheet.getRange(row, col);
  if (!cell.isPartOfMerge()) return false;
  var mrs = cell.getMergedRanges();
  return mrs.length > 0 && mrs[0].getNumRows() > 1;
}

function handleVaultDelete(body, currentUser) {
  var tabName = String(body.tab || '');
  var schema = VAULT_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab Kho tài khoản không hợp lệ.' };

  var ss = getVaultSpreadsheet();
  var sheet = getVaultSheet_(ss, tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + (schema.sheetName || tabName) + ' trong KTIT Store App.' };

  var row = Number(body.row);
  if (!row || row < schema.dataStartRow || row > sheet.getLastRow() + 5) {
    return { ok: false, error: 'Số dòng không hợp lệ.' };
  }

  validateVaultRowTarget_(sheet, schema, row, body.expectedEmail, body.expectedName);

  var delLabel =
    (schema.emailCol ? readVaultEffectiveCell_(sheet, row, schema.emailCol) : '') ||
    (schema.nameCol ? readVaultEffectiveCell_(sheet, row, schema.nameCol) : '') ||
    (schema.codeCol ? readVaultEffectiveCell_(sheet, row, schema.codeCol) : '') ||
    '(trống)';

  // Chỉ xóa trắng nội dung các ô trên dòng đó — giữ nguyên công thức cột Thời gian còn lại & không vỡ ô merge
  var ownCols = [
    schema.codeCol,
    schema.familyOwnerCol,
    schema.nameCol,
    schema.countryCol,
    schema.cardCol,
    schema.monthlyRenewCol,
    schema.capacityCol,
    schema.buyDateCol,
    schema.expDateCol,
    schema.planTypeCol,
    schema.priceCol,
    schema.sourceCol,
  ];
  for (var i = 0; i < ownCols.length; i++) {
    var col = ownCols[i];
    if (col && col !== schema.formulaCol && !isMultiRowMergedCell(sheet, row, col)) {
      sheet.getRange(row, col).setValue('');
    }
  }

  // Chỉ xóa Email / Mật khẩu / 2FA nếu KHÔNG thuộc vùng merge nhiều dòng (tránh xóa nhầm tài khoản dùng chung)
  var credCols = [schema.emailCol, schema.passCol, schema.totpCol];
  for (var j = 0; j < credCols.length; j++) {
    var cCol = credCols[j];
    if (cCol && !isMultiRowMergedCell(sheet, row, cCol)) {
      sheet.getRange(row, cCol).setValue('');
    }
  }

  appendAdminLog_(
    currentUser,
    'Tài khoản gốc',
    'Xóa TK gốc',
    tabName + ' · #' + row + ' · ' + delLabel,
    'Đã xóa thông tin tài khoản gốc khỏi dòng #' + row
  );

  return { ok: true, row: row };
}

// ============================================================================
// GHI LỊCH SỬ XEM ALBUM GOOGLE DRIVE (2 TAB: Drive_TuMo & Drive_ChiaSe)
// ============================================================================

var DEFAULT_CONFIG_SHEET_ID = '1XC7CBM3CkzXHqL2HCJfGmiwKCFmoaVmfB-tQN9uwS5g';

function checkPublicRateLimit_(bucket, maxPerMinute) {
  try {
    var cache = CacheService.getScriptCache();
    var ipPart = CURRENT_REQUEST_IP_ ? CURRENT_REQUEST_IP_.toLowerCase() : 'global';
    var key = 'ktit_pub_rl:' + bucket + ':' + ipPart;
    var count = Number(cache.get(key) || '0') + 1;
    cache.put(key, String(count), 60);
    return count <= maxPerMinute;
  } catch (err) {
    return true;
  }
}

function handleLogDriveHistory(body) {
  if (!checkPublicRateLimit_('drive_hist', 15)) {
    return { ok: true, skipped: true, rateLimited: true };
  }

  var rawFolderId = String(body.folderId || '').trim();
  var folderId = /^[a-zA-Z0-9_-]{10,120}$/.test(rawFolderId) ? rawFolderId : '—';
  var driveLink = sanitizeSheetText_(String(body.driveLink || '').trim().slice(0, 300));
  if (folderId === '—' && !driveLink) {
    return { ok: false, error: 'Thiếu thông tin link hoặc Folder ID.' };
  }
  if (!driveLink && folderId !== '—') {
    driveLink = 'https://drive.google.com/drive/folders/' + folderId;
  }

  var mode = String(body.mode || 'manual') === 'shared' ? 'shared' : 'manual';
  var tabName = mode === 'shared' ? 'Drive_ChiaSe' : 'Drive_TuMo';
  var statusText = sanitizeSheetText_(String(body.status || 'Thành công').trim().slice(0, 120)) || 'Thành công';

  // Chống bấm đúp cực ngắn (4 giây) cho cùng 1 link + trạng thái
  var cache = CacheService.getScriptCache();
  var dedupKey = 'ktit_drv_log_' + mode + '_' + folderId + '_' + statusText.slice(0, 20);
  if (cache.get(dedupKey)) {
    return { ok: true, skipped: true };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) {
    return { ok: true, skipped: true };
  }

  try {
    var ss = getAppSpreadsheet_();
    var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';

    var sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      sheet = ss.insertSheet(tabName);
      sheet.appendRow([
        'Thời gian',
        'Tên Album',
        'Folder ID',
        'Link Google Drive',
        'Số ảnh / video',
        'Trạng thái',
        'Thiết bị',
      ]);
      sheet.getRange(1, 1, 1, 7).setFontWeight('bold');
      sheet.setFrozenRows(1);
    } else {
      if (!String(sheet.getRange(1, 6).getDisplayValue() || '').trim()) {
        sheet.getRange(1, 6).setValue('Trạng thái').setFontWeight('bold');
      }
      if (!String(sheet.getRange(1, 7).getDisplayValue() || '').trim()) {
        sheet.getRange(1, 7).setValue('Thiết bị').setFontWeight('bold');
      }
    }

    var timestamp = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
    var albumTitle = sanitizeSheetText_(String(body.albumTitle || '').trim().slice(0, 180)) || '—';
    var mediaCount = Number(body.mediaCount);
    var countVal = isFinite(mediaCount) && mediaCount >= 0 ? mediaCount : 0;
    var deviceStr = sanitizeSheetText_(String(body.device || '').trim().slice(0, 120)) || '—';

    sheet.appendRow([timestamp, albumTitle, folderId, driveLink, countVal, statusText, deviceStr]);
    cache.put(dedupKey, '1', 4);

    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// QUẢN LÝ LINK RÚT GỌN ALBUM GỬI KHÁCH (/album/:slug -> Tab `Album_Links`)
// ============================================================================
// Cấu trúc 7 cột trên tab `Album_Links` của file Sheet Quản lý (KTIT Store App):
// A: slug        (VD: ky-yeu-kt)
// B: folderId    (ID thư mục Google Drive gốc)
// C: title       (Tên hiển thị của album trên Hero Cover & tiêu đề tab)
// D: coverId     (ID ảnh bìa mở màn đã chọn; để trống = tự động chọn thông minh)
// E: fontId      (Mã Google Font tiêu đề, VD: playfair-display, dancing-script...)
// F: resourceKey (Resource Key của Google Drive nếu link cũ có yêu cầu)
// G: updatedAt   (Thời điểm tạo / cập nhật gần nhất)

var ALBUM_LINKS_TAB_NAME = 'Album_Links';

/**
 * Chuẩn hóa chuỗi tiếng Việt / ký tự bất kỳ thành slug URL sạch (chỉ gồm a-z, 0-9 và dấu gạch ngang).
 */
function sanitizeAlbumSlug_(raw, fallbackFolderId) {
  var str = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a')
    .replace(/[èéẹẻẽêềếệểễ]/g, 'e')
    .replace(/[ìíịỉĩ]/g, 'i')
    .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
    .replace(/[ùúụủũưừứựửữ]/g, 'u')
    .replace(/[ỳýỵỷỹ]/g, 'y')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  if (str.length >= 2) return str;
  var suffix = String(fallbackFolderId || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toLowerCase();
  return 'album-' + (suffix || 'ktit');
}

/**
 * Lấy hoặc tự động khởi tạo tab `Album_Links` với đầy đủ dòng tiêu đề.
 */
function ensureAlbumLinksSheet_(ss) {
  var sheet = ss.getSheetByName(ALBUM_LINKS_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(ALBUM_LINKS_TAB_NAME);
    sheet.appendRow([
      'slug',
      'folderId',
      'title',
      'coverId',
      'fontId',
      'resourceKey',
      'updatedAt',
    ]);
    sheet.getRange(1, 1, 1, 7).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Tạo mới hoặc cập nhật link rút gọn cho album:
 * - Chống spam: giới hạn 10 lần/phút/IP.
 * - Bảo vệ chống ghi đè link khách cũ:
 *   + Nếu `slug` đã tồn tại và caller có Admin token hợp lệ (trỏ cùng `folderId`) -> cho cập nhật ngay trên dòng cũ.
 *   + Nếu không có Admin token hợp lệ -> TUYỆT ĐỐI KHÔNG ghi đè dòng cũ, tự gắn hậu tố `-2`, `-3`... để tạo link mới an toàn.
 */
function handleSaveAlbumLink(body) {
  if (!checkPublicRateLimit_('album_link', 10)) {
    return { ok: false, code: 'RATE_LIMITED', error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau 1 phút.' };
  }

  var rawFolderId = String(body.folderId || '').trim();
  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(rawFolderId)) {
    return { ok: false, error: 'Folder ID Google Drive không hợp lệ.' };
  }

  var rawTitle = String(body.title || '').trim().slice(0, 180) || 'Album Ảnh';
  var safeTitle = sanitizeSheetText_(rawTitle);
  var baseSlug = sanitizeAlbumSlug_(body.slug || rawTitle, rawFolderId);
  var rawCoverId = String(body.coverId || '').trim();
  var coverId = /^[a-zA-Z0-9_-]{10,120}$/.test(rawCoverId) ? rawCoverId : '';
  var rawFontId = String(body.fontId || '').trim().slice(0, 40);
  var fontId = /^[a-z0-9-]{2,40}$/.test(rawFontId) ? rawFontId : 'playfair-display';
  var rawResourceKey = String(body.resourceKey || '').trim().slice(0, 120);
  var safeResourceKey = sanitizeSheetText_(rawResourceKey);
  var albumAuth = body.token ? verifyToken(body.token) : null;
  var isAdminCaller = Boolean(
    albumAuth && albumAuth.ok && (albumAuth.role === 'super_admin' || albumAuth.role === 'manager')
  );

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { ok: false, error: 'Hệ thống đang bận, vui lòng thử lại sau giây lát.' };
  }

  try {
    var ss = getAppSpreadsheet_();
    var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
    var sheet = ensureAlbumLinksSheet_(ss);

    var lastRow = sheet.getLastRow();
    var existingSlugs = {};
    var matchedRowIndex = -1;

    if (lastRow >= 2) {
      var values = sheet.getRange(2, 1, lastRow - 1, 2).getDisplayValues();
      for (var i = 0; i < values.length; i++) {
        var rowSlug = String(values[i][0] || '').trim().toLowerCase();
        var rowFolder = String(values[i][1] || '').trim();
        if (!rowSlug) continue;
        existingSlugs[rowSlug] = rowFolder;
        if (rowSlug === baseSlug && rowFolder === rawFolderId) {
          matchedRowIndex = i + 2; // 1-based row trên Sheet
        }
      }
    }

    var timestamp = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
    var finalSlug = baseSlug;

    if (matchedRowIndex !== -1 && isAdminCaller) {
      // Chỉ cho phép Admin đã đăng nhập ghi đè metadata trên slug đã tồn tại
      sheet
        .getRange(matchedRowIndex, 1, 1, 7)
        .setValues([[finalSlug, rawFolderId, safeTitle, coverId, fontId, safeResourceKey, timestamp]]);
    } else {
      // Nếu slug đã tồn tại (của folder khác, hoặc khách không phải Admin) -> luôn tạo hậu tố -2, -3... để không ghi đè link cũ
      var suffixNum = 2;
      while (existingSlugs[finalSlug] && (!isAdminCaller || existingSlugs[finalSlug] !== rawFolderId)) {
        finalSlug = baseSlug + '-' + suffixNum;
        suffixNum++;
      }

      var reusedRow = -1;
      if (isAdminCaller && lastRow >= 2 && existingSlugs[finalSlug] === rawFolderId) {
        var checkVals = sheet.getRange(2, 1, lastRow - 1, 2).getDisplayValues();
        for (var j = 0; j < checkVals.length; j++) {
          if (
            String(checkVals[j][0] || '').trim().toLowerCase() === finalSlug &&
            String(checkVals[j][1] || '').trim() === rawFolderId
          ) {
            reusedRow = j + 2;
            break;
          }
        }
      }

      if (reusedRow !== -1) {
        sheet
          .getRange(reusedRow, 1, 1, 7)
          .setValues([[finalSlug, rawFolderId, safeTitle, coverId, fontId, safeResourceKey, timestamp]]);
      } else {
        sheet.appendRow([finalSlug, rawFolderId, safeTitle, coverId, fontId, safeResourceKey, timestamp]);
      }
    }

    return {
      ok: true,
      slug: finalSlug,
      record: {
        slug: finalSlug,
        folderId: rawFolderId,
        title: rawTitle,
        coverId: coverId,
        fontId: fontId,
        resourceKey: rawResourceKey,
        updatedAt: timestamp,
      },
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Tra cứu thông tin album từ `slug` trên tab `Album_Links` (dùng làm fallback tức thì khi gviz CDN chưa kịp làm mới).
 */
function handleGetAlbumLink(body) {
  if (!checkPublicRateLimit_('album_get', 60)) {
    return { ok: false, code: 'RATE_LIMITED', error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau 1 phút.' };
  }
  var slug = String(body.slug || '').trim().toLowerCase();
  if (!slug) {
    return { ok: false, code: 'NOT_FOUND', error: 'Thiếu slug album.' };
  }

  var ss = getAppSpreadsheet_();
  var sheet = ss.getSheetByName(ALBUM_LINKS_TAB_NAME);
  if (!sheet || sheet.getLastRow() < 2) {
    return { ok: false, code: 'NOT_FOUND', error: 'Chưa có dữ liệu link rút gọn.' };
  }

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).getDisplayValues();
  for (var i = 0; i < rows.length; i++) {
    var rowSlug = String(rows[i][0] || '').trim().toLowerCase();
    if (rowSlug === slug) {
      return {
        ok: true,
        record: {
          slug: rowSlug,
          folderId: String(rows[i][1] || '').trim(),
          title: String(rows[i][2] || '').trim(),
          coverId: String(rows[i][3] || '').trim(),
          fontId: String(rows[i][4] || '').trim() || 'playfair-display',
          resourceKey: String(rows[i][5] || '').trim(),
          updatedAt: String(rows[i][6] || '').trim(),
        },
      };
    }
  }

  return { ok: false, code: 'NOT_FOUND', error: 'Không tìm thấy link album này.' };
}

// ============================================================================
// QUẢN LÝ BẢNG GIÁ SẢN PHẨM SỐ TRONG ADMIN PANEL (Tab `Bảng Giá` + `Price_Log`)
// ============================================================================
// Cột trên tab `Bảng Giá` (dòng tiêu đề ở hàng 7, dữ liệu bắt đầu từ hàng 8):
// A (1): STT
// B (2): TÊN SẢN PHẨM        (có thể gộp dọc theo các kỳ hạn của cùng 1 sản phẩm)
// C (3): Loại                (có thể gộp dọc cho 1 hoặc nhiều sản phẩm liền kề)
// D (4): THỜI HẠN            (1 hàng / kỳ hạn)
// E (5): GIÁ SẢN PHẨM        (số định dạng #,##0 hoặc chữ "Liên hệ" hoặc trống)
// F (6): THỜI HẠN BẢO HÀNH   (VD: FULL-TIME, Không bảo hành)
// G (7): GHI CHÚ             (có thể gộp dọc cho 1 hoặc nhiều sản phẩm liền kề)
// H (8): ẨN/HIỆN SẢN PHẨM    (checkbox TRUE/FALSE, có thể gộp dọc theo sản phẩm)
// I (9): GIÁ/THÁNG & TIẾT KIỆM (checkbox TRUE/FALSE, từng dòng)
// J (10): GÓI TIÊU BIỂU        (checkbox TRUE/FALSE, từng dòng — hiện ở Ctrl K)

var PRICING_TAB_NAME = 'Bảng Giá';
var PRICING_LOG_TAB_NAME = 'Price_Log';
var PRICING_HEADER_ROW = 7;
var PRICING_START_ROW = 8;
var PRICING_COL_COUNT = 10;

function getAppSpreadsheet_() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  var props = PropertiesService.getScriptProperties();
  var sheetId = String(props.getProperty('CONFIG_SHEET_ID') || DEFAULT_CONFIG_SHEET_ID).trim();
  return SpreadsheetApp.openById(sheetId);
}

function getPricingSpreadsheet_() {
  return getAppSpreadsheet_();
}

function getPricingSheet_(ss) {
  var sheet = ss.getSheetByName(PRICING_TAB_NAME);
  if (!sheet) {
    throw new Error('Không tìm thấy tab "' + PRICING_TAB_NAME + '" trên Google Sheet quản lý.');
  }
  return sheet;
}

function parsePriceInput_(raw) {
  var s = String(raw === null || raw === undefined ? '' : raw).trim();
  if (!s) {
    return { kind: 'empty', num: null, text: '' };
  }
  if (/liên hệ|lien he|inbox|báo giá|bao gia/i.test(s)) {
    return { kind: 'text', num: null, text: s };
  }
  if (/^[\d.,\s]+$/.test(s)) {
    var digits = s.replace(/[^\d]/g, '');
    if (digits.length > 0) {
      var n = Math.round(Number(digits));
      if (isFinite(n) && n > 0) {
        return { kind: 'number', num: n, text: String(n) };
      }
    }
  }
  return { kind: 'text', num: null, text: s };
}

function formatPriceDisplay_(val, disp) {
  if (typeof val === 'number' && isFinite(val) && val > 0) {
    return { price: Math.round(val), priceText: String(Math.round(val)) };
  }
  var s = String(disp || val || '').trim();
  if (!s) return { price: null, priceText: '' };
  var parsed = parsePriceInput_(s);
  if (parsed.kind === 'number') {
    return { price: parsed.num, priceText: String(parsed.num) };
  }
  return { price: null, priceText: s };
}

function parseSheetBool_(val, disp, fallback) {
  if (typeof val === 'boolean') return val;
  var s = String(disp || val || '').trim().toLowerCase();
  if (!s) return fallback;
  if (/^(true|t|1|hiện|hien|show|yes|y)$/i.test(s)) return true;
  if (/^(false|f|0|ẩn|an|hide|hidden|no|n)$/i.test(s)) return false;
  return fallback;
}

function computePricingRowHash_(rowObj) {
  var canonical = [
    String(rowObj.stt),
    String(rowObj.name || '').trim(),
    String(rowObj.type || '').trim(),
    String(rowObj.duration || '').trim(),
    rowObj.price !== null ? String(rowObj.price) : String(rowObj.priceText || '').trim(),
    String(rowObj.warranty || '').trim(),
    String(rowObj.note || '').trim(),
    rowObj.visible ? '1' : '0',
    rowObj.showSavings ? '1' : '0',
    rowObj.featured ? '1' : '0',
  ].join('\x1f');
  return sha256Hex(canonical).slice(0, 16);
}

/**
 * Xây dựng bản đồ ô gộp theo cột (B=2, C=3, G=7, H=8) trong phạm vi dữ liệu bảng giá.
 * key = row + ':' + col -> { top: number, bottom: number }
 */
function buildMergeMap_(sheet, startRow, numRows) {
  var map = {};
  if (numRows <= 0) return map;
  var mergedRanges = sheet.getRange(startRow, 1, numRows, PRICING_COL_COUNT).getMergedRanges();
  for (var i = 0; i < mergedRanges.length; i++) {
    var mr = mergedRanges[i];
    var r1 = mr.getRow();
    var r2 = mr.getLastRow();
    var c1 = mr.getColumn();
    var c2 = mr.getLastColumn();
    for (var c = c1; c <= c2; c++) {
      for (var r = r1; r <= r2; r++) {
        map[r + ':' + c] = { top: r1, bottom: r2 };
      }
    }
  }
  return map;
}

function getMergeSpan_(mergeMap, row, col) {
  var span = mergeMap[row + ':' + col];
  return span ? [span.top, span.bottom] : [row, row];
}

/**
 * Đọc toàn bộ dữ liệu sản phẩm đang có trên tab `Bảng Giá` (bỏ qua dòng trống & dòng chân trang).
 */
function readPricingSheetState_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < PRICING_START_ROW) {
    return { rows: [], lastProductRow: PRICING_HEADER_ROW, mergeMap: {} };
  }

  var numRows = lastRow - PRICING_START_ROW + 1;
  var range = sheet.getRange(PRICING_START_ROW, 1, numRows, PRICING_COL_COUNT);
  var rawValues = range.getValues();
  var dispValues = range.getDisplayValues();
  var mergeMap = buildMergeMap_(sheet, PRICING_START_ROW, numRows);

  var rows = [];
  var lastProductRow = PRICING_HEADER_ROW;

  var lastName = '';
  var lastType = '';
  var lastWarranty = 'FULL-TIME';
  var lastNote = '';
  var lastVisible = true;

  for (var i = 0; i < rawValues.length; i++) {
    var sheetRow = PRICING_START_ROW + i;
    var rv = rawValues[i];
    var dv = dispValues[i];

    var rawSttText = String(dv[0] || '').trim();
    var rawName = String(dv[1] || '').trim();
    var rawType = String(dv[2] || '').trim();
    var rawDuration = String(dv[3] || '').trim();
    var priceInfo = formatPriceDisplay_(rv[4], dv[4]);
    var rawWarranty = String(dv[5] || '').trim();
    var rawNote = String(dv[6] || '').trim();

    if (/^stt$/i.test(rawSttText) || /tên sản phẩm/i.test(rawName)) {
      continue;
    }

    // Dừng khi gặp dòng thông báo hoặc thông tin liên hệ ở chân bảng
    if (
      !rawSttText &&
      rawName &&
      !rawDuration &&
      (/inbox|báo giá|thông tin liên hệ|kế thiện/i.test(rawName) ||
        /facebook|messenger|zalo|telegram/i.test(rawType + ' ' + rawDuration))
    ) {
      break;
    }

    var numericStt =
      typeof rv[0] === 'number' && isFinite(rv[0])
        ? Math.round(rv[0])
        : /^\d+$/.test(rawSttText)
          ? Number(rawSttText)
          : NaN;

    var hasValidStt = isFinite(numericStt) && numericStt > 0;
    if (!hasValidStt && !rawName && !rawDuration && !priceInfo.priceText) {
      // Dòng trống chờ sẵn để thêm sản phẩm sau này
      continue;
    }
    if (!hasValidStt && !rawDuration) {
      continue;
    }

    var nameSpan = getMergeSpan_(mergeMap, sheetRow, 2);
    var typeSpan = getMergeSpan_(mergeMap, sheetRow, 3);
    var noteSpan = getMergeSpan_(mergeMap, sheetRow, 7);
    var visSpan = getMergeSpan_(mergeMap, sheetRow, 8);

    // Đọc giá trị từ ô neo (top row của merge) nếu ô hiện tại nằm trong vùng gộp
    var nameAnchorVal = String(dispValues[nameSpan[0] - PRICING_START_ROW][1] || '').trim();
    var typeAnchorVal = String(dispValues[typeSpan[0] - PRICING_START_ROW][2] || '').trim();
    var noteAnchorVal = String(dispValues[noteSpan[0] - PRICING_START_ROW][6] || '').trim();
    var visAnchorRaw = rawValues[visSpan[0] - PRICING_START_ROW][7];
    var visAnchorDisp = dispValues[visSpan[0] - PRICING_START_ROW][7];

    var name = nameAnchorVal || rawName || lastName;
    var type = typeAnchorVal || rawType || lastType;
    var warranty = rawWarranty || lastWarranty;
    var note = noteAnchorVal || rawNote || lastNote;
    var visible =
      visAnchorRaw === '' && !String(visAnchorDisp || '').trim()
        ? lastVisible
        : parseSheetBool_(visAnchorRaw, visAnchorDisp, lastVisible);
    var showSavings = parseSheetBool_(rv[8], dv[8], false);
    var featured = parseSheetBool_(rv[9], dv[9], false);

    if (name) lastName = name;
    if (type) lastType = type;
    if (rawWarranty) lastWarranty = rawWarranty;
    if (noteAnchorVal || rawNote) lastNote = note;
    lastVisible = visible;

    var rowObj = {
      row: sheetRow,
      stt: hasValidStt ? numericStt : rows.length + 1,
      name: name,
      type: type,
      duration: rawDuration,
      price: priceInfo.price,
      priceText: priceInfo.priceText,
      warranty: warranty,
      note: note,
      visible: visible,
      showSavings: showSavings,
      featured: featured,
      merges: {
        name: nameSpan,
        type: typeSpan,
        note: noteSpan,
        visible: visSpan,
      },
      rowHash: '',
    };
    rowObj.rowHash = computePricingRowHash_(rowObj);
    rows.push(rowObj);
    lastProductRow = sheetRow;
  }

  return { rows: rows, lastProductRow: lastProductRow, mergeMap: mergeMap };
}

function ensurePriceLogSheet_(ss) {
  var sheet = ss.getSheetByName(PRICING_LOG_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(PRICING_LOG_TAB_NAME);
    sheet.appendRow([
      'Thời gian',
      'Tài khoản',
      'Hành động',
      'STT',
      'Sản phẩm',
      'Trường',
      'Giá trị cũ',
      'Giá trị mới',
    ]);
    sheet.getRange(1, 1, 1, 8).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function appendPriceLogs_(ss, entries) {
  clearPublicDataCache_();
  if (!entries || entries.length === 0) return;
  var sheet = ensurePriceLogSheet_(ss);
  var safeEntries = entries.map(function (row) {
    return row.map(function (cell) {
      return typeof cell === 'string' ? sanitizeSheetText_(cell) : cell;
    });
  });
  var startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, safeEntries.length, 8).setValues(safeEntries);
}

function readRecentPriceLogs_(ss, limit) {
  var sheet = ss.getSheetByName(PRICING_LOG_TAB_NAME);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var total = sheet.getLastRow() - 1;
  var count = Math.min(total, limit || 50);
  var startRow = sheet.getLastRow() - count + 1;
  var values = sheet.getRange(startRow, 1, count, 8).getDisplayValues();
  var out = [];
  for (var i = values.length - 1; i >= 0; i--) {
    var r = values[i];
    out.push({
      time: String(r[0] || ''),
      user: String(r[1] || ''),
      action: String(r[2] || ''),
      stt: String(r[3] || ''),
      product: String(r[4] || ''),
      field: String(r[5] || ''),
      oldValue: String(r[6] || ''),
      newValue: String(r[7] || ''),
    });
  }
  return out;
}

function renumberPricingStt_(sheet) {
  var state = readPricingSheetState_(sheet);
  if (state.rows.length === 0) return;
  var firstRow = state.rows[0].row;
  var isContiguous = true;
  for (var i = 0; i < state.rows.length; i++) {
    if (state.rows[i].row !== firstRow + i) {
      isContiguous = false;
      break;
    }
  }
  if (isContiguous) {
    var colVals = [];
    for (var j = 0; j < state.rows.length; j++) {
      colVals.push([j + 1]);
    }
    sheet.getRange(firstRow, 1, colVals.length, 1).setValues(colVals);
  } else {
    for (var k = 0; k < state.rows.length; k++) {
      sheet.getRange(state.rows[k].row, 1).setValue(k + 1);
    }
  }
}

function writePriceCell_(sheet, row, rawPriceText) {
  var cell = sheet.getRange(row, 5);
  var parsed = parsePriceInput_(rawPriceText);
  if (parsed.kind === 'empty') {
    cell.setValue('');
  } else if (parsed.kind === 'number') {
    cell.setValue(parsed.num);
    cell.setNumberFormat('#,##0');
  } else {
    cell.setValue(sanitizeSheetText_(parsed.text));
  }
}

function findPricingTargetRow_(rows, preferredRow, stt) {
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].row === preferredRow && rows[i].stt === stt) return rows[i];
  }
  for (var j = 0; j < rows.length; j++) {
    if (rows[j].stt === stt) return rows[j];
  }
  return null;
}

function handlePriceList() {
  var ss = getPricingSpreadsheet_();
  var sheet = getPricingSheet_(ss);
  var state = readPricingSheetState_(sheet);
  var logs = readRecentPriceLogs_(ss, 50);
  return {
    ok: true,
    rows: state.rows,
    logs: logs,
    syncedAt: Date.now(),
  };
}

/**
 * Lưu hàng loạt các ô đã chỉnh sửa trên tab `Bảng Giá`.
 * - Nếu force !== true và có bất kỳ dòng nào khác rowHash (do sửa tay trên Sheet):
 *   KHÔNG ghi gì cả và trả về { ok: false, code: 'CONFLICT', conflicts, rows } để Admin hỏi người dùng.
 */
function handlePriceBatchUpdate(body, currentUser) {
  var updates = body.updates;
  if (!Array.isArray(updates) || updates.length === 0) {
    return { ok: false, error: 'Không có thay đổi nào để lưu.' };
  }
  var force = Boolean(body.force);
  var ss = getPricingSpreadsheet_();
  var sheet = getPricingSheet_(ss);
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var state = readPricingSheetState_(sheet);

  var resolved = [];
  var conflicts = [];

  for (var i = 0; i < updates.length; i++) {
    var u = updates[i] || {};
    var stt = Number(u.stt);
    var preferredRow = Number(u.row);
    var expectedHash = String(u.expectedHash || '');
    var patch = u.patch || {};

    var target = findPricingTargetRow_(state.rows, preferredRow, stt);
    if (!target) {
      conflicts.push({
        stt: stt,
        row: preferredRow,
        reason: 'ROW_NOT_FOUND',
        sheetRow: null,
        attemptedPatch: patch,
      });
      continue;
    }

    if (!force && expectedHash && target.rowHash !== expectedHash) {
      conflicts.push({
        stt: target.stt,
        row: target.row,
        reason: 'HASH_MISMATCH',
        sheetRow: target,
        attemptedPatch: patch,
      });
      continue;
    }

    resolved.push({ target: target, patch: patch });
  }

  if (conflicts.length > 0 && !force) {
    return {
      ok: false,
      code: 'CONFLICT',
      error: 'Có ' + conflicts.length + ' dòng vừa được thay đổi trực tiếp trên Google Sheet.',
      conflicts: conflicts,
      rows: state.rows,
    };
  }

  var timestamp = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
  var actionLabel = force ? 'Ghi đè' : 'Sửa giá trị';
  var logEntries = [];
  var sharedWriteDedup = {};
  var changedFieldCount = 0;

  for (var k = 0; k < resolved.length; k++) {
    var cur = resolved[k].target;
    var p = resolved[k].patch;
    var productLabel = p.name !== undefined ? String(p.name).trim() || cur.name : cur.name;

    // 1. Tên sản phẩm (Col 2 - ghi vào ô neo của vùng gộp)
    if (p.name !== undefined) {
      var nextName = String(p.name).trim();
      var nameTop = cur.merges.name[0];
      var nameKey = nameTop + ':2';
      if (nextName !== cur.name && !sharedWriteDedup[nameKey]) {
        sheet.getRange(nameTop, 2).setValue(sanitizeSheetText_(nextName));
        sharedWriteDedup[nameKey] = true;
        changedFieldCount++;
        logEntries.push([timestamp, currentUser, actionLabel, cur.stt, nextName || cur.name, 'Tên sản phẩm', cur.name, nextName]);
      }
    }

    // 2. Loại (Col 3 - ghi vào ô neo của vùng gộp)
    if (p.type !== undefined) {
      var nextType = String(p.type).trim();
      var typeTop = cur.merges.type[0];
      var typeKey = typeTop + ':3';
      if (nextType !== cur.type && !sharedWriteDedup[typeKey]) {
        sheet.getRange(typeTop, 3).setValue(sanitizeSheetText_(nextType));
        sharedWriteDedup[typeKey] = true;
        changedFieldCount++;
        logEntries.push([timestamp, currentUser, actionLabel, cur.stt, productLabel, 'Loại', cur.type, nextType]);
      }
    }

    // 3. Thời hạn (Col 4 - từng dòng)
    if (p.duration !== undefined) {
      var nextDur = String(p.duration).trim();
      if (nextDur !== cur.duration) {
        sheet.getRange(cur.row, 4).setValue(sanitizeSheetText_(nextDur));
        changedFieldCount++;
        logEntries.push([timestamp, currentUser, actionLabel, cur.stt, productLabel, 'Thời hạn', cur.duration, nextDur]);
      }
    }

    // 4. Giá bán (Col 5 - từng dòng)
    if (p.priceText !== undefined) {
      var parsedNext = parsePriceInput_(p.priceText);
      var oldComparable = cur.price !== null ? String(cur.price) : String(cur.priceText || '');
      var newComparable = parsedNext.kind === 'number' ? String(parsedNext.num) : parsedNext.text;
      if (newComparable !== oldComparable) {
        writePriceCell_(sheet, cur.row, p.priceText);
        changedFieldCount++;
        logEntries.push([
          timestamp,
          currentUser,
          actionLabel,
          cur.stt,
          productLabel + (cur.duration ? ' (' + cur.duration + ')' : ''),
          'Giá',
          oldComparable || '(trống)',
          newComparable || '(trống)',
        ]);
      }
    }

    // 5. Bảo hành (Col 6 - từng dòng)
    if (p.warranty !== undefined) {
      var nextWarranty = String(p.warranty).trim();
      if (nextWarranty !== cur.warranty) {
        sheet.getRange(cur.row, 6).setValue(sanitizeSheetText_(nextWarranty));
        changedFieldCount++;
        logEntries.push([timestamp, currentUser, actionLabel, cur.stt, productLabel, 'Bảo hành', cur.warranty, nextWarranty]);
      }
    }

    // 6. Ghi chú (Col 7 - ghi vào ô neo của vùng gộp)
    if (p.note !== undefined) {
      var nextNote = String(p.note).trim();
      var noteTop = cur.merges.note[0];
      var noteKey = noteTop + ':7';
      if (nextNote !== cur.note && !sharedWriteDedup[noteKey]) {
        sheet.getRange(noteTop, 7).setValue(sanitizeSheetText_(nextNote));
        sharedWriteDedup[noteKey] = true;
        changedFieldCount++;
        logEntries.push([timestamp, currentUser, actionLabel, cur.stt, productLabel, 'Ghi chú', cur.note, nextNote]);
      }
    }

    // 7. Ẩn/Hiện sản phẩm (Col 8 - ghi vào ô neo của vùng gộp)
    if (p.visible !== undefined) {
      var nextVis = Boolean(p.visible);
      var visTop = cur.merges.visible[0];
      var visKey = visTop + ':8';
      if (nextVis !== cur.visible && !sharedWriteDedup[visKey]) {
        sheet.getRange(visTop, 8).setValue(nextVis);
        sharedWriteDedup[visKey] = true;
        changedFieldCount++;
        logEntries.push([
          timestamp,
          currentUser,
          actionLabel,
          cur.stt,
          productLabel,
          'Ẩn/Hiện',
          cur.visible ? 'Hiện' : 'Ẩn',
          nextVis ? 'Hiện' : 'Ẩn',
        ]);
      }
    }

    // 8. Giá/tháng & Tiết kiệm (Col 9 - từng dòng)
    if (p.showSavings !== undefined) {
      var nextSav = Boolean(p.showSavings);
      if (nextSav !== cur.showSavings) {
        sheet.getRange(cur.row, 9).setValue(nextSav);
        changedFieldCount++;
        logEntries.push([
          timestamp,
          currentUser,
          actionLabel,
          cur.stt,
          productLabel + (cur.duration ? ' (' + cur.duration + ')' : ''),
          'Giá/tháng & Tiết kiệm',
          cur.showSavings ? 'Bật' : 'Tắt',
          nextSav ? 'Bật' : 'Tắt',
        ]);
      }
    }

    // 9. Gói tiêu biểu (Col 10 - từng dòng)
    if (p.featured !== undefined) {
      var nextFeat = Boolean(p.featured);
      if (nextFeat !== cur.featured) {
        sheet.getRange(cur.row, 10).setValue(nextFeat);
        changedFieldCount++;
        logEntries.push([
          timestamp,
          currentUser,
          actionLabel,
          cur.stt,
          productLabel + (cur.duration ? ' (' + cur.duration + ')' : ''),
          'Gói tiêu biểu',
          cur.featured ? 'Bật' : 'Tắt',
          nextFeat ? 'Bật' : 'Tắt',
        ]);
      }
    }
  }

  SpreadsheetApp.flush();
  appendPriceLogs_(ss, logEntries);

  if (changedFieldCount > 0) {
    var previewItems = logEntries.slice(0, 4).map(function (e) {
      return e[4] + ' [' + e[5] + ': ' + e[6] + ' → ' + e[7] + ']';
    });
    if (logEntries.length > 4) {
      previewItems.push('+' + (logEntries.length - 4) + ' thay đổi khác');
    }
    appendAdminLog_(
      currentUser,
      'Bảng giá',
      actionLabel,
      changedFieldCount + ' ô trên Bảng Giá',
      previewItems.join(' | ')
    );
  }

  var freshState = readPricingSheetState_(sheet);
  var freshLogs = readRecentPriceLogs_(ss, 50);

  return {
    ok: true,
    updatedCount: changedFieldCount,
    rows: freshState.rows,
    logs: freshLogs,
    syncedAt: Date.now(),
  };
}

/**
 * Thêm 1 dòng kỳ hạn mới ngay cuối cụm của 1 sản phẩm:
 * - Chèn dòng sau dòng cuối cùng của sản phẩm
 * - Chép định dạng, xóa nền cứng để bandedRange tự tô màu xen kẽ, gắn checkbox cột H & I
 * - Nới vùng ô gộp cho cột Tên (B), Loại (C), Ghi chú (G), Ẩn/Hiện (H)
 * - Đánh lại STT liên tục và ghi nhật ký Price_Log
 */
function handlePriceAddVariant(body, currentUser) {
  var stt = Number(body.stt);
  var preferredRow = Number(body.row);
  var expectedHash = String(body.expectedHash || '');
  var duration = String(body.duration || '').trim();
  var priceText = String(body.priceText === null || body.priceText === undefined ? '' : body.priceText).trim();
  var warranty = String(body.warranty || 'FULL-TIME').trim() || 'FULL-TIME';
  var showSavings = Boolean(body.showSavings);
  var featured = Boolean(body.featured);

  if (!duration) {
    return { ok: false, error: 'Vui lòng nhập thời hạn cho kỳ hạn mới (VD: 6 THÁNG).' };
  }

  var ss = getPricingSpreadsheet_();
  var sheet = getPricingSheet_(ss);
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var state = readPricingSheetState_(sheet);

  var anchor = findPricingTargetRow_(state.rows, preferredRow, stt);
  if (!anchor) {
    return { ok: false, error: 'Không tìm thấy sản phẩm trên Google Sheet. Vui lòng tải lại.' };
  }

  if (expectedHash && anchor.rowHash !== expectedHash) {
    return {
      ok: false,
      code: 'CONFLICT',
      error: 'Sản phẩm này vừa được sửa trên Google Sheet. Vui lòng tải lại trước khi thêm kỳ hạn.',
      conflicts: [
        {
          stt: anchor.stt,
          row: anchor.row,
          reason: 'HASH_MISMATCH',
          sheetRow: anchor,
          attemptedPatch: { duration: duration, priceText: priceText, warranty: warranty },
        },
      ],
      rows: state.rows,
    };
  }

  var insertAfterRow = anchor.merges.name[1];
  var nameSpan = anchor.merges.name;
  var typeSpan = anchor.merges.type;
  var noteSpan = anchor.merges.note;
  var visSpan = anchor.merges.visible;

  // Lưu giá trị ô neo trước khi nới vùng gộp
  var anchorNameVal = sheet.getRange(nameSpan[0], 2).getValue();
  var anchorTypeVal = sheet.getRange(typeSpan[0], 3).getValue();
  var anchorNoteVal = sheet.getRange(noteSpan[0], 7).getValue();
  var anchorVisVal = sheet.getRange(visSpan[0], 8).getValue();

  // Chèn 1 hàng ngay bên dưới hàng cuối của sản phẩm
  sheet.insertRowAfter(insertAfterRow);
  var newRow = insertAfterRow + 1;

  // Chép định dạng từ dòng trên, sau đó gỡ màu nền tường minh để bandedRange tự tô màu xen kẽ chuẩn
  sheet
    .getRange(insertAfterRow, 1, 1, PRICING_COL_COUNT)
    .copyTo(sheet.getRange(newRow, 1, 1, PRICING_COL_COUNT), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  sheet.getRange(newRow, 1, 1, PRICING_COL_COUNT).setBackground(null);

  // Gắn ô tick checkbox cho cột H, I, J
  var checkboxRule = SpreadsheetApp.newDataValidation().requireCheckbox().build();
  sheet.getRange(newRow, 8, 1, 3).setDataValidation(checkboxRule);

  // Ghi dữ liệu kỳ hạn mới (Cột D, E, F, I, J)
  sheet.getRange(newRow, 4).setValue(sanitizeSheetText_(duration));
  writePriceCell_(sheet, newRow, priceText);
  sheet.getRange(newRow, 6).setValue(sanitizeSheetText_(warranty));
  sheet.getRange(newRow, 9).setValue(showSavings);
  sheet.getRange(newRow, 10).setValue(featured);

  // Nới vùng ô gộp cho B (Tên), C (Loại), G (Ghi chú), H (Ẩn/Hiện)
  var colsToExpand = [
    { col: 2, span: nameSpan, val: anchorNameVal },
    { col: 3, span: typeSpan, val: anchorTypeVal },
    { col: 7, span: noteSpan, val: anchorNoteVal },
    { col: 8, span: visSpan, val: anchorVisVal },
  ];

  for (var m = 0; m < colsToExpand.length; m++) {
    var item = colsToExpand[m];
    var topR = item.span[0];
    // Nếu insertAfterRow ở giữa vùng merge (cũ), insertRowAfter đã tự nới bottom lên +1;
    // Nếu insertAfterRow ở đúng đáy của vùng merge (hoặc chưa merge), ta cần nới bottom lên newRow.
    var targetBottom = Math.max(item.span[1] + 1, newRow);
    var mergeRange = sheet.getRange(topR, item.col, targetBottom - topR + 1, 1);
    mergeRange.breakApart();
    // Xóa giá trị các ô con trước khi gộp để tránh Google Sheets cảnh báo
    if (targetBottom > topR) {
      sheet.getRange(topR + 1, item.col, targetBottom - topR, 1).clearContent();
    }
    sheet.getRange(topR, item.col).setValue(item.val);
    if (targetBottom > topR) {
      mergeRange.merge();
    }
  }

  renumberPricingStt_(sheet);
  SpreadsheetApp.flush();

  var timestamp = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
  var parsedPrice = parsePriceInput_(priceText);
  var priceStr = parsedPrice.kind === 'number' ? String(parsedPrice.num) : (parsedPrice.text || '(trống)');
  appendPriceLogs_(ss, [
    [
      timestamp,
      currentUser,
      'Thêm kỳ hạn',
      anchor.stt,
      anchor.name,
      'Kỳ hạn mới',
      '—',
      duration + ' · ' + priceStr + ' · ' + warranty,
    ],
  ]);
  appendAdminLog_(
    currentUser,
    'Bảng giá',
    'Thêm kỳ hạn',
    anchor.name,
    duration + ' · ' + priceStr + ' · ' + warranty
  );

  var freshState = readPricingSheetState_(sheet);
  var freshLogs = readRecentPriceLogs_(ss, 50);

  return {
    ok: true,
    rows: freshState.rows,
    logs: freshLogs,
    syncedAt: Date.now(),
  };
}


/**
 * Xóa 1 dòng kỳ hạn khỏi sản phẩm có từ 2 kỳ hạn trở lên:
 * - Bảo vệ: không cho xóa nếu là kỳ hạn duy nhất của sản phẩm (tránh mất sản phẩm)
 * - Nếu xóa đúng dòng đầu của vùng gộp -> chuyển dữ liệu neo (Tên/Loại/Ghi chú/Ẩn-Hiện) xuống dòng kế tiếp trước khi xóa
 * - Đánh lại STT liên tục và ghi nhật ký Price_Log
 */
function handlePriceDeleteVariant(body, currentUser) {
  var stt = Number(body.stt);
  var preferredRow = Number(body.row);
  var expectedHash = String(body.expectedHash || '');

  var ss = getPricingSpreadsheet_();
  var sheet = getPricingSheet_(ss);
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var state = readPricingSheetState_(sheet);

  var target = findPricingTargetRow_(state.rows, preferredRow, stt);
  if (!target) {
    return { ok: false, error: 'Không tìm thấy dòng kỳ hạn này trên Sheet.' };
  }

  if (expectedHash && target.rowHash !== expectedHash) {
    return {
      ok: false,
      code: 'CONFLICT',
      error: 'Dòng kỳ hạn này vừa được thay đổi trên Google Sheet. Vui lòng tải lại trước khi xóa.',
      conflicts: [
        {
          stt: target.stt,
          row: target.row,
          reason: 'HASH_MISMATCH',
          sheetRow: target,
          attemptedPatch: {},
        },
      ],
      rows: state.rows,
    };
  }

  // Đếm số kỳ hạn thuộc cùng cụm sản phẩm (cùng vùng merge cột Tên B)
  var nameSpan = target.merges.name;
  if (nameSpan[1] - nameSpan[0] < 1) {
    return {
      ok: false,
      error: 'Đây là kỳ hạn duy nhất của sản phẩm. Để ẩn khỏi web, hãy tắt công tắc Ẩn/Hiện.',
    };
  }

  // Nếu dòng bị xóa là dòng đầu (top) của bất kỳ ô gộp nào (B, C, G, H) -> chuyển giá trị neo xuống dòng kế tiếp
  var colsToCheck = [
    { col: 2, span: target.merges.name },
    { col: 3, span: target.merges.type },
    { col: 7, span: target.merges.note },
    { col: 8, span: target.merges.visible },
  ];

  for (var m = 0; m < colsToCheck.length; m++) {
    var col = colsToCheck[m].col;
    var span = colsToCheck[m].span;
    if (target.row === span[0] && span[1] > span[0]) {
      var val = sheet.getRange(span[0], col).getValue();
      sheet.getRange(span[0], col, span[1] - span[0] + 1, 1).breakApart();
      sheet.getRange(span[0] + 1, col).setValue(val);
      if (span[1] - (span[0] + 1) >= 1) {
        sheet.getRange(span[0] + 1, col, span[1] - span[0], 1).merge();
      }
    }
  }

  sheet.deleteRow(target.row);
  renumberPricingStt_(sheet);
  SpreadsheetApp.flush();

  var timestamp = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
  var oldDesc =
    target.duration +
    ' · ' +
    (target.price !== null ? String(target.price) : target.priceText || '(trống)') +
    ' · ' +
    target.warranty;
  appendPriceLogs_(ss, [
    [timestamp, currentUser, 'Xóa kỳ hạn', target.stt, target.name, 'Kỳ hạn', oldDesc, '(đã xóa)'],
  ]);
  appendAdminLog_(
    currentUser,
    'Bảng giá',
    'Xóa kỳ hạn',
    target.name,
    'Đã xóa kỳ hạn: ' + oldDesc
  );

  var freshState = readPricingSheetState_(sheet);
  var freshLogs = readRecentPriceLogs_(ss, 50);

  return {
    ok: true,
    rows: freshState.rows,
    logs: freshLogs,
    syncedAt: Date.now(),
  };
}

/**
 * Thêm 1 sản phẩm mới (gồm 1 hoặc nhiều kỳ hạn) vào dòng trống đầu tiên sau sản phẩm cuối cùng
 * trên tab `Bảng Giá` (tận dụng vùng 100 hàng trống chờ sẵn; nếu hết hàng trống sẽ tự chèn thêm).
 */
function handlePriceAddProduct(body, currentUser) {
  var name = String(body.name || '').trim();
  var type = String(body.type || '').trim();
  var note = String(body.note || '').trim();
  var visible = body.visible !== undefined ? Boolean(body.visible) : true;
  var variants = Array.isArray(body.variants) ? body.variants : [];

  if (!name) {
    return { ok: false, error: 'Vui lòng nhập tên sản phẩm.' };
  }
  if (variants.length === 0) {
    return { ok: false, error: 'Vui lòng thêm ít nhất 1 kỳ hạn cho sản phẩm.' };
  }

  var cleanVariants = [];
  for (var i = 0; i < variants.length; i++) {
    var v = variants[i] || {};
    var dur = String(v.duration || '').trim();
    if (!dur) {
      return { ok: false, error: 'Kỳ hạn #' + (i + 1) + ' chưa nhập thời hạn.' };
    }
    cleanVariants.push({
      duration: dur,
      priceText: String(v.priceText === null || v.priceText === undefined ? '' : v.priceText).trim(),
      warranty: String(v.warranty || 'FULL-TIME').trim() || 'FULL-TIME',
      showSavings: Boolean(v.showSavings),
      featured: Boolean(v.featured),
    });
  }

  var ss = getPricingSpreadsheet_();
  var sheet = getPricingSheet_(ss);
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var state = readPricingSheetState_(sheet);

  var startRow = state.lastProductRow >= PRICING_START_ROW ? state.lastProductRow + 1 : PRICING_START_ROW;
  var needed = cleanVariants.length;

  // Đếm xem ngay sau sản phẩm cuối cùng có bao nhiêu dòng trống thực sự (trước dòng chân trang)
  var lastRow = sheet.getLastRow();
  var availableEmpty = 0;
  if (startRow <= lastRow) {
    var checkCount = Math.min(needed, lastRow - startRow + 1);
    var checkDisp = sheet.getRange(startRow, 1, checkCount, 7).getDisplayValues();
    for (var r = 0; r < checkDisp.length; r++) {
      var rowEmpty = true;
      for (var c = 0; c < 7; c++) {
        if (String(checkDisp[r][c] || '').trim() !== '') {
          rowEmpty = false;
          break;
        }
      }
      if (!rowEmpty) break;
      availableEmpty++;
    }
  }

  // Nếu không đủ hàng trống chờ sẵn -> tự chèn thêm số hàng còn thiếu ngay trước dòng chân trang
  if (availableEmpty < needed) {
    var missing = needed - availableEmpty;
    var insertAfter = startRow + availableEmpty - 1;
    sheet.insertRowsAfter(insertAfter, missing);
  }

  // Luôn chép định dạng từ dòng sản phẩm đầu tiên (PRICING_START_ROW = hàng 8) vì đây luôn là
  // ô trên cùng của mọi cột gộp (B, C, G, H) — tránh lỗi lấy phải ô con bị gộp ở dòng cuối không có format.
  var templateRow = PRICING_START_ROW;

  // Chép định dạng chuẩn từ dòng mẫu, gỡ nền tường minh để giữ zebra striping, gắn checkbox H, I, J
  var targetBlock = sheet.getRange(startRow, 1, needed, PRICING_COL_COUNT);
  targetBlock.breakApart();
  if (templateRow !== startRow) {
    sheet
      .getRange(templateRow, 1, 1, PRICING_COL_COUNT)
      .copyTo(targetBlock, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  }
  targetBlock.setBackground(null);

  var checkboxRule = SpreadsheetApp.newDataValidation().requireCheckbox().build();
  sheet.getRange(startRow, 8, needed, 3).setDataValidation(checkboxRule);

  // Ghi thông tin từng kỳ hạn
  for (var idx = 0; idx < cleanVariants.length; idx++) {
    var rowNum = startRow + idx;
    var item = cleanVariants[idx];
    sheet.getRange(rowNum, 4).setValue(sanitizeSheetText_(item.duration));
    writePriceCell_(sheet, rowNum, item.priceText);
    sheet.getRange(rowNum, 6).setValue(sanitizeSheetText_(item.warranty));
    sheet.getRange(rowNum, 9).setValue(item.showSavings);
    sheet.getRange(rowNum, 10).setValue(item.featured);
  }

  // Ghi thông tin chung vào dòng đầu & gộp dọc nếu có >= 2 kỳ hạn
  sheet.getRange(startRow, 2).setValue(sanitizeSheetText_(name));
  sheet.getRange(startRow, 3).setValue(sanitizeSheetText_(type));
  sheet.getRange(startRow, 7).setValue(sanitizeSheetText_(note));
  sheet.getRange(startRow, 8).setValue(visible);

  if (needed > 1) {
    sheet.getRange(startRow + 1, 2, needed - 1, 1).clearContent();
    sheet.getRange(startRow + 1, 3, needed - 1, 1).clearContent();
    sheet.getRange(startRow + 1, 7, needed - 1, 1).clearContent();
    sheet.getRange(startRow + 1, 8, needed - 1, 1).clearContent();
    sheet.getRange(startRow, 2, needed, 1).merge();
    sheet.getRange(startRow, 3, needed, 1).merge();
    sheet.getRange(startRow, 7, needed, 1).merge();
    sheet.getRange(startRow, 8, needed, 1).merge();
  }

  renumberPricingStt_(sheet);
  SpreadsheetApp.flush();

  var timestamp = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
  var summary = cleanVariants
    .map(function (v) {
      return v.duration + ' (' + (v.priceText || 'trống') + ')';
    })
    .join(', ');
  appendPriceLogs_(ss, [
    [
      timestamp,
      currentUser,
      'Thêm sản phẩm',
      state.rows.length + 1,
      name,
      'Sản phẩm mới',
      '—',
      summary,
    ],
  ]);
  appendAdminLog_(
    currentUser,
    'Bảng giá',
    'Thêm sản phẩm',
    name,
    'Kỳ hạn: ' + summary
  );

  var freshState = readPricingSheetState_(sheet);
  var freshLogs = readRecentPriceLogs_(ss, 50);

  return {
    ok: true,
    rows: freshState.rows,
    logs: freshLogs,
    syncedAt: Date.now(),
  };
}

// ============================================================================
// QUẢN LÝ TAB `Config` NGAY TRONG ADMIN PANEL
// ============================================================================

var CONFIG_TAB_NAME = 'Config';

function readConfigItems_(ss) {
  var sheet = ss.getSheetByName(CONFIG_TAB_NAME);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var lastRow = sheet.getLastRow();
  var range = sheet.getRange(2, 1, lastRow - 1, 3);
  var rawVals = range.getValues();
  var dispVals = range.getDisplayValues();
  var items = [];
  for (var i = 0; i < rawVals.length; i++) {
    var key = String(dispVals[i][0] || '').trim();
    if (!key || key.toLowerCase() === 'key') continue;
    var rawVal = rawVals[i][1];
    var isBool = typeof rawVal === 'boolean';
    var value = isBool ? (rawVal ? 'TRUE' : 'FALSE') : String(rawVal === null || rawVal === undefined ? '' : rawVal);
    var description = String(dispVals[i][2] || '').trim();
    items.push({
      row: i + 2,
      key: key,
      value: value,
      isBoolean: isBool,
      description: description,
    });
  }
  return items;
}

function handleConfigList() {
  var ss = getPricingSpreadsheet_();
  return {
    ok: true,
    items: readConfigItems_(ss),
    features: readFeatureItems_(ss),
    syncedAt: Date.now(),
  };
}

function handleConfigBatchUpdate(body, currentUser) {
  var updates = Array.isArray(body.updates) ? body.updates : [];
  if (updates.length === 0) {
    return { ok: false, error: 'Không có cấu hình nào để lưu.' };
  }

  var ss = getPricingSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG_TAB_NAME);
  if (!sheet) {
    return { ok: false, error: 'Không tìm thấy tab Config trên Google Sheet.' };
  }

  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var currentItems = readConfigItems_(ss);
  var byKey = {};
  for (var i = 0; i < currentItems.length; i++) {
    byKey[currentItems[i].key] = currentItems[i];
  }

  var timestamp = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
  var logEntries = [];
  var updatedCount = 0;

  for (var j = 0; j < updates.length; j++) {
    var u = updates[j] || {};
    var key = String(u.key || '').trim();
    if (!key || !byKey[key]) continue;
    var cur = byKey[key];
    var nextVal = u.value === null || u.value === undefined ? '' : String(u.value);

    var isThemeBoolKey =
      key === 'theme_enable_light' ||
      key === 'theme_enable_dark' ||
      key === 'theme_enable_cyber' ||
      key === 'theme_enable_tet_2027' ||
      key === 'theme_enable_noel_2026';

    if (cur.isBoolean || key === 'enable_pricing_cart' || isThemeBoolKey) {
      var boolVal = /^(true|1|on|yes)$/i.test(nextVal.trim());
      var oldBoolStr = cur.value.toUpperCase() === 'TRUE' ? 'TRUE' : 'FALSE';
      var newBoolStr = boolVal ? 'TRUE' : 'FALSE';
      if (newBoolStr !== oldBoolStr) {
        sheet.getRange(cur.row, 2).setValue(boolVal);
        updatedCount++;
        logEntries.push([timestamp, currentUser, 'Sửa Config', '—', 'Config', key, oldBoolStr, newBoolStr]);
      }
    } else {
      if (nextVal !== cur.value) {
        var cfgCell = sheet.getRange(cur.row, 2);
        cfgCell.setNumberFormat('@');
        cfgCell.setValue(sanitizeSheetText_(nextVal));
        updatedCount++;
        logEntries.push([
          timestamp,
          currentUser,
          'Sửa Config',
          '—',
          'Config',
          key,
          cur.value.slice(0, 80) || '(trống)',
          nextVal.slice(0, 80) || '(trống)',
        ]);
      }
    }
  }

  SpreadsheetApp.flush();
  appendPriceLogs_(ss, logEntries);

  if (updatedCount > 0) {
    var cfgSummary = logEntries.slice(0, 5).map(function (e) {
      return e[5] + ': ' + e[6] + ' → ' + e[7];
    });
    if (logEntries.length > 5) {
      cfgSummary.push('+' + (logEntries.length - 5) + ' mục khác');
    }
    appendAdminLog_(
      currentUser,
      'Cấu hình',
      'Sửa Config',
      updatedCount + ' mục cấu hình',
      cfgSummary.join(' | ')
    );
  }

  return {
    ok: true,
    updatedCount: updatedCount,
    items: readConfigItems_(ss),
    syncedAt: Date.now(),
  };
}

// ============================================================================
// QUẢN LÝ CÔNG CỤ / TÍNH NĂNG (Tab `Features` trong KTIT Store App)
// ============================================================================

var FEATURES_TAB_NAME = 'Features';
var VALID_FEATURE_STATUSES_ = {
  active: true,
  hidden: true,
  maintenance: true,
  coming_soon: true,
};
var FEATURE_SLUG_RE_ = /^[a-z0-9][a-z0-9-]{1,60}$/;

function normalizeFeatureStatus_(raw) {
  var norm = String(raw || '').trim().toLowerCase().replace(/-/g, '_');
  return VALID_FEATURE_STATUSES_[norm] ? norm : '';
}

function readFeatureItems_(ss) {
  var sheet = ss.getSheetByName(FEATURES_TAB_NAME);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var lastRow = sheet.getLastRow();
  var range = sheet.getRange(2, 1, lastRow - 1, 5);
  var values = range.getValues();
  var displays = range.getDisplayValues();
  var items = [];
  for (var i = 0; i < values.length; i++) {
    var slug = String(displays[i][0] || '').trim().toLowerCase();
    if (!slug || slug === 'slug') continue;
    var status = normalizeFeatureStatus_(displays[i][1]) || 'active';
    var badge = String(displays[i][2] || '').trim();
    var rawOrder = values[i][3];
    var order = null;
    if (typeof rawOrder === 'number' && isFinite(rawOrder)) {
      order = Math.round(rawOrder);
    } else {
      var ordStr = String(displays[i][3] || '').trim();
      if (ordStr !== '') {
        var parsedOrd = Number(ordStr);
        if (isFinite(parsedOrd)) order = Math.round(parsedOrd);
      }
    }
    var notice = String(displays[i][4] || '').trim();
    items.push({
      row: i + 2,
      slug: slug,
      status: status,
      badge: badge,
      order: order,
      notice: notice,
    });
  }
  return items;
}

function handleFeaturesList() {
  var ss = getPricingSpreadsheet_();
  return {
    ok: true,
    items: readFeatureItems_(ss),
    syncedAt: Date.now(),
  };
}

function handleFeaturesBatchUpdate(body, currentUser) {
  var updates = Array.isArray(body.updates) ? body.updates : [];
  if (updates.length === 0) {
    return { ok: false, error: 'Không có thay đổi công cụ nào để lưu.' };
  }
  if (updates.length > 100) {
    return { ok: false, error: 'Vượt quá giới hạn 100 công cụ mỗi lần lưu.' };
  }

  var ss = getPricingSpreadsheet_();
  var sheet = ss.getSheetByName(FEATURES_TAB_NAME);
  if (!sheet) {
    return { ok: false, error: 'Không tìm thấy tab Features trên Google Sheet.' };
  }

  var currentItems = readFeatureItems_(ss);
  var bySlug = {};
  for (var i = 0; i < currentItems.length; i++) {
    bySlug[currentItems[i].slug] = currentItems[i];
  }

  var updatedCount = 0;
  var summaryParts = [];

  for (var j = 0; j < updates.length; j++) {
    var u = updates[j] || {};
    var slug = String(u.slug || '').trim().toLowerCase();
    if (!FEATURE_SLUG_RE_.test(slug)) {
      return { ok: false, error: 'Slug công cụ không hợp lệ: ' + slug };
    }

    var nextStatus = normalizeFeatureStatus_(u.status);
    if (!nextStatus) {
      return { ok: false, error: 'Trạng thái không hợp lệ cho công cụ ' + slug + '.' };
    }

    var nextBadge = String(u.badge === null || u.badge === undefined ? '' : u.badge)
      .trim()
      .slice(0, 40);
    var nextNotice = String(u.notice === null || u.notice === undefined ? '' : u.notice)
      .trim()
      .slice(0, 300);

    var nextOrder = null;
    if (u.order !== '' && u.order !== null && u.order !== undefined) {
      var parsedOrder = Number(u.order);
      if (!isFinite(parsedOrder) || parsedOrder < 0 || parsedOrder > 9999) {
        return { ok: false, error: 'Thứ tự (order) không hợp lệ cho công cụ ' + slug + '.' };
      }
      nextOrder = Math.round(parsedOrder);
    }

    var cur = bySlug[slug];
    if (cur) {
      var diffs = [];
      if (nextStatus !== cur.status) {
        var stCell = sheet.getRange(cur.row, 2);
        stCell.setNumberFormat('@');
        stCell.setValue(nextStatus);
        diffs.push('trạng thái: ' + cur.status + '→' + nextStatus);
      }
      if (nextBadge !== cur.badge) {
        var bgCell = sheet.getRange(cur.row, 3);
        bgCell.setNumberFormat('@');
        bgCell.setValue(sanitizeSheetText_(nextBadge));
        diffs.push('nhãn: ' + (cur.badge || '(mặc định)') + '→' + (nextBadge || '(mặc định)'));
      }
      if (nextOrder !== cur.order) {
        sheet.getRange(cur.row, 4).setValue(nextOrder === null ? '' : nextOrder);
        diffs.push('STT: ' + (cur.order === null ? '—' : cur.order) + '→' + (nextOrder === null ? '—' : nextOrder));
      }
      if (nextNotice !== cur.notice) {
        var ntCell = sheet.getRange(cur.row, 5);
        ntCell.setNumberFormat('@');
        ntCell.setValue(sanitizeSheetText_(nextNotice));
        diffs.push('ghi chú');
      }
      if (diffs.length > 0) {
        updatedCount++;
        summaryParts.push(slug + ' (' + diffs.join(', ') + ')');
        cur.status = nextStatus;
        cur.badge = nextBadge;
        cur.order = nextOrder;
        cur.notice = nextNotice;
      }
    } else if (u.createIfMissing) {
      var newRow = Math.max(sheet.getLastRow() + 1, 2);
      var slugCell = sheet.getRange(newRow, 1);
      slugCell.setNumberFormat('@');
      slugCell.setValue(sanitizeSheetText_(slug));
      var newStCell = sheet.getRange(newRow, 2);
      newStCell.setNumberFormat('@');
      newStCell.setValue(nextStatus);
      var newBgCell = sheet.getRange(newRow, 3);
      newBgCell.setNumberFormat('@');
      newBgCell.setValue(sanitizeSheetText_(nextBadge));
      sheet.getRange(newRow, 4).setValue(nextOrder === null ? '' : nextOrder);
      var newNtCell = sheet.getRange(newRow, 5);
      newNtCell.setNumberFormat('@');
      newNtCell.setValue(sanitizeSheetText_(nextNotice));

      updatedCount++;
      summaryParts.push('+' + slug + ' (' + nextStatus + ')');
      bySlug[slug] = {
        row: newRow,
        slug: slug,
        status: nextStatus,
        badge: nextBadge,
        order: nextOrder,
        notice: nextNotice,
      };
    }
  }

  SpreadsheetApp.flush();

  if (updatedCount > 0) {
    clearPublicDataCache_();
    var detailList = summaryParts.slice(0, 6);
    if (summaryParts.length > 6) {
      detailList.push('+' + (summaryParts.length - 6) + ' công cụ khác');
    }
    appendAdminLog_(
      currentUser,
      'Cấu hình',
      'Sửa Công cụ',
      updatedCount + ' công cụ',
      detailList.join(' | ')
    );
  }

  return {
    ok: true,
    updatedCount: updatedCount,
    items: readFeatureItems_(ss),
    syncedAt: Date.now(),
  };
}

// ============================================================================
// NHẬT KÝ HOẠT ĐỘNG ADMIN CRM (Tab `Admin_Log` trong KTIT Store App)
// ============================================================================

var ADMIN_LOG_TAB_NAME = 'Admin_Log';
var CURRENT_REQUEST_DEVICE_ = '';
var CURRENT_REQUEST_IP_ = '';

function setRequestDeviceContext_(body, trustedProxy) {
  if (!body || typeof body !== 'object') {
    CURRENT_REQUEST_DEVICE_ = '';
    CURRENT_REQUEST_IP_ = '';
    return;
  }
  var dev = String(body.clientDevice || '').trim().slice(0, 80);
  var ip = String(body._clientIp || '')
    .replace(/[^0-9a-fA-F.:a-zA-Z-]/g, '')
    .trim()
    .slice(0, 45);
  var geo = String(body._clientGeo || '').trim().slice(0, 60);
  // Khi ADMIN_PROXY_SECRET đã bật, verifyProxySecret_ đã xác thực request đi qua proxy Vercel; khi chưa bật, mọi chuỗi đều đã lọc sạch
  void trustedProxy;
  CURRENT_REQUEST_IP_ = ip;
  var ipPart = ip ? (geo ? ip + ' (' + geo + ')' : ip) : geo;
  CURRENT_REQUEST_DEVICE_ = [dev, ipPart].filter(function (x) { return Boolean(x); }).join(' | ');
}

function formatAdminPrice_(rawVal) {
  var s = String(rawVal === undefined || rawVal === null ? '' : rawVal).trim();
  if (!s) return '(trống)';
  var cleaned = s.replace(/[^\d.-]/g, '');
  var num = Number(cleaned);
  if (!isFinite(num) || num <= 0) return s;
  var vnd = num < 10000 ? Math.round(num * 1000) : Math.round(num);
  return String(vnd).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
}

function getOrCreateAdminLogSheet_(ss) {
  var sheet = ss.getSheetByName(ADMIN_LOG_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(ADMIN_LOG_TAB_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet
      .getRange(1, 1, 1, 7)
      .setValues([['Thời gian', 'Tài khoản', 'Mục', 'Hành động', 'Đối tượng', 'Chi tiết', 'Thiết bị / IP']]);
    sheet
      .getRange(1, 1, 1, 7)
      .setFontWeight('bold')
      .setHorizontalAlignment('center')
      .setBackground('#1E293B')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Ghi 1 dòng nhật ký vào tab Admin_Log (giữ toàn bộ lịch sử không giới hạn).
 * - Sanitize chống Formula Injection trên tất cả các cột.
 * - Bọc LockService nếu luồng hiện tại chưa giữ lock (login, logout, adminLogEvent) + dùng appendRow chống ghi đè dòng.
 */
function appendAdminLog_(user, category, action, target, detail) {
  var localLock = null;
  var acquired = false;
  try {
    if (!IS_HOLDING_SCRIPT_LOCK_) {
      localLock = LockService.getScriptLock();
      acquired = localLock.tryLock(5000);
    }
    var ss = getPricingSpreadsheet_();
    var sheet = getOrCreateAdminLogSheet_(ss);
    var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
    var timeStr = Utilities.formatDate(new Date(), tz, 'dd-MM-yyyy HH:mm:ss');
    sheet.appendRow([
      timeStr,
      sanitizeSheetText_(String(user || 'admin').trim() || 'admin'),
      sanitizeSheetText_(category),
      sanitizeSheetText_(action),
      sanitizeSheetText_(target),
      sanitizeSheetText_(detail),
      sanitizeSheetText_(CURRENT_REQUEST_DEVICE_ || ''),
    ]);
  } catch (err) {
    Logger.log('appendAdminLog_ error: ' + err);
  } finally {
    if (acquired && localLock) {
      try {
        localLock.releaseLock();
      } catch (e) {
        // ignore
      }
    }
  }
}

function handleAdminLogEvent(body, auth) {
  var category = String(body.category || '').trim();
  var logAction = String(body.logAction || '').trim();
  var target = String(body.target || '').trim().slice(0, 180);
  var detail = String(body.detail || '').trim().slice(0, 400);
  // Bỏ 'Bảo mật' khỏi endpoint client (mọi log Bảo mật chỉ do server tự ghi chống giả mạo log)
  var allowedCategories = { 'Khách hàng': true, 'Tài khoản gốc': true };
  if (!allowedCategories[category] || !logAction) {
    return { ok: false, error: 'Dữ liệu nhật ký không hợp lệ.' };
  }
  if (category === 'Khách hàng') {
    var mode = logAction === 'Nhắc gia hạn' ? 'read' : 'write';
    var denyCust = requirePermission_(auth, 'customers', mode);
    if (denyCust) return denyCust;
  } else if (category === 'Tài khoản gốc') {
    var denyVault = requirePermission_(auth, 'vault', 'write');
    if (denyVault) return denyVault;
  }
  appendAdminLog_(auth.user, category, logAction.slice(0, 60), target, detail);
  return { ok: true };
}

function handleAdminLogList(body) {
  var ss = getPricingSpreadsheet_();
  var sheet = ss.getSheetByName(ADMIN_LOG_TAB_NAME);
  if (!sheet || sheet.getLastRow() < 2) {
    return {
      ok: true,
      logs: [],
      total: 0,
      syncedAt: Date.now(),
    };
  }
  var total = sheet.getLastRow() - 1;
  var requested = Number(body && body.limit) || 200;
  var limit = Math.max(1, Math.min(500, requested));
  var count = Math.min(total, limit);
  var startRow = sheet.getLastRow() - count + 1;
  var numCols = Math.min(7, Math.max(6, sheet.getLastColumn()));
  var values = sheet.getRange(startRow, 1, count, numCols).getDisplayValues();
  var logs = [];
  for (var i = values.length - 1; i >= 0; i--) {
    var r = values[i];
    logs.push({
      time: String(r[0] || ''),
      user: String(r[1] || ''),
      category: String(r[2] || ''),
      action: String(r[3] || ''),
      target: String(r[4] || ''),
      detail: String(r[5] || ''),
      device: numCols >= 7 ? String(r[6] || '') : '',
    });
  }
  return {
    ok: true,
    logs: logs,
    total: total,
    syncedAt: Date.now(),
  };
}

// ============================================================================
// PUBLIC DATA ENDPOINT (Cho phép đặt cả 3 Google Sheet về chế độ Hạn chế 100%)
// Chỉ trả dữ liệu công khai: Bảng Giá đang Hiện (cột H = TRUE), Features & Config công khai.
// Tuyệt đối KHÔNG trả tab nội bộ (Admin_Log, Price_Log, Drive_*, Album_Links) hay admin_api_url.
// ============================================================================

var PUBLIC_DATA_CACHE_KEY_ = 'ktit_public_data_v1';
var PUBLIC_DATA_CACHE_TTL_SEC_ = 45;

var PUBLIC_CONFIG_WHITELIST_ = {
  price_list_url: true,
  top_banner_text: true,
  vietqr_memo_template: true,
  combo_vietqr_memo_template: true,
  order_copy_template: true,
  combo_order_copy_template: true,
  enable_pricing_cart: true,
  theme_enable_light: true,
  theme_enable_dark: true,
  theme_enable_cyber: true,
  theme_enable_tet_2027: true,
  theme_enable_noel_2026: true,
  theme_default: true,
  zalo_url: true,
  facebook_url: true,
  messenger_url: true,
  telegram_url: true,
  support_hours: true,
  admin_path: true,
  admin_idle_minutes: true,
  drive_api_key: true,
  drive_allowed_folders: true,
};

function clearPublicDataCache_() {
  try {
    CacheService.getScriptCache().remove(PUBLIC_DATA_CACHE_KEY_);
  } catch (err) {
    // ignore
  }
}

function readPublicPricingNotice_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= PRICING_HEADER_ROW) return '';
  var numRows = lastRow - PRICING_HEADER_ROW;
  var vals = sheet.getRange(PRICING_HEADER_ROW + 1, 1, numRows, 6).getDisplayValues();
  var notice = '';
  for (var i = 0; i < vals.length; i++) {
    var stt = String(vals[i][0] || '').trim();
    var name = String(vals[i][1] || '').trim();
    var type = String(vals[i][2] || '').trim();
    var dur = String(vals[i][3] || '').trim();
    if (
      !stt &&
      name &&
      !dur &&
      !/thông tin liên hệ|facebook|messenger|telegram/i.test(name + ' ' + type)
    ) {
      notice = name.replace(/\r?\n+/g, ' · ').trim();
    }
  }
  return notice;
}

function readPublicFeatures_(ss) {
  var sheet = ss.getSheetByName('Features');
  if (!sheet || sheet.getLastRow() < 2) return {};
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getDisplayValues();
  var validStatuses = { active: true, hidden: true, maintenance: true, coming_soon: true };
  var result = {};
  for (var i = 0; i < values.length; i++) {
    var slug = String(values[i][0] || '').trim().toLowerCase();
    if (!slug || slug === 'slug') continue;
    var rawStatus = String(values[i][1] || '').trim().toLowerCase().replace(/-/g, '_');
    var rawBadge = String(values[i][2] || '').trim();
    var rawOrder = String(values[i][3] || '').trim();
    var notice = String(values[i][4] || '').trim();
    var entry = { slug: slug };
    if (validStatuses[rawStatus]) entry.status = rawStatus;
    if (rawBadge) {
      entry.badge = rawBadge.toLowerCase() === 'none' || rawBadge === '-' ? '' : rawBadge;
    }
    var parsedOrder = rawOrder !== '' ? Number(rawOrder) : NaN;
    if (isFinite(parsedOrder)) entry.order = parsedOrder;
    if (notice) entry.notice = notice;
    result[slug] = entry;
  }
  return result;
}

function readPublicConfigMap_(ss) {
  var sheet = ss.getSheetByName('Config');
  if (!sheet || sheet.getLastRow() < 2) return {};
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  var displays = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues();
  var result = {};
  for (var i = 0; i < values.length; i++) {
    var key = String(displays[i][0] || '').trim().toLowerCase();
    if (!key || !PUBLIC_CONFIG_WHITELIST_[key]) continue;
    var raw = values[i][1];
    if (typeof raw === 'boolean') {
      result[key] = raw ? 'true' : 'false';
    } else {
      result[key] = String(displays[i][1] || '').trim();
    }
  }
  return result;
}

function handlePublicData() {
  try {
    var cached = CacheService.getScriptCache().get(PUBLIC_DATA_CACHE_KEY_);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (err) {
    // ignore cache read error
  }

  var ss = getPricingSpreadsheet_();
  var pricingSheet = getPricingSheet_(ss);
  var pricingState = readPricingSheetState_(pricingSheet);
  var publicProducts = [];
  for (var i = 0; i < pricingState.rows.length; i++) {
    var r = pricingState.rows[i];
    if (!r.visible) continue;
    publicProducts.push({
      stt: r.stt,
      name: r.name,
      type: r.type,
      duration: r.duration,
      price: r.price !== null ? String(r.price) : String(r.priceText || ''),
      priceText: String(r.priceText || ''),
      warranty: r.warranty,
      note: r.note,
      showSavings: Boolean(r.showSavings),
      featured: Boolean(r.featured),
    });
  }

  var payload = {
    ok: true,
    pricing: {
      products: publicProducts,
      notice: readPublicPricingNotice_(pricingSheet),
    },
    features: readPublicFeatures_(ss),
    config: readPublicConfigMap_(ss),
    syncedAt: Date.now(),
  };

  try {
    var serialized = JSON.stringify(payload);
    // Đếm chính xác byte UTF-8 (tiếng Việt có dấu tốn 2–3 bytes/ký tự) trước khi ghi trần 100 KB của CacheService
    var byteLen = Utilities.newBlob(serialized, 'application/json').getBytes().length;
    if (byteLen < 95000) {
      CacheService.getScriptCache().put(PUBLIC_DATA_CACHE_KEY_, serialized, PUBLIC_DATA_CACHE_TTL_SEC_);
    }
  } catch (err) {
    // ignore cache write error
  }

  return payload;
}
