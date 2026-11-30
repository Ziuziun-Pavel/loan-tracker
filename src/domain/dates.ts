export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO(now = new Date()): string {
  return toISODate(now);
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function clampDay(year: number, monthIndex: number, day: number): Date {
  const anchor = new Date(year, monthIndex, 1);
  const normalizedYear = anchor.getFullYear();
  const normalizedMonth = anchor.getMonth();
  const dim = daysInMonth(normalizedYear, normalizedMonth);
  return new Date(normalizedYear, normalizedMonth, Math.min(Math.max(1, day), dim));
}

export function firstPaymentDate(startISO: string, paymentDay: number): Date {
  const start = parseISODate(startISO);
  const sameMonth = clampDay(start.getFullYear(), start.getMonth(), paymentDay);
  if (sameMonth.getTime() > start.getTime()) return sameMonth;
  return clampDay(start.getFullYear(), start.getMonth() + 1, paymentDay);
}

export function paymentDateByIndex(first: Date, index: number, paymentDay: number): Date {
  if (index === 0) return new Date(first.getTime());
  return clampDay(first.getFullYear(), first.getMonth() + index, paymentDay);
}

export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso);
  return toISODate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

export function atTime(iso: string, hours: number, minutes: number): Date {
  const date = parseISODate(iso);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function diffDays(fromISO: string, toISO: string): number {
  const from = parseISODate(fromISO).getTime();
  const to = parseISODate(toISO).getTime();
  return Math.round((to - from) / 86_400_000);
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseISODate(value);
  return toISODate(date) === value;
}
