import { buildSchedule } from './schedule';
import type { Loan, LoanForecast } from './types';

export interface LoanRow {
  loan: Loan;
  forecast: LoanForecast;
}

export interface UpcomingPayment {
  date: string;
  amount: number;
  parts: { loanId: string; name: string; amount: number }[];
}

export interface PortfolioSummary {
  balance: number;
  activeCount: number;
  next: UpcomingPayment | null;
  longest: { name: string; payoffDate: string; monthsLeft: number } | null;
}

export function sortLoans(loans: Loan[], today: string): LoanRow[] {
  const rows = loans.map((loan) => ({ loan, forecast: buildSchedule(loan, today) }));
  rows.sort((a, b) => {
    if (a.forecast.closed !== b.forecast.closed) return a.forecast.closed ? 1 : -1;
    const aDate = a.forecast.nextPayment?.date ?? '9999-99-99';
    const bDate = b.forecast.nextPayment?.date ?? '9999-99-99';
    if (aDate !== bDate) return aDate < bDate ? -1 : 1;
    return a.loan.name.localeCompare(b.loan.name, 'ru');
  });
  return rows;
}

export function summarize(rows: LoanRow[]): PortfolioSummary {
  const active = rows.filter((row) => !row.forecast.closed);
  const balance = active.reduce((sum, row) => sum + row.forecast.balance, 0);
  const withNext = active.filter((row) => row.forecast.nextPayment);
  const nextDate = withNext.reduce<string | null>((soonest, row) => {
    const date = row.forecast.nextPayment?.date;
    if (!date) return soonest;
    if (!soonest || date < soonest) return date;
    return soonest;
  }, null);

  const next = nextDate
    ? {
        date: nextDate,
        parts: withNext
          .filter((row) => row.forecast.nextPayment?.date === nextDate)
          .map((row) => ({
            loanId: row.loan.id,
            name: row.loan.name,
            amount: row.forecast.nextPayment?.amount ?? 0,
          })),
        amount: 0,
      }
    : null;

  if (next) next.amount = next.parts.reduce((sum, part) => sum + part.amount, 0);

  const longest = active.reduce<PortfolioSummary['longest']>((best, row) => {
    if (!row.forecast.payoffDate) return best;
    if (!best || row.forecast.monthsLeft > best.monthsLeft) {
      return { name: row.loan.name, payoffDate: row.forecast.payoffDate, monthsLeft: row.forecast.monthsLeft };
    }
    return best;
  }, null);

  return { balance, activeCount: active.length, next, longest };
}
