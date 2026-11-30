import assert from 'node:assert/strict';

import { firstPaymentDate, toISODate } from './dates.ts';
import { buildSchedule } from './schedule.ts';
import type { LoanTerms } from './types.ts';

function terms(overrides: Partial<LoanTerms> = {}): LoanTerms {
  return {
    principal: 1_000_000,
    annualRatePercent: 12,
    termMonths: 12,
    startDate: '2026-01-01',
    paymentDay: 15,
    paymentKind: 'annuity',
    earlyRepayments: [],
    ...overrides,
  };
}

function principalKopeks(loan: LoanTerms, today: string): number {
  return buildSchedule(loan, today).entries.reduce(
    (sum, entry) => sum + Math.round(entry.principalPart * 100),
    0,
  );
}

const annuity = buildSchedule(terms(), '2026-01-01');
const installments = annuity.entries.filter((entry) => entry.type === 'installment');

assert.equal(installments.length, 12);
assert.equal(installments[0]?.date, '2026-01-15');
assert.equal(installments[0]?.interest, 10_000);
assert.ok(installments[0] && installments[0].amount > 88_800 && installments[0].amount < 88_900);
assert.equal(installments[11]?.balanceAfter, 0);
assert.equal(principalKopeks(terms(), '2026-01-01'), 100_000_000);
assert.equal(annuity.monthsLeft, 12);
assert.equal(annuity.closed, false);
assert.ok(annuity.overpayment > 50_000);

const zero = buildSchedule(
  terms({ principal: 120_000, annualRatePercent: 0, termMonths: 12 }),
  '2026-01-01',
);
assert.equal(zero.entries.length, 12);
assert.equal(zero.entries[0]?.amount, 10_000);
assert.equal(zero.overpayment, 0);
assert.equal(zero.entries[11]?.balanceAfter, 0);

const differentiated = buildSchedule(terms({ paymentKind: 'differentiated' }), '2026-01-01');
const diffRows = differentiated.entries.filter((entry) => entry.type === 'installment');
assert.equal(diffRows.length, 12);
assert.ok(diffRows[0] && diffRows[11] && diffRows[0].amount > diffRows[11].amount);
assert.equal(principalKopeks(terms({ paymentKind: 'differentiated' }), '2026-01-01'), 100_000_000);
assert.equal(diffRows[11]?.balanceAfter, 0);

const midway = buildSchedule(terms({ startDate: '2024-01-01' }), '2024-03-01');
assert.equal(midway.nextPayment?.date, '2024-03-15');
assert.equal(midway.monthsLeft, 10);
assert.ok(midway.balance < 1_000_000);

const closed = buildSchedule(terms({ startDate: '2024-01-01' }), '2026-01-01');
assert.equal(closed.closed, true);
assert.equal(closed.balance, 0);
assert.equal(closed.monthsLeft, 0);

const reducePayment = buildSchedule(
  terms({
    principal: 120_000,
    annualRatePercent: 0,
    earlyRepayments: [{ id: 'e1', date: '2026-01-15', amount: 20_000, strategy: 'reduce_payment' }],
  }),
  '2026-01-01',
);
const reducePaymentRows = reducePayment.entries.filter((entry) => entry.type === 'installment');
assert.equal(reducePaymentRows.length, 12);
assert.equal(reducePayment.entries.some((entry) => entry.id === 'early-e1'), true);
assert.ok(reducePaymentRows[1] && reducePaymentRows[1].amount < 10_000);
assert.equal(principalKopeks(terms({
  principal: 120_000,
  annualRatePercent: 0,
  earlyRepayments: [{ id: 'e1', date: '2026-01-15', amount: 20_000, strategy: 'reduce_payment' }],
}), '2026-01-01'), 12_000_000);

const reduceTerm = buildSchedule(
  terms({
    principal: 120_000,
    annualRatePercent: 0,
    earlyRepayments: [{ id: 'e1', date: '2026-01-15', amount: 20_000, strategy: 'reduce_term' }],
  }),
  '2026-01-01',
);
assert.equal(reduceTerm.entries.filter((entry) => entry.type === 'installment').length, 10);
assert.equal(reduceTerm.entries.filter((entry) => entry.type === 'installment')[1]?.amount, 10_000);

const beforeInterest = buildSchedule(terms(), '2026-01-01');
const afterInterest = buildSchedule(
  terms({
    earlyRepayments: [{ id: 'e1', date: '2026-01-15', amount: 100_000, strategy: 'reduce_term' }],
  }),
  '2026-01-01',
);
assert.ok(afterInterest.overpayment < beforeInterest.overpayment);
assert.ok(afterInterest.monthsLeft < beforeInterest.monthsLeft);

assert.equal(toISODate(firstPaymentDate('2026-01-31', 31)), '2026-02-28');
assert.equal(toISODate(firstPaymentDate('2026-01-10', 15)), '2026-01-15');
assert.equal(toISODate(firstPaymentDate('2026-01-20', 15)), '2026-02-15');

const earlyBefore = buildSchedule(
  terms({
    principal: 100_000,
    annualRatePercent: 0,
    termMonths: 10,
    earlyRepayments: [{ id: 'e1', date: '2026-01-05', amount: 10_000, strategy: 'reduce_payment' }],
  }),
  '2026-01-01',
);
assert.equal(earlyBefore.entries[0]?.type, 'early');
assert.equal(earlyBefore.entries[0]?.date, '2026-01-05');
assert.equal(principalKopeks(terms({
  principal: 100_000,
  annualRatePercent: 0,
  termMonths: 10,
  earlyRepayments: [{ id: 'e1', date: '2026-01-05', amount: 10_000, strategy: 'reduce_payment' }],
}), '2026-01-01'), 10_000_000);

