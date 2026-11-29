import { diffDays, parseISODate } from './dates';
import type { EarlyStrategy, PaymentKind } from './types';

const MONTHS_GENITIVE = [
  'январе',
  'феврале',
  'марте',
  'апреле',
  'мае',
  'июне',
  'июле',
  'августе',
  'сентябре',
  'октябре',
  'ноябре',
  'декабре',
];

export function plural(value: number, one: string, few: string, many: string): string {
  const n = Math.abs(Math.trunc(value)) % 100;
  const last = n % 10;
  if (n > 10 && n < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

export function formatMoney(value: number): string {
  const kopeks = Math.round(value * 100);
  const hasCents = Math.abs(kopeks % 100) !== 0;
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(kopeks / 100);
}

export function formatPercent(value: number): string {
  const text = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(value);
  return `${text}%`;
}

export function formatFullDate(iso: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parseISODate(iso));
}

export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parseISODate(iso));
}

export function formatInMonth(iso: string): string {
  const date = parseISODate(iso);
  return `в ${MONTHS_GENITIVE[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatMonths(total: number): string {
  if (total <= 0) return '0 месяцев';
  const years = Math.floor(total / 12);
  const months = total % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${plural(years, 'год', 'года', 'лет')}`);
  if (months > 0) parts.push(`${months} ${plural(months, 'месяц', 'месяца', 'месяцев')}`);
  return parts.join(' ');
}

export function formatDaysUntil(fromISO: string, toISO: string): string {
  const days = diffDays(fromISO, toISO);
  if (days < 0) return 'дата прошла';
  if (days === 0) return 'сегодня';
  if (days === 1) return 'завтра';
  return `через ${days} ${plural(days, 'день', 'дня', 'дней')}`;
}

export function paymentKindLabel(kind: PaymentKind): string {
  return kind === 'annuity' ? 'Аннуитет' : 'Дифференцированный';
}

export function earlyStrategyLabel(strategy: EarlyStrategy): string {
  return strategy === 'reduce_payment' ? 'Уменьшить платёж' : 'Уменьшить срок';
}

export function parseDecimal(input: string): number | null {
  const trimmed = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}
