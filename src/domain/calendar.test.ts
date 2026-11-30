import assert from 'node:assert/strict';

import { buildPaymentsCalendar, calendarEventCount } from './calendar.ts';
import type { Loan } from './types.ts';

const loan: Loan = {
  id: 'flat',
  name: 'Квартира',
  principal: 120_000,
  annualRatePercent: 0,
  termMonths: 12,
  startDate: '2026-01-01',
  paymentDay: 15,
  paymentKind: 'annuity',
  earlyRepayments: [],
  remindDaysBefore: 3,
  remindOnPaymentDay: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const ics = buildPaymentsCalendar([loan], '2026-01-01', new Date('2026-01-01T00:00:00.000Z'));

assert.equal(calendarEventCount(ics), 12);
assert.ok(ics.includes('DTSTART:20260115T100000'));
assert.ok(ics.includes('TRIGGER:-P3D'));
assert.ok(ics.includes('Квартира'));

const later = buildPaymentsCalendar([loan], '2026-06-01', new Date('2026-06-01T00:00:00.000Z'));
assert.ok(calendarEventCount(later) < 12);
assert.ok(!later.includes('DTSTART:20260115T100000'));

console.log('calendar tests passed');
const quoted = { ...loan, firstInstallment: '2026-01-20', bankNextPayment: 334.43 };
const quotedIcs = buildPaymentsCalendar([quoted], '2026-01-01');
assert.ok(quotedIcs.includes('DTSTART:20260120T100000'));
assert.ok(quotedIcs.includes('SUMMARY:Квартира: 334\\,43 Br'));
assert.ok(!quotedIcs.includes('₽'));
assert.ok(!buildPaymentsCalendar([quoted], '2026-02-01').includes('334\\,43 Br'));
