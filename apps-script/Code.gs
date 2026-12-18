/**
 * ============================================================================
 * KTIT STORE — ADMIN CRM API (Google Apps Script Web App)
 * ============================================================================
 * Hướng dẫn cài đặt (3 phút):
 * 1. Mở Google Sheet khách hàng -> Tiện ích mở rộng (Extensions) -> Apps Script.
 * 2. Xóa code mặc định, dán toàn bộ file này vào Code.gs -> bấm Lưu (Ctrl+S).
 * 3. Chọn hàm `setupAdmin` trên thanh công cụ -> bấm Run (Chạy) -> cấp quyền.
 *    (Mật khẩu khởi tạo mặc định là "admin", có thể đổi ngay trên trang Admin).
 * 4. Bấm Triển khai (Deploy) -> Tùy chọn triển khai mới (New deployment):
 *    - Loại: Ứng dụng web (Web app)
 *    - Thực thi dưới tư cách (Execute as): Tôi (Me)
 *    - Ai có quyền truy cập (Who has access): Bất kỳ ai (Anyone)
 * 5. Copy URL Web App (dạng https://script.google.com/macros/s/.../exec)
 *    dán vào ô `admin_api_url` ở tab `Config` của Google Sheet quản lý.
 * 6. Chuyển quyền chia sẻ file Sheet khách hàng sang "Hạn chế (Restricted)".
 * ============================================================================
 */

var SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 giờ
var MAX_LOGIN_FAILS = 5;
var LOCK_SECONDS = 15 * 60; // 15 phút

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
  },
};

/**
 * Chạy 1 lần duy nhất trong Apps Script Editor để khởi tạo mật khẩu & khóa ký token.
 */
