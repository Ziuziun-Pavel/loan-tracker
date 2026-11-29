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
      termMonths: 214,
      startDate: '2026-11-30',
      issuedOn: '2024-10-03',
      contractEnd: '2044-09-30',
      paymentDay: 31,
      paymentKind: 'differentiated',
      earlyRepayments: [],
      remindDaysBefore: 3,
      remindOnPaymentDay: true,
      bankNextPayment: 1408.14,
      note: 'Договор на 20 лет: с 3 октября 2024 до 30 сентября 2044. Первый год ставка была льготной. В ноябре заплатили 1 800 Br. День платежа в договоре не указан — стоит последний день месяца, как у кухни.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}