const apartment = buildSchedule(
  terms({
    principal: 150_000,
    annualRatePercent: 15.4,
    termMonths: 239,
    startDate: '2024-10-03',
    paymentDay: 31,
    firstInstallment: '2024-11-30',
    interestOnlyMonths: 12,
    interestOnlyAnnualRatePercent: 6,
    firstInterest: 675,
    firstAnnuity: { interest: 1807.5, principal: 137.13 },
  }),
  '2026-11-29',
);
assert.equal(apartment.entries[0]?.date, '2024-11-30');
assert.equal(apartment.entries[0]?.amount, 675);
assert.equal(apartment.entries[12]?.date, '2025-11-30');
assert.equal(apartment.entries[12]?.amount, 1944.63);
assert.equal(apartment.nextPayment?.date, '2026-11-30');
assert.equal(apartment.nextPayment?.amount, 2037.73);
assert.equal(apartment.payoffDate, '2044-09-30');

const kitchen = buildSchedule(
  terms({
    principal: 12_600,
    annualRatePercent: 4,
    termMonths: 35,
    startDate: '2025-12-17',
    paymentDay: 31,
    paymentKind: 'differentiated',
    firstInstallment: '2026-01-31',
    firstInterest: 18.2,
    interestLagPayments: 1,
  }),
  '2026-11-29',
);
assert.equal(kitchen.entries[0]?.date, '2026-01-31');
assert.equal(kitchen.entries[0]?.amount, 378.2);
assert.equal(kitchen.entries[1]?.interest, 42);
assert.equal(kitchen.entries[1]?.principalPart, 360);
assert.equal(kitchen.nextPayment?.date, '2026-11-30');
assert.equal(kitchen.nextPayment?.amount, 391.2);
assert.equal(kitchen.balance, 9000);
assert.equal(kitchen.payoffDate, '2028-11-30');

const kitchenNow = buildSchedule(
  terms({
    principal: 8943.37,
    annualRatePercent: 4,
    termMonths: 25,
    startDate: '2026-11-29',
    paymentDay: 31,
    paymentKind: 'differentiated',
    firstInstallment: '2026-11-30',
    fixedInstallment: 334.43,
  }),
  '2026-11-29',
);
assert.equal(kitchenNow.nextPayment?.amount, 334.43);
assert.equal(kitchenNow.nextPayment?.date, '2026-11-30');
assert.equal(kitchenNow.payoffDate, '2029-03-31');

const apartmentNow = buildSchedule(
  terms({
    principal: 111161.7,
    annualRatePercent: 15.4,
    termMonths: 94,
    startDate: '2026-11-29',
    paymentDay: 31,
    paymentKind: 'annuity',
    firstInstallment: '2026-11-30',
    fixedInstallment: 1408.14,
  }),
  '2026-11-29',
);
assert.equal(apartmentNow.nextPayment?.date, '2026-11-30');
assert.equal(apartmentNow.nextPayment?.amount, 1408.14);
assert.ok((apartmentNow.nextPayment?.interest ?? 0) > 1408.14);
assert.equal(apartmentNow.payoffDate, null);
assert.ok(apartmentNow.entries[0].balanceAfter > 111161.7);
assert.ok(apartmentNow.entries.every((entry) => entry.type !== 'installment' || entry.amount <= 1408.14));

const account = terms({ principal: 1000, annualRatePercent: 0, termMonths: 2, firstInstallment: '2026-01-20' });
const transfer = { id: 'monthly-2026-01-20', date: '2026-01-20', required: 200, paid: 200 };
assert.equal(buildSchedule(account, '2026-01-20').nextPayment?.date, '2026-01-20');
const partial = { ...account, payments: [transfer] };
assert.equal(buildSchedule(partial, '2026-01-20').balance, 800);
assert.equal(buildSchedule(partial, '2026-01-21').balance, 800);
assert.equal(buildSchedule(partial, '2026-01-20').nextPayment?.date, '2026-02-15');
assert.equal(buildSchedule({ ...partial, payments: [{ ...transfer, paidOn: '2026-01-18' }] }, '2026-01-18').balance, 800);
const legacyExtra = { id: transfer.id, date: transfer.date, amount: 100, strategy: 'reduce_term' as const };
const legacy = { ...account, payments: [{ ...transfer, paid: 600 }], earlyRepayments: [legacyExtra] };
assert.equal(buildSchedule(legacy, transfer.date).balance, 400);
const smallPayment = { ...account, annualRatePercent: 12, payments: [{ ...transfer, paid: 5 }] };
assert.equal(buildSchedule(smallPayment, transfer.date).balance, 1005);
for (const day of ['2026-01-07', transfer.date]) {
  const repaid = { ...account, earlyRepayments: [{ ...legacyExtra, id: 'payoff', date: day, amount: 1000 }] };
  const atPayoff = buildSchedule(repaid, day);
  assert.equal(atPayoff.balance, 0);
  assert.equal(atPayoff.closed, true);
  assert.equal(atPayoff.nextPayment, null);
}
console.log('schedule tests passed');