function setupAdmin() {
  var props = PropertiesService.getScriptProperties();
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

function doGet() {
  return jsonOut({
    ok: true,
    service: 'KTIT Store Admin CRM API',
    version: '1.5.0',
  });
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = String(body.action || '');

    if (action === 'login') {
      return jsonOut(handleLogin(body));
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

    // Mọi action khác đều bắt buộc xác thực token HMAC
    var auth = verifyToken(body.token);
    if (!auth.ok) {
      return jsonOut({ ok: false, code: 'UNAUTHORIZED', error: auth.error });
    }

    if (action === 'list') {
      return jsonOut(handleList());
    }

    if (action === 'vaultList') {
      return jsonOut(handleVaultList());
    }

    if (action === 'changePassword') {
      return jsonOut(handleChangePassword(body, auth.user));
    }

    // Các thao tác ghi đều khóa LockService để tránh xung đột đồng thời
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return jsonOut({ ok: false, error: 'Hệ thống đang bận lưu dữ liệu khác, vui lòng thử lại.' });
    }

    try {
      if (action === 'addCustomer') return jsonOut(handleAddCustomer(body));
      if (action === 'updateCustomer') return jsonOut(handleUpdateCustomer(body));
      if (action === 'renew') return jsonOut(handleRenew(body));
      if (action === 'clearSlot') return jsonOut(handleClearSlot(body));
      if (action === 'vaultAdd') return jsonOut(handleVaultAdd(body));
      if (action === 'vaultUpdate') return jsonOut(handleVaultUpdate(body));
      if (action === 'vaultDelete') return jsonOut(handleVaultDelete(body));
      return jsonOut({ ok: false, error: 'Action không hợp lệ: ' + action });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonOut({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

// ============================================================================
// AUTHENTICATION & SECURITY
// ============================================================================

function handleLogin(body) {
  var props = PropertiesService.getScriptProperties();
  var storedHash = props.getProperty('ADMIN_PASS_HASH');
  var salt = props.getProperty('ADMIN_SALT');
  var storedUser = props.getProperty('ADMIN_USER') || 'admin';

  if (!storedHash || !salt) {
    return {
      ok: false,
      error: 'Chưa chạy hàm setupAdmin() trong Apps Script. Vui lòng chạy setupAdmin() trước.',
    };
  }

  var cache = CacheService.getScriptCache();
  var failKey = 'ktit_login_fails';
  var lockKey = 'ktit_login_locked';

  if (cache.get(lockKey)) {
    return {
      ok: false,
      code: 'LOCKED',
      error: 'Bạn đã nhập sai quá 5 lần. Vui lòng thử lại sau 15 phút.',
    };
  }

  var inputUser = String(body.username || '').trim();
  var inputPass = String(body.password || '');
  var expectedUser = String(body.expectedUser || storedUser).trim() || storedUser;

  var computedHash = sha256Hex(salt + ':' + inputPass);
  var userOk = inputUser.toLowerCase() === expectedUser.toLowerCase() || inputUser.toLowerCase() === storedUser.toLowerCase();
  var passOk = constantTimeEqual(computedHash, storedHash);

  if (!userOk || !passOk) {
    var fails = Number(cache.get(failKey) || '0') + 1;
    cache.put(failKey, String(fails), LOCK_SECONDS);
    if (fails >= MAX_LOGIN_FAILS) {
      cache.put(lockKey, '1', LOCK_SECONDS);
      return {
        ok: false,
        code: 'LOCKED',
        error: 'Sai thông tin quá 5 lần. Tài khoản tạm khóa 15 phút.',
      };
    }
    return {
      ok: false,
      error: 'Sai tài khoản hoặc mật khẩu (còn ' + (MAX_LOGIN_FAILS - fails) + ' lần thử).',
    };
  }

  cache.remove(failKey);
  var exp = Date.now() + SESSION_TTL_MS;
  var token = signToken(inputUser, exp);

  return {
    ok: true,
    token: token,
    username: inputUser,
    expiresAt: exp,
  };
}

function handleChangePassword(body, currentUser) {
  var props = PropertiesService.getScriptProperties();
  var storedHash = props.getProperty('ADMIN_PASS_HASH');
  var salt = props.getProperty('ADMIN_SALT');

  var oldPass = String(body.oldPassword || '');
  var newPass = String(body.newPassword || '').trim();

  if (newPass.length < 4) {
    return { ok: false, error: 'Mật khẩu mới cần tối thiểu 4 ký tự.' };
  }

  if (!constantTimeEqual(sha256Hex(salt + ':' + oldPass), storedHash)) {
    return { ok: false, error: 'Mật khẩu hiện tại không chính xác.' };
  }

  var newSalt = Utilities.getUuid();
  var newSecret = Utilities.getUuid() + '-' + Utilities.getUuid();
  props.setProperties({
    ADMIN_SALT: newSalt,
    ADMIN_PASS_HASH: sha256Hex(newSalt + ':' + newPass),
    TOKEN_SECRET: newSecret,
  });

  var exp = Date.now() + SESSION_TTL_MS;
  return {
    ok: true,
    token: signToken(currentUser, exp),
    expiresAt: exp,
  };
}

function signToken(username, expMs) {
  var secret = PropertiesService.getScriptProperties().getProperty('TOKEN_SECRET') || '';
  var payload = Utilities.base64EncodeWebSafe(JSON.stringify({ u: username, exp: expMs }));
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
  var secret = PropertiesService.getScriptProperties().getProperty('TOKEN_SECRET') || '';
  var expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(parts[0], secret),
  );
  if (!constantTimeEqual(parts[1], expectedSig)) {
    return { ok: false, error: 'Phiên đăng nhập không hợp lệ hoặc đã bị thu hồi.' };
  }
  var data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  if (!data.exp || Date.now() > Number(data.exp)) {
    return { ok: false, error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' };
  }
  return { ok: true, user: data.u };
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

  return {
    ok: true,
    fetchedAt: Date.now(),
    items: items,
  };
}

function readTabRecords(sheet, tabName, schema) {
  var lastRow = sheet.getLastRow();
  var maxCol = schema.priceCol;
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

function handleAddCustomer(body) {
  var tabName = String(body.tab || '');
  var schema = TAB_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab không hợp lệ.' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName };
  var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';

  var row = Number(body.row);
  validateRowTarget(sheet, tabName, schema, row, body.expectedOwner, '');

  writeSafeCell(sheet, schema, row, schema.customerCol, String(body.customer || '').trim());
  if (schema.capacityCol && body.capacity !== undefined) {
    writeSafeCell(sheet, schema, row, schema.capacityCol, String(body.capacity || '').trim());
  }
  writeSafeCell(sheet, schema, row, schema.planCol, String(body.plan || '').trim());
  writeSafeCell(sheet, schema, row, schema.buyDateCol, parseDateForSheet(body.buyDate, tz));
  writeSafeCell(sheet, schema, row, schema.expDateCol, parseDateForSheet(body.expireDate, tz));
  writeSafeCell(sheet, schema, row, schema.contactCol, String(body.contact || '').trim());
  if (body.price !== undefined && body.price !== null && body.price !== '') {
    writeSafeCell(sheet, schema, row, schema.priceCol, Number(body.price));
  }
  if (schema.statusCol) {
    writeSafeCell(sheet, schema, row, schema.statusCol, body.status !== false);
  }

  return { ok: true, row: row };
}

function handleUpdateCustomer(body) {
  var tabName = String(body.tab || '');
  var schema = TAB_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab không hợp lệ.' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName };
  var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';

  var row = Number(body.row);
  validateRowTarget(sheet, tabName, schema, row, body.expectedOwner, body.expectedCustomer);

  if (body.customer !== undefined) {
    writeSafeCell(sheet, schema, row, schema.customerCol, String(body.customer || '').trim());
  }
  if (schema.capacityCol && body.capacity !== undefined) {
    writeSafeCell(sheet, schema, row, schema.capacityCol, String(body.capacity || '').trim());
  }
  if (body.plan !== undefined) {
    writeSafeCell(sheet, schema, row, schema.planCol, String(body.plan || '').trim());
  }
  if (body.buyDate !== undefined) {
    writeSafeCell(sheet, schema, row, schema.buyDateCol, parseDateForSheet(body.buyDate, tz));
  }
  if (body.expireDate !== undefined) {
    writeSafeCell(sheet, schema, row, schema.expDateCol, parseDateForSheet(body.expireDate, tz));
  }
  if (body.contact !== undefined) {
    writeSafeCell(sheet, schema, row, schema.contactCol, String(body.contact || '').trim());
  }
  if (body.price !== undefined) {
    var pVal = body.price === '' || body.price === null ? '' : Number(body.price);
    writeSafeCell(sheet, schema, row, schema.priceCol, pVal);
  }
  if (schema.statusCol && body.status !== undefined) {
    writeSafeCell(sheet, schema, row, schema.statusCol, Boolean(body.status));
  }

  return { ok: true, row: row };
}

function handleRenew(body) {
  var tabName = String(body.tab || '');
  var schema = TAB_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab không hợp lệ.' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName };
  var tz = sheet.getParent().getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';

  var row = Number(body.row);
  validateRowTarget(sheet, tabName, schema, row, body.expectedOwner, body.expectedCustomer);

  if (body.plan !== undefined) {
    writeSafeCell(sheet, schema, row, schema.planCol, String(body.plan || '').trim());
  }
  if (body.buyDate !== undefined) {
    writeSafeCell(sheet, schema, row, schema.buyDateCol, parseDateForSheet(body.buyDate, tz));
  }
  if (body.expireDate !== undefined) {
    writeSafeCell(sheet, schema, row, schema.expDateCol, parseDateForSheet(body.expireDate, tz));
  }
  if (body.price !== undefined && body.price !== null && body.price !== '') {
    writeSafeCell(sheet, schema, row, schema.priceCol, Number(body.price));
  }
  if (schema.statusCol) {
    writeSafeCell(sheet, schema, row, schema.statusCol, true);
  }

  return { ok: true, row: row };
}

function handleClearSlot(body) {
  var tabName = String(body.tab || '');
  var schema = TAB_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab không hợp lệ.' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName };

  var row = Number(body.row);
  validateRowTarget(sheet, tabName, schema, row, body.expectedOwner, body.expectedCustomer);

  // Chỉ xóa thông tin khách hàng, giữ nguyên ô gộp MAIL CHỦ và cột CÔNG THỨC
  writeSafeCell(sheet, schema, row, schema.customerCol, '');
  if (schema.capacityCol) writeSafeCell(sheet, schema, row, schema.capacityCol, '');
  writeSafeCell(sheet, schema, row, schema.planCol, '');
  writeSafeCell(sheet, schema, row, schema.buyDateCol, '');
  writeSafeCell(sheet, schema, row, schema.expDateCol, '');
  writeSafeCell(sheet, schema, row, schema.contactCol, '');
  writeSafeCell(sheet, schema, row, schema.priceCol, '');
  if (schema.statusCol) writeSafeCell(sheet, schema, row, schema.statusCol, false);

  return { ok: true, row: row };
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
// KHO TÀI KHOẢN GỐC (MK KTIT APP) — TÁCH BIỆT HOÀN TOÀN VỚI KHÁCH HÀNG
// ============================================================================

var DEFAULT_VAULT_SHEET_ID = '1Btvr6rT8By200BGleEFSuH4GlKXdoWkeMU-CAREUh7c';

var VAULT_SCHEMAS = {
  'YTB VN': {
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
  var props = PropertiesService.getScriptProperties();
  var sheetId = String(props.getProperty('VAULT_SHEET_ID') || DEFAULT_VAULT_SHEET_ID).trim();
  return SpreadsheetApp.openById(sheetId);
}

function handleVaultList() {
  var ss = getVaultSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var tabNames = ['YTB VN', 'GG One', 'Office 365'];
  var items = [];

  for (var t = 0; t < tabNames.length; t++) {
    var tabName = tabNames[t];
    var sheet = ss.getSheetByName(tabName);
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

function writeVaultCellSafe(sheet, schema, row, col, value) {
  if (!col || col === schema.formulaCol) return; // Bảo vệ tuyệt đối cột công thức
  var cell = sheet.getRange(row, col);
  if (cell.isPartOfMerge()) {
    var mrs = cell.getMergedRanges();
    if (mrs.length > 0) {
      mrs[0].getCell(1, 1).setValue(value);
      return;
    }
  }
  cell.setValue(value);
}

function applyVaultPayloadToRow(sheet, schema, row, body, tz) {
  if (schema.codeCol && body.code !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.codeCol, String(body.code || '').trim());
  }
  if (schema.familyOwnerCol && body.familyOwner !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.familyOwnerCol, String(body.familyOwner || '').trim());
  }
  if (schema.nameCol && body.name !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.nameCol, String(body.name || '').trim());
  }
  if (schema.emailCol && body.email !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.emailCol, String(body.email || '').trim());
  }
  if (schema.passCol && body.password !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.passCol, String(body.password || '').trim());
  }
  if (schema.totpCol && body.totpSecret !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.totpCol, String(body.totpSecret || '').trim());
  }
  if (schema.countryCol && body.country !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.countryCol, String(body.country || '').trim());
  }
  if (schema.cardCol && body.card !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.cardCol, String(body.card || '').trim());
  }
  if (schema.monthlyRenewCol && body.monthlyRenewDay !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.monthlyRenewCol, String(body.monthlyRenewDay || '').trim());
  }
  if (schema.capacityCol && body.capacity !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.capacityCol, String(body.capacity || '').trim());
  }
  if (schema.buyDateCol && body.buyDate !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.buyDateCol, parseDateForSheet(body.buyDate, tz));
  }
  if (schema.expDateCol && body.expireDate !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.expDateCol, parseDateForSheet(body.expireDate, tz));
  }
  if (schema.planTypeCol && body.planType !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.planTypeCol, String(body.planType || '').trim());
  }
  if (schema.priceCol && body.price !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.priceCol, String(body.price || '').trim());
  }
  if (schema.sourceCol && body.source !== undefined) {
    writeVaultCellSafe(sheet, schema, row, schema.sourceCol, String(body.source || '').trim());
  }
}

