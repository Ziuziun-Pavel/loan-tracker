import type { Loan } from '@domain/types';

const now = '2026-11-29T00:00:00.000Z';

/** Figures Pavel gave from the bank on 29 Nov 2026. Schedules start from those balances. */
export function starterLoans(): Loan[] {
  return [
    {
      id: 'kitchen',
      name: 'Кухня',
      principal: 8943.37,
      originalPrincipal: 12600,
      annualRatePercent: 4,
      termMonths: 25,
      startDate: '2026-11-29',
      issuedOn: '2025-12-17',
      contractEnd: '2028-11-30',
      paymentDay: 31,
      paymentKind: 'differentiated',
      firstInstallment: '2026-11-30',
      minimumPayment: 334.43,
      bankNextPayment: 334.43,
      bankNextPaymentDate: '2026-11-30',
      earlyRepayments: [],
      payments: [],
      remindDaysBefore: 3,
      remindOnPaymentDay: true,
      note: 'Платёж 30 ноября 334,43 Br ещё не внесён. Договор с 17 декабря 2025 до 30 ноября 2028. Остаток 8 943,37 Br из 12 600.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'apartment',
      name: 'Квартира',
      principal: 111161.7,
      originalPrincipal: 150000,
      annualRatePercent: 15.4,
      termMonths: 214,
      startDate: '2026-11-29',
      issuedOn: '2024-10-03',
      contractEnd: '2044-09-30',
      paymentDay: 31,
      paymentKind: 'annuity',
      firstInstallment: '2026-12-31',
      minimumPayment: 1408.14,
      bankNextPayment: 1408.14,
      bankNextPaymentDate: '2026-12-31',
      earlyRepayments: [],
      payments: [],
      remindDaysBefore: 3,
      remindOnPaymentDay: true,
      note: 'Ноябрь уже оплачен, 1 800 Br. Следующий платёж 31 декабря — 1 408,14 Br. Договор с 3 октября 2024 до 30 сентября 2044, это 20 лет. Остаток основного долга 111 161,70 Br из 150 000.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}
