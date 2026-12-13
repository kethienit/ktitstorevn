import { useCallback, useEffect, useState } from 'react';
import {
  getLunarMonthLength,
  jdFromDate,
  lunarToSolar,
  solarToLunar,
  type SolarDate,
} from '../lib/lunarVietnam';

export interface PersonalEvent {
  id: string;
  title: string;
  calendarType: 'solar' | 'lunar';
  day: number;
  month: number;
  year: number;
  time: string; // "HH:mm"
  repeatYearly: boolean;
  color: string;
  pinned: boolean;
}

const KEY = 'ktit:personal-events:v1';

function load(): PersonalEvent[] {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

/** Tính mốc thời gian kế tiếp (Date) của 1 sự kiện (hỗ trợ lặp lại hàng năm cho cả Dương lịch & Âm lịch) */
export function resolveNextEventDate(ev: PersonalEvent, now: Date): {
  targetDate: Date;
  solar: SolarDate;
  daysLeft: number;
} | null {
  const [hh, mm] = (ev.time || '00:00').split(':').map((n) => Number(n) || 0);
  const todaySolar: SolarDate = {
    day: now.getDate(),
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  };
  const todayJd = jdFromDate(todaySolar.day, todaySolar.month, todaySolar.year);

  const toDateObj = (s: SolarDate) => new Date(s.year, s.month - 1, s.day, hh, mm, 0);

  if (!ev.repeatYearly) {
    const solar =
      ev.calendarType === 'solar'
        ? { day: ev.day, month: ev.month, year: ev.year }
        : lunarToSolar(ev.day, ev.month, ev.year, false);
    if (!solar) return null;
    return {
      targetDate: toDateObj(solar),
      solar,
      daysLeft: jdFromDate(solar.day, solar.month, solar.year) - todayJd,
    };
  }

  // Lặp lại hàng năm
  if (ev.calendarType === 'solar') {
    for (const y of [todaySolar.year, todaySolar.year + 1]) {
      const maxD = new Date(y, ev.month, 0).getDate();
      const s: SolarDate = { day: Math.min(ev.day, maxD), month: ev.month, year: y };
      const diff = jdFromDate(s.day, s.month, s.year) - todayJd;
      if (diff >= 0) return { targetDate: toDateObj(s), solar: s, daysLeft: diff };
    }
    return null;
  }

  const todayLunar = solarToLunar(todaySolar.day, todaySolar.month, todaySolar.year);
  for (const ly of [todayLunar.lunarYear, todayLunar.lunarYear + 1, todayLunar.lunarYear + 2]) {
    const maxDay = getLunarMonthLength(ev.month, ly, false);
    if (maxDay === 0) continue;
    const s = lunarToSolar(Math.min(ev.day, maxDay), ev.month, ly, false);
    if (!s) continue;
    const diff = jdFromDate(s.day, s.month, s.year) - todayJd;
    if (diff >= 0) return { targetDate: toDateObj(s), solar: s, daysLeft: diff };
  }
  return null;
}

export function usePersonalEvents() {
  const [events, setEvents] = useState<PersonalEvent[]>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(events));
    } catch {
      /* bỏ qua */
    }
  }, [events]);

  const upsert = useCallback((ev: Omit<PersonalEvent, 'id'> & { id?: string }) => {
    setEvents((prev) => {
      if (ev.id) {
        return prev.map((x) => (x.id === ev.id ? ({ ...ev, id: ev.id } as PersonalEvent) : x));
      }
      const created: PersonalEvent = {
        ...ev,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      return [created, ...prev];
    });
  }, []);

  const remove = useCallback((id: string) => {
    setEvents((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const togglePin = useCallback((id: string) => {
    setEvents((prev) => prev.map((x) => (x.id === id ? { ...x, pinned: !x.pinned } : x)));
  }, []);

  return { events, upsert, remove, togglePin };
}
