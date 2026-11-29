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
      termMonths: 29,
      startDate: '2026-11-29',
      issuedOn: '2025-12-17',
      contractEnd: '2028-11-30',
      paymentDay: 31,
      paymentKind: 'differentiated',
      earlyRepayments: [],
      remindDaysBefore: 3,
      remindOnPaymentDay: true,
      bankNextPayment: 334.43,
      note: 'Договор на 12 600 Br под 4% с 17 декабря 2025 до 30 ноября 2028. Раньше платили около 400 Br в месяц. Банк ждёт 334,43 Br до 30 ноября, этот платёж ещё не внесён.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'apartment',
      name: 'Квартира',
      principal: 111161.7,
      annualRatePercent: 15.15,
      termMonths: 454,
      startDate: '2026-11-30',
      issuedOn: '2024-10-03',
      contractEnd: '2044-09-30',
      paymentDay: 31,
      paymentKind: 'annuity',
      earlyRepayments: [],
      remindDaysBefore: 3,
      remindOnPaymentDay: true,
      bankNextPayment: 1408.14,
      note: 'Минимальный платёж 1 408,14 Br уже включает проценты. Остаток 111 161,70 Br — после всех внесённых платежей, в том числе досрочных. Из минимума около 1 403 Br уходит в проценты и около 5 Br в долг, поэтому если платить только его, кредит закроется в сентябре 2064. По договору срок был до сентября 2044. В ноябре заплатили 1 800 Br, это больше минимума.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}
