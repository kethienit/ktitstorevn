/**
 * Thuật toán chuyển đổi Lịch Âm ⇄ Dương chuẩn Việt Nam (múi giờ UTC+7)
 * theo công trình thiên văn của Hồ Ngọc Đức (1900 – 2100).
 */

export const VN_TIMEZONE = 7;

export interface SolarDate {
  day: number;
  month: number;
  year: number;
}

export interface LunarDate {
  lunarDay: number;
  lunarMonth: number;
  lunarYear: number;
  isLeapMonth: boolean;
}

export const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'] as const;
export const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'] as const;
export const ZODIAC_ANIMALS = [
  'Chuột (Tý)',
  'Trâu (Sửu)',
  'Hổ (Dần)',
  'Mèo (Mão)',
  'Rồng (Thìn)',
  'Rắn (Tỵ)',
  'Ngựa (Ngọ)',
  'Dê (Mùi)',
  'Khỉ (Thân)',
  'Gà (Dậu)',
  'Chó (Tuất)',
  'Lợn (Hợi)',
] as const;

export const WEEKDAYS_VI = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
] as const;

const INT = (d: number) => Math.floor(d);

/** Tính số ngày Julius (Julian Day Number) từ ngày Dương lịch */
export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = INT((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    INT((153 * m + 2) / 5) +
    365 * y +
    INT(y / 4) -
    INT(y / 100) +
    INT(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
  }
  return jd;
}

/** Chuyển đổi số ngày Julius về ngày Dương lịch */
export function jdToDate(jd: number): SolarDate {
  let a: number;
  let b: number;
  let c: number;
  if (jd > 2299160) {
    a = jd + 32044;
    b = INT((4 * a + 3) / 146097);
    c = a - INT((b * 146097) / 4);
  } else {
    b = 0;
    c = jd + 32082;
  }
  const d = INT((4 * c + 3) / 1461);
  const e = c - INT((1461 * d) / 4);
  const m = INT((5 * e + 2) / 153);
  const day = e - INT((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * INT(m / 10);
  const year = b * 100 + d - 4800 + INT(m / 10);
  return { day, month, year };
}

/** Tính thời điểm Sóc (New Moon) thứ k kể từ 01/01/1900 */
function newMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = Math.PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 -= 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  let deltat: number;
  if (T < -11) {
    deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
  } else {
    deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
  }
  return Jd1 + C1 - deltat;
}

function getNewMoonDay(k: number, timeZone = VN_TIMEZONE): number {
  return INT(newMoon(k) + 0.5 + timeZone / 24);
}

/** Tính kinh độ Mặt Trời (radian) tại thời điểm Julius jdn */
function sunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = Math.PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L -= Math.PI * 2 * INT(L / (Math.PI * 2));
  return L;
}

function getSunLongitude(dayNumber: number, timeZone = VN_TIMEZONE): number {
  return INT((sunLongitude(dayNumber - 0.5 - timeZone / 24) / Math.PI) * 6);
}

function getLunarMonth11(yy: number, timeZone = VN_TIMEZONE): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = INT(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitude(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

function getLeapMonthOffset(a11: number, timeZone = VN_TIMEZONE): number {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

/** Đổi ngày Dương lịch -> Âm lịch chuẩn Việt Nam (UTC+7) */
export function solarToLunar(day: number, month: number, year: number, timeZone = VN_TIMEZONE): LunarDate {
  const dayNumber = jdFromDate(day, month, year);
  const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, timeZone);
  }
  let a11 = getLunarMonth11(year, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = year;
    a11 = getLunarMonth11(year - 1, timeZone);
  } else {
    lunarYear = year + 1;
    b11 = getLunarMonth11(year + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = INT((monthStart - a11) / 29);
  let isLeapMonth = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        isLeapMonth = true;
      }
    }
  }
  if (lunarMonth > 12) lunarMonth -= 12;
  if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;

  return { lunarDay, lunarMonth, lunarYear, isLeapMonth };
}

/** Tìm tháng nhuận (1..12) của một năm Âm lịch; trả về null nếu năm đó không nhuận */
export function getLeapMonthOfLunarYear(lunarYear: number, timeZone = VN_TIMEZONE): number | null {
  const a11 = getLunarMonth11(lunarYear - 1, timeZone);
  const b11 = getLunarMonth11(lunarYear, timeZone);
  if (b11 - a11 > 365) {
    const leapOff = getLeapMonthOffset(a11, timeZone);
    const m = leapOff - 2;
    const resolved = m <= 0 ? m + 12 : m;
    // Tháng nhuận thuộc năm lunarYear nếu nằm từ tháng 1 đến tháng 10
    if (resolved <= 10) return resolved;
  }
  const a11Next = getLunarMonth11(lunarYear, timeZone);
  const b11Next = getLunarMonth11(lunarYear + 1, timeZone);
  if (b11Next - a11Next > 365) {
    const leapOff = getLeapMonthOffset(a11Next, timeZone);
    const m = leapOff - 2;
    const resolved = m <= 0 ? m + 12 : m;
    if (resolved >= 11) return resolved;
  }
  return null;
}

/** Tính số ngày của 1 tháng Âm lịch (29 hoặc 30 ngày); trả về 0 nếu tháng nhuận không tồn tại */
export function getLunarMonthLength(
  lunarMonth: number,
  lunarYear: number,
  isLeapMonth = false,
  timeZone = VN_TIMEZONE,
): number {
  const day1 = lunarToSolarRaw(1, lunarMonth, lunarYear, isLeapMonth, timeZone);
  if (!day1) return 0;
  const jd1 = jdFromDate(day1.day, day1.month, day1.year);
  const check30 = jdToDate(jd1 + 29);
  const lunar30 = solarToLunar(check30.day, check30.month, check30.year, timeZone);
  return lunar30.lunarMonth === lunarMonth && lunar30.isLeapMonth === isLeapMonth && lunar30.lunarDay === 30 ? 30 : 29;
}

function lunarToSolarRaw(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  isLeapMonth: boolean,
  timeZone = VN_TIMEZONE,
): SolarDate | null {
  if (lunarYear < 1900 || lunarYear > 2100 || lunarMonth < 1 || lunarMonth > 12 || lunarDay < 1 || lunarDay > 30) {
    return null;
  }

  let a11: number;
  let b11: number;
  if (lunarMonth < 11) {
    a11 = getLunarMonth11(lunarYear - 1, timeZone);
    b11 = getLunarMonth11(lunarYear, timeZone);
  } else {
    a11 = getLunarMonth11(lunarYear, timeZone);
    b11 = getLunarMonth11(lunarYear + 1, timeZone);
  }

  let off = lunarMonth - 11;
  if (off < 0) off += 12;

  if (b11 - a11 > 365) {
    const leapOff = getLeapMonthOffset(a11, timeZone);
    let leapMonth = leapOff - 2;
    if (leapMonth < 0) leapMonth += 12;
    if (isLeapMonth && lunarMonth !== leapMonth) return null;
    if (isLeapMonth || off >= leapOff) off += 1;
  } else if (isLeapMonth) {
    return null;
  }

  const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  const monthStart = getNewMoonDay(k + off, timeZone);
  const candidate = jdToDate(monthStart + lunarDay - 1);

  // Xác thực lại 2 chiều để chặn ngày 30 ở tháng thiếu (29 ngày)
  const check = solarToLunar(candidate.day, candidate.month, candidate.year, timeZone);
  if (
    check.lunarDay !== lunarDay ||
    check.lunarMonth !== lunarMonth ||
    check.lunarYear !== lunarYear ||
    check.isLeapMonth !== isLeapMonth
  ) {
    return null;
  }
  return candidate;
}

/** Đổi ngày Âm lịch -> Dương lịch chuẩn Việt Nam (UTC+7); trả về null nếu ngày không tồn tại */
export function lunarToSolar(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  isLeapMonth = false,
  timeZone = VN_TIMEZONE,
): SolarDate | null {
  return lunarToSolarRaw(lunarDay, lunarMonth, lunarYear, isLeapMonth, timeZone);
}

/** Tính Can Chi (Năm, Tháng, Ngày), Thứ trong tuần và Con giáp */
export function getCanChiInfo(solar: SolarDate, lunar?: LunarDate) {
  const l = lunar ?? solarToLunar(solar.day, solar.month, solar.year);
  const jd = jdFromDate(solar.day, solar.month, solar.year);
  const yearCanChi = `${CAN[(l.lunarYear + 6) % 10]} ${CHI[(l.lunarYear + 8) % 12]}`;
  const monthCanChi = `${CAN[(l.lunarYear * 12 + l.lunarMonth + 3) % 10]} ${CHI[(l.lunarMonth + 1) % 12]}`;
  const dayCanChi = `${CAN[(jd + 9) % 10]} ${CHI[(jd + 1) % 12]}`;
  const weekday = WEEKDAYS_VI[(jd + 1) % 7];
  const zodiac = ZODIAC_ANIMALS[(l.lunarYear + 8) % 12];
  return { jd, weekday, yearCanChi, monthCanChi, dayCanChi, zodiac };
}

export function daysInSolarMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

export function formatSolarDate(d: SolarDate): string {
  return `${String(d.day).padStart(2, '0')}/${String(d.month).padStart(2, '0')}/${d.year}`;
}

export function formatLunarDate(l: LunarDate): string {
  const leap = l.isLeapMonth ? ' nhuận' : '';
  return `${String(l.lunarDay).padStart(2, '0')}/${String(l.lunarMonth).padStart(2, '0')}${leap}/${l.lunarYear} AL`;
}
