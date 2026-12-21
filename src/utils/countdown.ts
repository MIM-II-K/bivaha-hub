export interface CountdownBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  isPast: boolean;
  isToday: boolean;
}

export function computeCountdown(targetIso: string, nowMs: number = Date.now()): CountdownBreakdown {
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
      isPast: true,
      isToday: false,
    };
  }

  const diff = targetMs - nowMs;
  if (diff <= 0) {
    const sameDay = Math.abs(diff) < 24 * 60 * 60 * 1000;
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
      isPast: true,
      isToday: sameDay,
    };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return {
    days,
    hours,
    minutes,
    seconds,
    totalMs: diff,
    isPast: false,
    isToday: days === 0,
  };
}

export function formatEventDateTime(
  isoString: string,
  timezone: string = 'Asia/Kathmandu',
  locale: string = 'en-US',
): { dateLabel: string; timeLabel: string; weekdayLabel: string } {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return { dateLabel: isoString, timeLabel: '', weekdayLabel: '' };
  }

  const safeTz = validateTimezone(timezone);

  const dateLabel = new Intl.DateTimeFormat(locale, {
    timeZone: safeTz,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(parsed);

  const timeLabel = new Intl.DateTimeFormat(locale, {
    timeZone: safeTz,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);

  const weekdayLabel = new Intl.DateTimeFormat(locale, {
    timeZone: safeTz,
    weekday: 'long',
  }).format(parsed);

  return { dateLabel, timeLabel, weekdayLabel };
}

export function validateTimezone(tz: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return 'UTC';
  }
}

export function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}
