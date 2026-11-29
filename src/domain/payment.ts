import { parseISODate, paymentDateByIndex, toISODate } from './dates';
import { buildSchedule } from './schedule';
import type { LoanForecast, LoanTerms } from './types';

const MAX_MONTHS = 720;

export interface LevelPayoff {
  payment: number;
  covers: boolean;
  months: number;
  payoffDate: string | null;
  interest: number;
  firstInterest: number;
}

export interface PaymentStory {
  dueDate: string;
  scheduled: number;
  required: number;
  paid: number;
  /** Paid minus the obligatory amount. */
  extra: number;
  /** Paid minus the installment the current schedule already expects. */
  aboveSchedule: number;
  plan: LoanForecast;
  after: LoanForecast;
  kept: LevelPayoff;
  minimum: LevelPayoff;
  /** Months and interest saved by paying `paid` every month instead of only the obligatory amount. */
  monthsSaved: number | null;
  moneySaved: number | null;
}

function rubToKopeks(rub: number): number {
  return Math.round(rub * 100);
}

function kopeksToRub(kopeks: number): number {
  return kopeks / 100;
}

/**
 * Pay the same amount every month from the current balance.
 * Interest is balance × annual rate / 12, rounded to a kopeck, same as the schedule.
 */
export function projectLevelPayment(
  balance: number,
  annualRatePercent: number,
  payment: number,
  firstDate: string,
  paymentDay: number,
): LevelPayoff {
  const start = rubToKopeks(balance);
  const paymentKopeks = rubToKopeks(payment);
  const monthlyRate = Math.max(0, annualRatePercent) / 100 / 12;
  const firstInterest = start > 0 ? Math.round(start * monthlyRate) : 0;
  const empty: LevelPayoff = {
    payment,
    covers: start <= 0,
    months: 0,
    payoffDate: start <= 0 ? firstDate : null,
    interest: 0,
    firstInterest: kopeksToRub(firstInterest),
  };
  if (start <= 0) return empty;
  if (paymentKopeks <= firstInterest) return { ...empty, covers: false };

  let remaining = start;
  let interestSum = 0;
  let months = 0;
  while (remaining > 0 && months < MAX_MONTHS) {
    const interest = Math.round(remaining * monthlyRate);
    const principal = paymentKopeks - interest;
    if (principal <= 0) return { ...empty, covers: false, interest: kopeksToRub(interestSum) };
    const applied = Math.min(remaining, principal);
    remaining -= applied;
    interestSum += interest;
    months += 1;
  }

  const closed = remaining <= 0;
  return {
    payment,
    covers: closed,
    months,
    payoffDate: closed ? toISODate(paymentDateByIndex(parseISODate(firstDate), months - 1, paymentDay)) : null,
    interest: kopeksToRub(interestSum),
    firstInterest: kopeksToRub(firstInterest),
  };
}

export function assessPayment(terms: LoanTerms, required: number, paid: number, today: string): PaymentStory | null {
  const plan = buildSchedule(terms, today);
  const due = plan.nextPayment;
  if (!due) return null;

  const extraKopeks = rubToKopeks(paid) - rubToKopeks(required);
  const aboveKopeks = rubToKopeks(paid) - rubToKopeks(due.amount);
  const aboveSchedule = aboveKopeks > 0 ? kopeksToRub(aboveKopeks) : 0;
  const after = aboveSchedule > 0
    ? buildSchedule(
        {
          ...terms,
          earlyRepayments: [
            ...terms.earlyRepayments.filter((item) => item.id !== `monthly-${due.date}`),
            { id: `monthly-${due.date}`, date: due.date, amount: aboveSchedule, strategy: 'reduce_term' },
          ],
        },
        today,
      )
    : plan;

  const kept = projectLevelPayment(plan.balance, terms.annualRatePercent, paid, due.date, terms.paymentDay);
  const minimum = projectLevelPayment(plan.balance, terms.annualRatePercent, required, due.date, terms.paymentDay);
  const comparable = kept.covers && minimum.covers;

  return {
    dueDate: due.date,
    scheduled: due.amount,
    required,
    paid,
    extra: extraKopeks > 0 ? kopeksToRub(extraKopeks) : 0,
    aboveSchedule,
    plan,
    after,
    kept,
    minimum,
    monthsSaved: comparable ? minimum.months - kept.months : null,
    moneySaved: comparable ? kopeksToRub(rubToKopeks(minimum.interest) - rubToKopeks(kept.interest)) : null,
  };
}
