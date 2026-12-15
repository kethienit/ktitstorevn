import { useCallback, useEffect, useRef, useState } from 'react';

interface Options {
  enabled: boolean;
  idleMinutes: number;
  onLogout: () => void;
}

const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
  'mousemove',
  'mousedown',
  'keydown',
  'scroll',
  'touchstart',
  'click',
];

/**
 * Tự động đăng xuất Admin khi không thao tác trong `idleMinutes` phút:
 * - Nếu `enabled === false` hoặc `idleMinutes <= 0`: tắt hoàn toàn, không gắn listener hay timer.
 * - Cảnh báo đếm ngược trước 60 giây (nếu `idleMinutes <= 1` thì cảnh báo trước 30 giây).
 */
export function useAdminIdleLogout({ enabled, idleMinutes, onLogout }: Options) {
  const [warningSecondsLeft, setWarningSecondsLeft] = useState<number | null>(null);

  const lastActivityRef = useRef<number>(Date.now());
  const inWarningRef = useRef<boolean>(false);
  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  const active = enabled && Number.isFinite(idleMinutes) && idleMinutes > 0;

  const keepAlive = useCallback(() => {
    lastActivityRef.current = Date.now();
    inWarningRef.current = false;
    setWarningSecondsLeft(null);
  }, []);

  useEffect(() => {
    if (!active) {
      inWarningRef.current = false;
      setWarningSecondsLeft(null);
      return;
    }

    const totalMs = Math.round(idleMinutes * 60 * 1000);
    const desiredWarnSec = idleMinutes <= 1 ? 30 : 60;
    const warnMs = Math.min(desiredWarnSec * 1000, Math.floor(totalMs / 2));

    lastActivityRef.current = Date.now();
    inWarningRef.current = false;
    setWarningSecondsLeft(null);

    let lastThrottle = 0;
    const handleActivity = () => {
      // Khi hộp cảnh báo đang hiện, yêu cầu người dùng bấm "Tiếp tục làm việc" thay vì tự tắt khi lỡ rung chuột
      if (inWarningRef.current) return;
      const now = Date.now();
      if (now - lastThrottle < 1000) return;
      lastThrottle = now;
      lastActivityRef.current = now;
    };

    for (const evt of ACTIVITY_EVENTS) {
      window.addEventListener(evt, handleActivity, { passive: true });
    }

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remainingMs = totalMs - elapsed;

      if (remainingMs <= 0) {
        inWarningRef.current = false;
        setWarningSecondsLeft(null);
        window.clearInterval(timer);
        onLogoutRef.current();
        return;
      }

      if (remainingMs <= warnMs) {
        inWarningRef.current = true;
        setWarningSecondsLeft(Math.max(1, Math.ceil(remainingMs / 1000)));
      } else if (inWarningRef.current) {
        inWarningRef.current = false;
        setWarningSecondsLeft(null);
      }
    }, 1000);

    return () => {
      window.clearInterval(timer);
      for (const evt of ACTIVITY_EVENTS) {
        window.removeEventListener(evt, handleActivity);
      }
    };
  }, [active, idleMinutes]);

  return {
    warningSecondsLeft,
    keepAlive,
  };
}