function handleVaultAdd(body) {
  var tabName = String(body.tab || '');
  var schema = VAULT_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab Kho tài khoản không hợp lệ.' };

  var ss = getVaultSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName + ' trong MK KTIT APP.' };

  var lastRow = Math.max(sheet.getLastRow(), schema.dataStartRow - 1);
  var targetRow = lastRow + 1;

  applyVaultPayloadToRow(sheet, schema, targetRow, body, tz);
  return { ok: true, row: targetRow };
}

function handleVaultUpdate(body) {
  var tabName = String(body.tab || '');
  var schema = VAULT_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab Kho tài khoản không hợp lệ.' };

  var ss = getVaultSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Ho_Chi_Minh';
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName + ' trong MK KTIT APP.' };

  var row = Number(body.row);
  if (!row || row < schema.dataStartRow || row > sheet.getLastRow() + 5) {
    return { ok: false, error: 'Số dòng không hợp lệ.' };
  }

  applyVaultPayloadToRow(sheet, schema, row, body, tz);
  return { ok: true, row: row };
}

function isMultiRowMergedCell(sheet, row, col) {
  if (!col) return false;
  var cell = sheet.getRange(row, col);
  if (!cell.isPartOfMerge()) return false;
  var mrs = cell.getMergedRanges();
  return mrs.length > 0 && mrs[0].getNumRows() > 1;
}

