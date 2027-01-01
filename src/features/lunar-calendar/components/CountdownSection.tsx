import {
  CalendarHeart,
  Check,
  Clock,
  Copy,
  Edit3,
  Plus,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardTitle } from '../../../components/ui/Card';
import { SegmentedControl } from '../../../components/ui/SegmentedControl';
import { getUpcomingHolidays } from '../data/holidays';
import {
  resolveNextEventDate,
  usePersonalEvents,
  type PersonalEvent,
} from '../hooks/usePersonalEvents';
import { formatLunarDate, formatSolarDate, type SolarDate } from '../lib/lunarVietnam';

const EVENT_COLORS = ['#2563EB', '#E11D48', '#10B981', '#F59E0B', '#8B5CF6'];

function splitCountdown(targetMs: number, nowMs: number) {
  const diff = Math.max(0, targetMs - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

interface Props {
  prefillDate?: { calendarType: 'solar' | 'lunar'; day: number; month: number; year: number } | null;
  onClearPrefill?: () => void;
}

export function CountdownSection({ prefillDate, onClearPrefill }: Props) {
  const { events, upsert, remove, togglePin } = usePersonalEvents();
  const [now, setNow] = useState(() => new Date());
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  // Form thêm / sửa sự kiện cá nhân
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [calType, setCalType] = useState<'solar' | 'lunar'>('solar');
  const [day, setDay] = useState(1);
  const [month, setMonth] = useState(1);
  const [year, setYear] = useState(() => new Date().getFullYear() + 1);
  const [time, setTime] = useState('00:00');
  const [repeatYearly, setRepeatYearly] = useState(true);
  const [color, setColor] = useState(EVENT_COLORS[0]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setNow(new Date());
    }, 1000);
    const onVisibility = () => {
      if (!document.hidden) setNow(new Date());
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (prefillDate) {
      setEditId(undefined);
      setTitle('');
      setCalType(prefillDate.calendarType);
      setDay(prefillDate.day);
      setMonth(prefillDate.month);
      setYear(prefillDate.year);
      setTime('00:00');
      setRepeatYearly(false);
      setFormOpen(true);
      onClearPrefill?.();
    }
  }, [prefillDate, onClearPrefill]);

  const holidays = useMemo(() => getUpcomingHolidays(now), [now.getDate(), now.getMonth(), now.getFullYear()]);
  // Ưu tiên Tết Nguyên Đán làm Hero Countdown nổi bật (nếu có trong 12 tháng tới)
  const heroHoliday = useMemo(
    () => holidays.find((h) => h.isTet) ?? holidays[0] ?? null,
    [holidays],
  );

  const heroTargetMs = heroHoliday
    ? new Date(heroHoliday.solar.year, heroHoliday.solar.month - 1, heroHoliday.solar.day, 0, 0, 0).getTime()
    : now.getTime();
  const heroClock = splitCountdown(heroTargetMs, now.getTime());

  const resolvedPersonal = useMemo(() => {
    return events
      .map((ev) => ({ ev, resolved: resolveNextEventDate(ev, now) }))
      .sort((a, b) => {
        if (a.ev.pinned !== b.ev.pinned) return Number(b.ev.pinned) - Number(a.ev.pinned);
        return (a.resolved?.daysLeft ?? 9999) - (b.resolved?.daysLeft ?? 9999);
      });
  }, [events, now]);

  const copyShare = async (name: string, daysLeft: number, solar: SolarDate) => {
    const msg =
      daysLeft === 0
        ? `Hôm nay chính là ${name} (${formatSolarDate(solar)})!`
        : daysLeft > 0
          ? `Chỉ còn ${daysLeft} ngày nữa đến ${name} (${formatSolarDate(solar)})!`
          : `${name} (${formatSolarDate(solar)}) đã qua cách đây ${Math.abs(daysLeft)} ngày.`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedMsg(msg);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedMsg((c) => (c === msg ? null : c));
        copiedTimerRef.current = null;
      }, 2400);
    } catch {
      /* bỏ qua */
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    upsert({
      id: editId,
      title: title.trim(),
      calendarType: calType,
      day: Math.max(1, Math.min(31, day)),
      month: Math.max(1, Math.min(12, month)),
      year: Math.max(1900, Math.min(2100, year)),
      time,
      repeatYearly,
      color,
      pinned: false,
    });
    setFormOpen(false);
    setEditId(undefined);
    setTitle('');
  };

  const openEdit = (ev: PersonalEvent) => {
    setEditId(ev.id);
    setTitle(ev.title);
    setCalType(ev.calendarType);
    setDay(ev.day);
    setMonth(ev.month);
    setYear(ev.year);
    setTime(ev.time);
    setRepeatYearly(ev.repeatYearly);
    setColor(ev.color);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Hero Countdown: Sự kiện lớn nổi bật (ưu tiên Tết Nguyên Đán) */}
      {heroHoliday && (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-600 via-red-600 to-amber-500 p-6 text-white shadow-xl shadow-rose-600/20 sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-amber-300/25 blur-3xl" />
          <div className="relative flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-amber-200" /> Đếm ngược thời gian thực
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{heroHoliday.name}</h2>
            <p className="num mt-1 text-xs text-rose-100 sm:text-sm">
              Dương lịch: {formatSolarDate(heroHoliday.solar)} · Âm lịch: {formatLunarDate(heroHoliday.lunar)}
            </p>

            <div className="num mt-6 grid w-full max-w-md grid-cols-4 gap-2 sm:gap-3">
              {[
                { val: heroClock.days, label: 'Ngày' },
                { val: heroClock.hours, label: 'Giờ' },
                { val: heroClock.minutes, label: 'Phút' },
                { val: heroClock.seconds, label: 'Giây' },
              ].map((b) => (
                <div key={b.label} className="rounded-2xl bg-white/15 px-2 py-3 backdrop-blur-sm sm:py-4">
                  <div className="text-2xl font-extrabold leading-none sm:text-4xl">
                    {String(b.val).padStart(2, '0')}
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-rose-100">{b.label}</div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => copyShare(heroHoliday.name, heroHoliday.daysLeft, heroHoliday.solar)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-rose-600 shadow-sm hover:bg-rose-50"
            >
              <Copy className="h-3.5 w-3.5" /> Copy chia sẻ đếm ngược
            </button>
          </div>
        </section>
      )}

      {/* Đếm ngược Cá nhân (lưu localStorage) */}
      <Card className="space-y-4">
        <CardTitle
          icon={<CalendarHeart className="h-4 w-4" />}
          action={
            <button
              type="button"
              onClick={() => {
                setEditId(undefined);
                setTitle('');
                setFormOpen((o) => !o);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {formOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {formOpen ? 'Đóng' : 'Thêm sự kiện'}
            </button>
          }
        >
          Sự kiện cá nhân của bạn ({events.length})
        </CardTitle>

        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-500/25 dark:bg-blue-500/5"
          >
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tên sự kiện (VD: Sinh nhật mẹ, Kỳ thi IELTS, Du lịch Đà Lạt...)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            />

            <SegmentedControl<'solar' | 'lunar'>
              ariaLabel="Loại lịch sự kiện"
              size="sm"
              value={calType}
              onChange={setCalType}
              options={[
                { value: 'solar', label: 'Theo Dương lịch' },
                { value: 'lunar', label: 'Theo Âm lịch (Sinh nhật/Ngày giỗ)' },
              ]}
            />

            <div className="grid grid-cols-4 gap-2">
              <div>
                <span className="mb-1 block text-[11px] text-slate-500">Ngày</span>
                <input
                  type="number"
                  min={1}
                  max={calType === 'lunar' ? 30 : 31}
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                  className="num w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-bold dark:border-gray-700 dark:bg-gray-800"
                />
              </div>
              <div>
                <span className="mb-1 block text-[11px] text-slate-500">Tháng</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="num w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-bold dark:border-gray-700 dark:bg-gray-800"
                />
              </div>
              <div>
                <span className="mb-1 block text-[11px] text-slate-500">Năm</span>
                <input
                  type="number"
                  min={1900}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="num w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-bold dark:border-gray-700 dark:bg-gray-800"
                />
              </div>
              <div>
                <span className="mb-1 block text-[11px] text-slate-500">Giờ</span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="num w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-bold dark:border-gray-700 dark:bg-gray-800"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={repeatYearly}
                  onChange={(e) => setRepeatYearly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Lặp lại hàng năm
              </label>

              <div className="flex items-center gap-1.5">
                {EVENT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-5 w-5 rounded-full transition-transform ${
                      color === c ? 'scale-125 ring-2 ring-slate-400 ring-offset-1' : ''
                    }`}
                    style={{ background: c }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              {editId ? 'Cập nhật sự kiện' : 'Lưu sự kiện đếm ngược'}
            </button>
          </form>
        )}

        {resolvedPersonal.length === 0 ? (
          <p className="text-xs text-slate-400">
            Chưa có sự kiện cá nhân nào. Bấm <strong>Thêm sự kiện</strong> để lưu sinh nhật, ngày giỗ Âm lịch hoặc kỳ thi quan trọng.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {resolvedPersonal.map(({ ev, resolved }) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-800/50"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ev.color }} />
                    <span className="truncate text-sm font-bold text-slate-900 dark:text-white">{ev.title}</span>
                  </div>
                  <div className="num mt-1 text-[11px] text-slate-500">
                    {ev.calendarType === 'lunar' ? `${ev.day}/${ev.month} Âm lịch` : `${ev.day}/${ev.month}/${ev.year}`}
                    {ev.repeatYearly ? ' · Lặp hàng năm' : ''}
                    {resolved ? ` → ${formatSolarDate(resolved.solar)}` : ''}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {resolved && (
                    <span className="num rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-blue-600 shadow-sm dark:bg-gray-900 dark:text-blue-400">
                      {resolved.daysLeft === 0
                        ? 'Hôm nay'
                        : resolved.daysLeft > 0
                          ? `${resolved.daysLeft} ngày`
                          : `Qua ${Math.abs(resolved.daysLeft)}n`}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => togglePin(ev.id)}
                    title="Ghim lên đầu"
                    className={`rounded-lg p-1.5 ${ev.pinned ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'}`}
                  >
                    <Star className="h-3.5 w-3.5" fill={ev.pinned ? 'currentColor' : 'none'} />
                  </button>
                  {resolved && (
                    <button
                      type="button"
                      onClick={() => copyShare(ev.title, resolved.daysLeft, resolved.solar)}
                      title="Copy chia sẻ"
                      className="rounded-lg p-1.5 text-slate-400 hover:text-blue-600"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(ev)}
                    title="Chỉnh sửa"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(ev.id)}
                    title="Xóa"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Danh sách các dịp lễ lớn sắp tới trong 12 tháng */}
      <Card className="space-y-4">
        <CardTitle icon={<Clock className="h-4 w-4" />}>Các dịp lễ lớn sắp tới trong 12 tháng</CardTitle>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {holidays.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-800/50"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-900 dark:text-white">{h.name}</div>
                <div className="num mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  DL: {formatSolarDate(h.solar)} · AL: {formatLunarDate(h.lunar)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={`num rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                    h.isTet
                      ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300'
                      : 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                  }`}
                >
                  {h.daysLeft === 0 ? 'Hôm nay' : `Còn ${h.daysLeft} ngày`}
                </span>
                <button
                  type="button"
                  onClick={() => copyShare(h.name, h.daysLeft, h.solar)}
                  title="Copy chia sẻ"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-blue-600 dark:hover:bg-gray-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {copiedMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-2xl dark:bg-emerald-600"
        >
          <Check className="h-4 w-4 text-emerald-400 dark:text-white" />
          Đã sao chép: &ldquo;{copiedMsg}&rdquo;
        </div>
      )}
    </div>
  );
}
