import type { Loan } from '@domain/types';

const now = '2026-11-29T00:00:00.000Z';

/** Figures Pavel gave from the bank on 29 Nov 2026. Schedules start from those balances. */
export function starterLoans(): Loan[] {
  return [
    {
      id: 'kitchen',
      name: 'Кухня',
      principal: 12600,
      annualRatePercent: 4,
      termMonths: 35,
      startDate: '2025-12-17',
      issuedOn: '2025-12-17',
      contractEnd: '2028-11-30',
      paymentDay: 31,
      paymentKind: 'differentiated',
      firstInstallment: '2026-01-31',
      firstInterest: 18.2,
      interestLagPayments: 1,
      earlyRepayments: [],
      remindDaysBefore: 3,
      remindOnPaymentDay: true,
      note: 'Кредит «На родные товары» от 17 декабря 2025: 12 600 Br под 4% до 30 ноября 2028. Основной долг по 360 Br с 31 января 2026. Первый процент 18,20 Br, дальше за полный месяц.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'apartment',
      name: 'Квартира',
      principal: 150000,
      annualRatePercent: 15.4,
      termMonths: 239,
      startDate: '2024-10-03',
      issuedOn: '2024-10-03',
      contractEnd: '2044-09-30',
      paymentDay: 31,
      paymentKind: 'annuity',
      firstInstallment: '2024-11-30',
      interestOnlyMonths: 12,
      interestOnlyAnnualRatePercent: 6,
      firstInterest: 675,
      firstAnnuity: { interest: 1807.5, principal: 137.13 },
      earlyRepayments: [],
      remindDaysBefore: 3,
      remindOnPaymentDay: true,
      note: 'Договор от 3 октября 2024 на 150 000 Br, ставка 15,40%. Первый год только проценты, затем аннуитет 2 037,73 Br до 30 сентября 2044. Отдельного списка платежей нет: платили примерно по 1 500 или по 2 000 Br, поэтому реальный остаток по этой бумаге не сходится.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}