function handleVaultDelete(body) {
  var tabName = String(body.tab || '');
  var schema = VAULT_SCHEMAS[tabName];
  if (!schema) return { ok: false, error: 'Tab Kho tài khoản không hợp lệ.' };

  var ss = getVaultSpreadsheet();
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) return { ok: false, error: 'Không tìm thấy tab ' + tabName + ' trong MK KTIT APP.' };

  var row = Number(body.row);
  if (!row || row < schema.dataStartRow || row > sheet.getLastRow() + 5) {
    return { ok: false, error: 'Số dòng không hợp lệ.' };
  }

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

  return { ok: true, row: row };
}

// ============================================================================
// GHI LỊCH SỬ XEM ALBUM GOOGLE DRIVE (2 TAB: Drive_TuMo & Drive_ChiaSe)
// ============================================================================

var DEFAULT_CONFIG_SHEET_ID = '1XC7CBM3CkzXHqL2HCJfGmiwKCFmoaVmfB-tQN9uwS5g';

function handleLogDriveHistory(body) {
  var rawFolderId = String(body.folderId || '').trim();
  var folderId = /^[a-zA-Z0-9_-]{10,120}$/.test(rawFolderId) ? rawFolderId : '—';
  var driveLink = String(body.driveLink || '').trim().slice(0, 300);
  if (folderId === '—' && !driveLink) {
    return { ok: false, error: 'Thiếu thông tin link hoặc Folder ID.' };
  }
  if (!driveLink && folderId !== '—') {
    driveLink = 'https://drive.google.com/drive/folders/' + folderId;
  }

  var mode = String(body.mode || 'manual') === 'shared' ? 'shared' : 'manual';
  var tabName = mode === 'shared' ? 'Drive_ChiaSe' : 'Drive_TuMo';
  var statusText = String(body.status || 'Thành công').trim().slice(0, 120) || 'Thành công';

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
    var props = PropertiesService.getScriptProperties();
    var sheetId = String(props.getProperty('CONFIG_SHEET_ID') || DEFAULT_CONFIG_SHEET_ID).trim();
    var ss = SpreadsheetApp.openById(sheetId);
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
    var albumTitle = String(body.albumTitle || '').trim().slice(0, 180) || '—';
    var mediaCount = Number(body.mediaCount);
    var countVal = isFinite(mediaCount) && mediaCount >= 0 ? mediaCount : 0;
    var deviceStr = String(body.device || '').trim().slice(0, 120) || '—';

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
 * - Nếu `slug` đã tồn tại và trỏ tới CÙNG `folderId` -> cập nhật lại title / coverId / fontId ngay trên dòng đó.
 * - Nếu `slug` đã bị dùng bởi một `folderId` KHÁC -> tự động gắn hậu tố `-2`, `-3`... để không bao giờ ghi đè nhầm link của khách cũ.
 */
function handleSaveAlbumLink(body) {
  var rawFolderId = String(body.folderId || '').trim();
  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(rawFolderId)) {
    return { ok: false, error: 'Folder ID Google Drive không hợp lệ.' };
  }

  var title = String(body.title || '').trim().slice(0, 180) || 'Album Ảnh';
  var baseSlug = sanitizeAlbumSlug_(body.slug || title, rawFolderId);
  var rawCoverId = String(body.coverId || '').trim();
  var coverId = /^[a-zA-Z0-9_-]{10,120}$/.test(rawCoverId) ? rawCoverId : '';
  var rawFontId = String(body.fontId || '').trim().slice(0, 40);
  var fontId = /^[a-z0-9-]{2,40}$/.test(rawFontId) ? rawFontId : 'playfair-display';
  var resourceKey = String(body.resourceKey || '').trim().slice(0, 120);

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { ok: false, error: 'Hệ thống đang bận, vui lòng thử lại sau giây lát.' };
  }

  try {
    var props = PropertiesService.getScriptProperties();
    var sheetId = String(props.getProperty('CONFIG_SHEET_ID') || DEFAULT_CONFIG_SHEET_ID).trim();
    var ss = SpreadsheetApp.openById(sheetId);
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

    if (matchedRowIndex !== -1) {
      // Cập nhật ngay trên dòng cũ của chính album này
      sheet
        .getRange(matchedRowIndex, 1, 1, 7)
        .setValues([[finalSlug, rawFolderId, title, coverId, fontId, resourceKey, timestamp]]);
    } else {
      // Nếu slug đã thuộc về một folderId khác thì tự tăng hậu tố -2, -3...
      var suffixNum = 2;
      while (existingSlugs[finalSlug] && existingSlugs[finalSlug] !== rawFolderId) {
        finalSlug = baseSlug + '-' + suffixNum;
        suffixNum++;
      }

      // Kiểm tra lại xem finalSlug mới có trùng sẵn dòng nào của cùng folderId không
      var reusedRow = -1;
      if (lastRow >= 2 && existingSlugs[finalSlug] === rawFolderId) {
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
          .setValues([[finalSlug, rawFolderId, title, coverId, fontId, resourceKey, timestamp]]);
      } else {
        sheet.appendRow([finalSlug, rawFolderId, title, coverId, fontId, resourceKey, timestamp]);
      }
    }

    return {
      ok: true,
      slug: finalSlug,
      record: {
        slug: finalSlug,
        folderId: rawFolderId,
        title: title,
        coverId: coverId,
        fontId: fontId,
        resourceKey: resourceKey,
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
  var slug = String(body.slug || '').trim().toLowerCase();
  if (!slug) {
    return { ok: false, code: 'NOT_FOUND', error: 'Thiếu slug album.' };
  }

  var props = PropertiesService.getScriptProperties();
  var sheetId = String(props.getProperty('CONFIG_SHEET_ID') || DEFAULT_CONFIG_SHEET_ID).trim();
  var ss = SpreadsheetApp.openById(sheetId);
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
