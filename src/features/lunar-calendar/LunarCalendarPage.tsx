import {
  ArrowLeftRight,
  Calendar,
  CalendarClock,
  CalendarDays,
  Clock,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Card, FieldLabel } from '../../components/ui/Card';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { CountdownSection } from './components/CountdownSection';
import { MonthlyCalendarView } from './components/MonthlyCalendarView';
import {
  daysInSolarMonth,
  formatLunarDate,
  formatSolarDate,
  getCanChiInfo,
  getLeapMonthOfLunarYear,
  getLunarMonthLength,
  jdFromDate,
  lunarToSolar,
  solarToLunar,
  type SolarDate,
} from './lib/lunarVietnam';

type MainTab = 'convert' | 'month' | 'countdown';
type ConvertDir = 'solarToLunar' | 'lunarToSolar';

export default function LunarCalendarPage() {
  const todaySolar: SolarDate = useMemo(() => {
    const d = new Date();
    return { day: d.getDate(), month: d.getMonth() + 1, year: d.getFullYear() };
  }, []);
  const todayLunar = useMemo(() => solarToLunar(todaySolar.day, todaySolar.month, todaySolar.year), [todaySolar]);
  const todayInfo = useMemo(() => getCanChiInfo(todaySolar, todayLunar), [todaySolar, todayLunar]);
  const todayJd = useMemo(() => jdFromDate(todaySolar.day, todaySolar.month, todaySolar.year), [todaySolar]);

  const [tab, setTab] = useState<MainTab>('convert');
  const [dir, setDir] = useState<ConvertDir>('solarToLunar');

  // Input Dương -> Âm
  const [sDay, setSDay] = useState(todaySolar.day);
  const [sMonth, setSMonth] = useState(todaySolar.month);
  const [sYear, setSYear] = useState(todaySolar.year);

  // Input Âm -> Dương
  const [lDay, setLDay] = useState(todayLunar.lunarDay);
  const [lMonth, setLMonth] = useState(todayLunar.lunarMonth);
  const [lYear, setLYear] = useState(todayLunar.lunarYear);
  const [lLeap, setLLeap] = useState(todayLunar.isLeapMonth);

  // Lịch tháng
  const [viewMonth, setViewMonth] = useState(todaySolar.month);
  const [viewYear, setViewYear] = useState(todaySolar.year);

  // Đẩy ngày sang tạo đếm ngược
  const [prefillCountdown, setPrefillCountdown] = useState<{
    calendarType: 'solar' | 'lunar';
    day: number;
    month: number;
    year: number;
  } | null>(null);

  const leapMonthOfSelectedYear = useMemo(() => getLeapMonthOfLunarYear(lYear), [lYear]);
  const canBeLeap = leapMonthOfSelectedYear === lMonth;
  const maxLunarDay = useMemo(
    () => getLunarMonthLength(lMonth, lYear, canBeLeap ? lLeap : false) || 29,
    [lMonth, lYear, canBeLeap, lLeap],
  );
  const maxSolarDay = useMemo(() => daysInSolarMonth(sMonth, sYear), [sMonth, sYear]);

  // Tính kết quả đồng bộ cho ngày đang xem
  const converted = useMemo(() => {
    if (dir === 'solarToLunar') {
      const clampedDay = Math.min(sDay, maxSolarDay);
      const solar: SolarDate = { day: clampedDay, month: sMonth, year: sYear };
      const lunar = solarToLunar(solar.day, solar.month, solar.year);
      const info = getCanChiInfo(solar, lunar);
      const diff = info.jd - todayJd;
      return { solar, lunar, info, diff, error: null as string | null };
    }

    const useLeap = canBeLeap ? lLeap : false;
    const solar = lunarToSolar(lDay, lMonth, lYear, useLeap);
    if (!solar) {
      return {
        solar: null,
        lunar: { lunarDay: lDay, lunarMonth: lMonth, lunarYear: lYear, isLeapMonth: useLeap },
        info: null,
        diff: 0,
        error: `Tháng ${lMonth}${useLeap ? ' nhuận' : ''} năm ${lYear} Âm lịch chỉ có ${maxLunarDay} ngày (không có ngày ${lDay}).`,
      };
    }
    const lunar = { lunarDay: lDay, lunarMonth: lMonth, lunarYear: lYear, isLeapMonth: useLeap };
    const info = getCanChiInfo(solar, lunar);
    const diff = info.jd - todayJd;
    return { solar, lunar, info, diff, error: null as string | null };
  }, [dir, sDay, sMonth, sYear, maxSolarDay, lDay, lMonth, lYear, lLeap, canBeLeap, maxLunarDay, todayJd]);

  const goToday = () => {
    setSDay(todaySolar.day);
    setSMonth(todaySolar.month);
    setSYear(todaySolar.year);
    setLDay(todayLunar.lunarDay);
    setLMonth(todayLunar.lunarMonth);
    setLYear(todayLunar.lunarYear);
    setLLeap(todayLunar.isLeapMonth);
    setViewMonth(todaySolar.month);
    setViewYear(todaySolar.year);
  };

  const handleSelectCalendarDate = (solar: SolarDate) => {
    const lunar = solarToLunar(solar.day, solar.month, solar.year);
    setSDay(solar.day);
    setSMonth(solar.month);
    setSYear(solar.year);
    setLDay(lunar.lunarDay);
    setLMonth(lunar.lunarMonth);
    setLYear(lunar.lunarYear);
    setLLeap(lunar.isLeapMonth);
    setDir('solarToLunar');
  };

  const handleSwapDirection = () => {
    if (dir === 'solarToLunar' && converted.lunar) {
      setLDay(converted.lunar.lunarDay);
      setLMonth(converted.lunar.lunarMonth);
      setLYear(converted.lunar.lunarYear);
      setLLeap(converted.lunar.isLeapMonth);
      setDir('lunarToSolar');
    } else if (dir === 'lunarToSolar' && converted.solar) {
      setSDay(converted.solar.day);
      setSMonth(converted.solar.month);
      setSYear(converted.solar.year);
      setDir('solarToLunar');
    }
  };

  const diffText =
    converted.diff === 0
      ? 'Chính là hôm nay'
      : converted.diff > 0
        ? `Còn ${converted.diff} ngày nữa`
        : `Cách đây ${Math.abs(converted.diff)} ngày`;

  return (
    <div className="space-y-6">
      {/* Banner Hôm Nay */}
      <section className="relative overflow-hidden rounded-3xl border border-rose-200/70 bg-gradient-to-r from-rose-50 via-white to-amber-50/80 p-5 shadow-sm dark:border-rose-500/20 dark:from-rose-950/30 dark:via-gray-900 dark:to-amber-950/20 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
              <Sparkles className="h-3 w-3" /> Hôm nay · {todayInfo.weekday}
            </span>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="num text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
                Dương lịch: {formatSolarDate(todaySolar)}
              </span>
              <span className="num text-base font-bold text-rose-600 dark:text-rose-400 sm:text-lg">
                Âm lịch: {formatLunarDate(todayLunar)}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ngày <strong>{todayInfo.dayCanChi}</strong> · Tháng <strong>{todayInfo.monthCanChi}</strong> · Năm{' '}
              <strong>{todayInfo.yearCanChi}</strong> ({todayInfo.zodiac})
            </p>
          </div>

          <button
            type="button"
            onClick={goToday}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-700"
          >
            <Calendar className="h-4 w-4" /> Về hôm nay
          </button>
        </div>
      </section>

      {/* 3 Tab chính */}
      <div className="mx-auto max-w-2xl">
        <SegmentedControl<MainTab>
          ariaLabel="Chọn chế độ lịch âm dương"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'convert', label: 'Đổi Âm ⇄ Dương', icon: <ArrowLeftRight className="h-4 w-4 shrink-0" /> },
            { value: 'month', label: 'Lịch Tháng Vạn Niên', icon: <CalendarDays className="h-4 w-4 shrink-0" /> },
            { value: 'countdown', label: 'Đếm Ngược Sự Kiện', icon: <CalendarClock className="h-4 w-4 shrink-0" /> },
          ]}
        />
      </div>

      {/* ===== TAB 1: ĐỔI NGÀY ÂM ⇄ DƯƠNG ===== */}
      {tab === 'convert' && (
        <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
          <div className="min-w-0 lg:col-span-5">
            <Card className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Chuyển đổi 2 chiều (1900–2100)</span>
                <button
                  type="button"
                  onClick={handleSwapDirection}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-400"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" /> Đảo chiều
                </button>
              </div>

              <SegmentedControl<ConvertDir>
                ariaLabel="Chiều chuyển đổi ngày"
                size="sm"
                value={dir}
                onChange={setDir}
                options={[
                  { value: 'solarToLunar', label: 'Dương lịch → Âm lịch', icon: <Sun className="h-3.5 w-3.5" /> },
                  { value: 'lunarToSolar', label: 'Âm lịch → Dương lịch', icon: <Moon className="h-3.5 w-3.5" /> },
                ]}
              />

              {dir === 'solarToLunar' ? (
                <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                  <div>
                    <FieldLabel htmlFor="s-day">Ngày</FieldLabel>
                    <select
                      id="s-day"
                      value={Math.min(sDay, maxSolarDay)}
                      onChange={(e) => setSDay(Number(e.target.value))}
                      className="num h-11 w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-2 text-sm font-bold dark:border-gray-700 dark:bg-gray-800 dark:text-white sm:px-3"
                    >
                      {Array.from({ length: maxSolarDay }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="s-month">Tháng</FieldLabel>
                    <select
                      id="s-month"
                      value={sMonth}
                      onChange={(e) => setSMonth(Number(e.target.value))}
                      className="num h-11 w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-2 text-sm font-bold dark:border-gray-700 dark:bg-gray-800 dark:text-white sm:px-3"
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                        <option key={m} value={m}>
                          Tháng {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="s-year">Năm</FieldLabel>
                    <select
                      id="s-year"
                      value={sYear}
                      onChange={(e) => setSYear(Number(e.target.value))}
                      className="num h-11 w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-2 text-sm font-bold dark:border-gray-700 dark:bg-gray-800 dark:text-white sm:px-3"
                    >
                      {Array.from({ length: 201 }, (_, i) => 1900 + i).map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                    <div>
                      <FieldLabel htmlFor="l-day">Ngày AL</FieldLabel>
                      <select
                        id="l-day"
                        value={lDay}
                        onChange={(e) => setLDay(Number(e.target.value))}
                        className="num h-11 w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-2 text-sm font-bold dark:border-gray-700 dark:bg-gray-800 dark:text-white sm:px-3"
                      >
                        {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <FieldLabel htmlFor="l-month">Tháng AL</FieldLabel>
                      <select
                        id="l-month"
                        value={lMonth}
                        onChange={(e) => setLMonth(Number(e.target.value))}
                        className="num h-11 w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-2 text-sm font-bold dark:border-gray-700 dark:bg-gray-800 dark:text-white sm:px-3"
                      >
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                          <option key={m} value={m}>
                            Tháng {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <FieldLabel htmlFor="l-year">Năm AL</FieldLabel>
                      <select
                        id="l-year"
                        value={lYear}
                        onChange={(e) => setLYear(Number(e.target.value))}
                        className="num h-11 w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-2 text-sm font-bold dark:border-gray-700 dark:bg-gray-800 dark:text-white sm:px-3"
                      >
                        {Array.from({ length: 201 }, (_, i) => 1900 + i).map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {canBeLeap && (
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                      <input
                        type="checkbox"
                        checked={lLeap}
                        onChange={(e) => setLLeap(e.target.checked)}
                        className="h-4 w-4 rounded border-amber-400 text-amber-600"
                      />
                      Năm {lYear} có tháng {lMonth} nhuận – chọn tháng nhuận
                    </label>
                  )}
                </div>
              )}
            </Card>
          </div>

          {/* Cột phải: Kết quả chi tiết */}
          <div className="min-w-0 lg:col-span-7">
            <Card className="space-y-5">
              {converted.error || !converted.solar || !converted.info ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                  {converted.error}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {dir === 'solarToLunar' ? 'Kết quả Âm lịch (UTC+7)' : 'Kết quả Dương lịch'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                      <Clock className="h-3.5 w-3.5" /> {diffText}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 dark:border-gray-800 dark:bg-gray-800/60">
                    <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">{converted.info.weekday}</div>
                    <div className="num mt-1 text-3xl font-extrabold text-rose-600 dark:text-rose-400 sm:text-4xl">
                      {dir === 'solarToLunar'
                        ? formatLunarDate(converted.lunar)
                        : formatSolarDate(converted.solar)}
                    </div>
                    <div className="num mt-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
                      {dir === 'solarToLunar'
                        ? `Dương lịch: ${formatSolarDate(converted.solar)}`
                        : `Âm lịch: ${formatLunarDate(converted.lunar)}`}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-gray-800/60">
                      <div className="text-[11px] text-slate-400">Ngày</div>
                      <div className="mt-0.5 text-sm font-bold">{converted.info.dayCanChi}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-gray-800/60">
                      <div className="text-[11px] text-slate-400">Tháng</div>
                      <div className="mt-0.5 text-sm font-bold">{converted.info.monthCanChi}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-gray-800/60">
                      <div className="text-[11px] text-slate-400">Năm</div>
                      <div className="mt-0.5 text-sm font-bold">{converted.info.yearCanChi}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-gray-800/60">
                      <div className="text-[11px] text-slate-400">Con giáp</div>
                      <div className="mt-0.5 text-sm font-bold">{converted.info.zodiac}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!converted.solar) return;
                      setPrefillCountdown(
                        dir === 'lunarToSolar'
                          ? {
                              calendarType: 'lunar',
                              day: converted.lunar.lunarDay,
                              month: converted.lunar.lunarMonth,
                              year: converted.lunar.lunarYear,
                            }
                          : {
                              calendarType: 'solar',
                              day: converted.solar.day,
                              month: converted.solar.month,
                              year: converted.solar.year,
                            },
                      );
                      setTab('countdown');
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
                  >
                    <CalendarClock className="h-4 w-4" /> Tạo đếm ngược cho ngày này
                  </button>
                </>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ===== TAB 2: LỊCH THÁNG VẠN NIÊN ===== */}
      {tab === 'month' && (
        <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
          <div className="min-w-0 lg:col-span-8">
            <MonthlyCalendarView
              viewMonth={viewMonth}
              viewYear={viewYear}
              selectedSolar={converted.solar ?? todaySolar}
              todaySolar={todaySolar}
              onChangeView={(m, y) => {
                setViewMonth(m);
                setViewYear(y);
              }}
              onSelectDate={handleSelectCalendarDate}
              onGoToday={goToday}
            />
          </div>
          <div className="min-w-0 lg:col-span-4">
            <Card className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Chi tiết ngày đang chọn</div>
              {converted.solar && converted.info && (
                <>
                  <div className="rounded-2xl bg-slate-50 p-4 text-center dark:bg-gray-800/60">
                    <div className="text-xs font-bold text-rose-600 dark:text-rose-400">{converted.info.weekday}</div>
                    <div className="num mt-1 text-4xl font-extrabold text-slate-900 dark:text-white">
                      {converted.solar.day}
                    </div>
                    <div className="num text-xs text-slate-500">
                      Tháng {converted.solar.month} năm {converted.solar.year}
                    </div>
                    <div className="num mt-3 rounded-xl bg-rose-50 py-2 text-sm font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                      {formatLunarDate(converted.lunar)}
                    </div>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <li>• Ngày: <strong>{converted.info.dayCanChi}</strong></li>
                    <li>• Tháng: <strong>{converted.info.monthCanChi}</strong></li>
                    <li>• Năm: <strong>{converted.info.yearCanChi}</strong> ({converted.info.zodiac})</li>
                    <li>• Khoảng cách: <strong>{diffText}</strong></li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      if (!converted.solar) return;
                      setPrefillCountdown({
                        calendarType: 'solar',
                        day: converted.solar.day,
                        month: converted.solar.month,
                        year: converted.solar.year,
                      });
                      setTab('countdown');
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <CalendarClock className="h-4 w-4" /> Tạo đếm ngược ngày này
                  </button>
                </>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ===== TAB 3: ĐẾM NGƯỢC SỰ KIỆN ===== */}
      {tab === 'countdown' && (
        <CountdownSection
          prefillDate={prefillCountdown}
          onClearPrefill={() => setPrefillCountdown(null)}
        />
      )}
    </div>
  );
}
