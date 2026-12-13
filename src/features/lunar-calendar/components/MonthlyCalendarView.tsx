import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { Card } from '../../../components/ui/Card';
import { getHolidayLabel } from '../data/holidays';
import {
  daysInSolarMonth,
  jdFromDate,
  solarToLunar,
  type SolarDate,
} from '../lib/lunarVietnam';

interface Props {
  viewMonth: number;
  viewYear: number;
  selectedSolar: SolarDate;
  todaySolar: SolarDate;
  onChangeView: (month: number, year: number) => void;
  onSelectDate: (solar: SolarDate) => void;
  onGoToday: () => void;
}

const HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function MonthlyCalendarView({
  viewMonth,
  viewYear,
  selectedSolar,
  todaySolar,
  onChangeView,
  onSelectDate,
  onGoToday,
}: Props) {
  const cells = useMemo(() => {
    const totalDays = daysInSolarMonth(viewMonth, viewYear);
    // Thứ 2 = 0 ... Chủ Nhật = 6
    const firstWeekday = (jdFromDate(1, viewMonth, viewYear) + 1) % 7;
    const offset = firstWeekday === 0 ? 6 : firstWeekday - 1;

    const list: Array<null | {
      solar: SolarDate;
      lunarDay: number;
      lunarMonth: number;
      isLeap: boolean;
      holiday: string | null;
    }> = [];

    for (let i = 0; i < offset; i++) list.push(null);

    for (let d = 1; d <= totalDays; d++) {
      const solar: SolarDate = { day: d, month: viewMonth, year: viewYear };
      const lunar = solarToLunar(d, viewMonth, viewYear);
      const holiday = getHolidayLabel(solar, lunar);
      list.push({
        solar,
        lunarDay: lunar.lunarDay,
        lunarMonth: lunar.lunarMonth,
        isLeap: lunar.isLeapMonth,
        holiday,
      });
    }
    return list;
  }, [viewMonth, viewYear]);

  const monthHolidays = useMemo(
    () => cells.filter((c): c is NonNullable<typeof c> => Boolean(c && c.holiday)),
    [cells],
  );

  const prevMonth = () => {
    if (viewMonth === 1) onChangeView(12, Math.max(1900, viewYear - 1));
    else onChangeView(viewMonth - 1, viewYear);
  };

  const nextMonth = () => {
    if (viewMonth === 12) onChangeView(1, Math.min(2100, viewYear + 1));
    else onChangeView(viewMonth + 1, viewYear);
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Tháng trước"
            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Chọn tháng"
              value={viewMonth}
              onChange={(e) => onChangeView(Number(e.target.value), viewYear)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  Tháng {m}
                </option>
              ))}
            </select>
            <select
              aria-label="Chọn năm"
              value={viewYear}
              onChange={(e) => onChangeView(viewMonth, Number(e.target.value))}
              className="num rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            >
              {Array.from({ length: 201 }, (_, i) => 1900 + i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Tháng sau"
            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onGoToday}
          className="rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-400"
        >
          Về hôm nay
        </button>
      </div>

      {/* Lưới lịch Thứ 2 -> Chủ Nhật */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {HEADERS.map((h, i) => (
          <div
            key={h}
            className={`py-1.5 text-center text-xs font-bold ${
              i >= 5 ? 'text-rose-500 dark:text-rose-400' : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {h}
          </div>
        ))}

        {cells.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} />;
          const isToday =
            cell.solar.day === todaySolar.day &&
            cell.solar.month === todaySolar.month &&
            cell.solar.year === todaySolar.year;
          const isSelected =
            cell.solar.day === selectedSolar.day &&
            cell.solar.month === selectedSolar.month &&
            cell.solar.year === selectedSolar.year;
          const isFirstOrFull = cell.lunarDay === 1 || cell.lunarDay === 15;
          const lunarLabel =
            cell.lunarDay === 1
              ? `${cell.lunarDay}/${cell.lunarMonth}${cell.isLeap ? 'N' : ''}`
              : String(cell.lunarDay);

          return (
            <button
              key={cell.solar.day}
              type="button"
              onClick={() => onSelectDate(cell.solar)}
              title={cell.holiday ?? undefined}
              className={`relative flex min-h-[56px] flex-col items-center justify-between rounded-xl border p-1.5 transition-all sm:min-h-[68px] sm:p-2 ${
                isSelected
                  ? 'border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : isToday
                    ? 'border-blue-400 bg-blue-50/70 text-slate-900 dark:border-blue-500 dark:bg-blue-500/15 dark:text-white'
                    : 'border-slate-100 bg-slate-50/60 text-slate-800 hover:border-blue-300 dark:border-gray-800 dark:bg-gray-800/40 dark:text-slate-100'
              }`}
            >
              <span className="num text-sm font-bold leading-none sm:text-base">{cell.solar.day}</span>
              <span
                className={`num text-[10px] font-semibold leading-none sm:text-[11px] ${
                  isSelected
                    ? 'text-blue-100'
                    : isFirstOrFull
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {lunarLabel}
              </span>
              {cell.holiday && (
                <span
                  className={`absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full ${
                    isSelected ? 'bg-amber-300' : 'bg-rose-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Ghi chú ngày lễ trong tháng */}
      {monthHolidays.length > 0 && (
        <div className="border-t border-slate-100 pt-3 dark:border-gray-800">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Ngày lễ / Dịp đặc biệt trong tháng {viewMonth}/{viewYear}
          </div>
          <div className="flex flex-wrap gap-2">
            {monthHolidays.map((h) => (
              <button
                key={h.solar.day}
                type="button"
                onClick={() => onSelectDate(h.solar)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300"
              >
                <span className="num font-bold">
                  {h.solar.day}/{h.solar.month}
                </span>
                <span>· {h.holiday}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
