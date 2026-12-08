import { useEffect, useState } from 'react';
import { gameDay, petitServerDayKey } from '@/stores/accountStateStore';

export function shiftGameDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function useGameDay(): string {
  const [day, setDay] = useState(petitServerDayKey);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      const now = Date.now();
      setDay(petitServerDayKey(now));
      const shifted = gameDay(now);
      const next = shifted.setUTCHours(24, 0, 0, 0);
      timer = setTimeout(refresh, next - gameDay(now).getTime() + 25);
    }
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return day;
}
