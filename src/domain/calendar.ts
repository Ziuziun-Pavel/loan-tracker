import { buildSchedule } from './schedule';
import type { Loan } from './types';

const PER_LOAN = 18;

function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function fold(line: string): string {
  if (line.length <= 73) return line;
  const parts = [line.slice(0, 73)];
  let index = 73;
  while (index < line.length) {
    parts.push(` ${line.slice(index, index + 72)}`);
    index += 72;
  }
  return parts.join('\r\n');
}

function localStamp(isoDate: string): string {
  return `${isoDate.replace(/-/g, '')}T100000`;
}

function moneyLabel(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('ru-RU')} ₽`;
}

export function buildPaymentsCalendar(loans: Loan[], today: string, now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const events: string[] = [];

  for (const loan of loans) {
    const forecast = buildSchedule(loan, today);
    const upcoming = forecast.entries
      .filter((entry) => entry.type === 'installment' && entry.date >= today)
      .slice(0, PER_LOAN);

    for (const entry of upcoming) {
      const summary = `${loan.name}: ${moneyLabel(entry.amount)}`;
      const description = `Платёж по кредиту «${loan.name}». Проценты ${moneyLabel(entry.interest)}, долг ${moneyLabel(entry.principalPart)}.`;
      const alarms: string[] = [];
      if (loan.remindOnPaymentDay) {
        alarms.push('BEGIN:VALARM', 'TRIGGER:PT0S', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(summary)}`, 'END:VALARM');
      }
      if (loan.remindDaysBefore && loan.remindDaysBefore > 0) {
        alarms.push(
          'BEGIN:VALARM',
          `TRIGGER:-P${loan.remindDaysBefore}D`,
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeText(summary)}`,
          'END:VALARM',
        );
      }

      events.push(
        [
          'BEGIN:VEVENT',
          `UID:${loan.id}-${entry.date}@kredity`,
          `DTSTAMP:${stamp}`,
          `DTSTART:${localStamp(entry.date)}`,
          `SUMMARY:${escapeText(summary)}`,
          `DESCRIPTION:${escapeText(description)}`,
          ...alarms,
          'END:VEVENT',
        ]
          .map(fold)
          .join('\r\n'),
      );
    }
  }

  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Кредиты//RU', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].join(
    '\r\n',
  );
}

export function calendarEventCount(ics: string): number {
  return ics.split('BEGIN:VEVENT').length - 1;
}
