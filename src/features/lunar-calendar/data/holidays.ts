import {
  getCanChiInfo,
  jdFromDate,
  lunarToSolar,
  solarToLunar,
  type LunarDate,
  type SolarDate,
} from '../lib/lunarVietnam';

export interface HolidayInstance {
  id: string;
  name: string;
  calendarType: 'solar' | 'lunar';
  solar: SolarDate;
  lunar: LunarDate;
  daysLeft: number;
  isMajor?: boolean;
  isTet?: boolean;
}

const SOLAR_HOLIDAYS: Array<{ day: number; month: number; name: string; major?: boolean }> = [
  { day: 1, month: 1, name: 'Tết Dương lịch', major: true },
  { day: 14, month: 2, name: 'Lễ Tình nhân (Valentine)' },
  { day: 8, month: 3, name: 'Quốc tế Phụ nữ 8/3' },
  { day: 30, month: 4, name: 'Ngày Giải phóng miền Nam 30/4', major: true },
  { day: 1, month: 5, name: 'Quốc tế Lao động 1/5', major: true },
  { day: 1, month: 6, name: 'Quốc tế Thiếu nhi 1/6' },
  { day: 2, month: 9, name: 'Quốc khánh Việt Nam 2/9', major: true },
  { day: 20, month: 10, name: 'Ngày Phụ nữ Việt Nam 20/10' },
  { day: 20, month: 11, name: 'Ngày Nhà giáo Việt Nam 20/11' },
  { day: 25, month: 12, name: 'Lễ Giáng sinh (Noel)', major: true },
];

const LUNAR_HOLIDAYS: Array<{ day: number; month: number; name: string; major?: boolean; isTet?: boolean }> = [
  { day: 1, month: 1, name: 'Tết Nguyên Đán', major: true, isTet: true },
  { day: 15, month: 1, name: 'Rằm tháng Giêng (Tết Nguyên Tiêu)' },
  { day: 10, month: 3, name: 'Giỗ Tổ Hùng Vương', major: true },
  { day: 15, month: 4, name: 'Lễ Phật Đản' },
  { day: 5, month: 5, name: 'Tết Đoan Ngọ' },
  { day: 15, month: 7, name: 'Lễ Vu Lan' },
  { day: 15, month: 8, name: 'Tết Trung Thu', major: true },
  { day: 23, month: 12, name: 'Ông Công Ông Táo' },
];

/** Trả về tên ngày lễ Việt Nam (nếu có) cho một ngày cụ thể trên Lịch tháng */
export function getHolidayLabel(solar: SolarDate, lunar: LunarDate): string | null {
  if (!lunar.isLeapMonth) {
    const lh = LUNAR_HOLIDAYS.find((h) => h.day === lunar.lunarDay && h.month === lunar.lunarMonth);
    if (lh) {
      if (lh.isTet) {
        const cc = getCanChiInfo(solar, lunar).yearCanChi;
        return `Tết ${cc}`;
      }
      return lh.name;
    }
  }
  const sh = SOLAR_HOLIDAYS.find((h) => h.day === solar.day && h.month === solar.month);
  return sh ? sh.name : null;
}

/**
 * Tạo danh sách các dịp lễ lớn sắp tới trong vòng 366 ngày kể từ `now`.
 */
export function getUpcomingHolidays(now: Date): HolidayInstance[] {
  const todaySolar: SolarDate = {
    day: now.getDate(),
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  };
  const todayJd = jdFromDate(todaySolar.day, todaySolar.month, todaySolar.year);
  const results: HolidayInstance[] = [];

  for (const h of SOLAR_HOLIDAYS.filter((x) => x.major)) {
    for (const y of [todaySolar.year, todaySolar.year + 1]) {
      const solar: SolarDate = { day: h.day, month: h.month, year: y };
      const diff = jdFromDate(solar.day, solar.month, solar.year) - todayJd;
      if (diff >= 0 && diff <= 366) {
        results.push({
          id: `solar-${h.month}-${h.day}-${y}`,
          name: `${h.name} ${y}`,
          calendarType: 'solar',
          solar,
          lunar: solarToLunar(solar.day, solar.month, solar.year),
          daysLeft: diff,
          isMajor: true,
        });
        break;
      }
    }
  }

  const todayLunar = solarToLunar(todaySolar.day, todaySolar.month, todaySolar.year);
  for (const h of LUNAR_HOLIDAYS.filter((x) => x.major)) {
    for (const ly of [todayLunar.lunarYear, todayLunar.lunarYear + 1, todayLunar.lunarYear + 2]) {
      const solar = lunarToSolar(h.day, h.month, ly, false);
      if (!solar) continue;
      const diff = jdFromDate(solar.day, solar.month, solar.year) - todayJd;
      if (diff >= 0 && diff <= 366) {
        const lunar: LunarDate = { lunarDay: h.day, lunarMonth: h.month, lunarYear: ly, isLeapMonth: false };
        const canChi = getCanChiInfo(solar, lunar).yearCanChi;
        results.push({
          id: `lunar-${h.month}-${h.day}-${ly}`,
          name: h.isTet ? `Tết Nguyên Đán ${canChi} ${solar.year}` : `${h.name} ${solar.year}`,
          calendarType: 'lunar',
          solar,
          lunar,
          daysLeft: diff,
          isMajor: true,
          isTet: h.isTet,
        });
        break;
      }
    }
  }

  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}
