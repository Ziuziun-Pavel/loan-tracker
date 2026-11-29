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
      earlyRepayments: [],
      payments: [],
      remindDaysBefore: 3,
      remindOnPaymentDay: true,
      note: 'В банке осталось 8 943,37 Br из 12 600. По договору на эту дату было бы 9 000 Br, платёж 391,20 Br. От фактического остатка платёж 30 ноября около 387,54 Br, закрытие по-прежнему 30 ноября 2028.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'apartment',
      name: 'Квартира',
      principal: 111161.7,
      originalPrincipal: 150000,
      annualRatePercent: 15.4,
      termMonths: 94,
      startDate: '2026-11-29',
      issuedOn: '2024-10-03',
      contractEnd: '2044-09-30',
      paymentDay: 31,
      paymentKind: 'annuity',
      firstInstallment: '2026-11-30',
      fixedInstallment: 1408.14,
      minimumPayment: 1408.14,
      earlyRepayments: [],
      payments: [],
      remindDaysBefore: 3,
      remindOnPaymentDay: true,
      note: 'Обязательный платёж 1 408,14 Br и больше не поднимается. Остаток основного долга 111 161,70 Br из 150 000. При ставке 15,40% проценты сейчас около 1 427 Br, поэтому этот платёж долг не уменьшает.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}
