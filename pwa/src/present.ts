import { formatMonths } from '@domain/format';
import { bankAmountOn, buildSchedule, isUpcoming } from '@domain/schedule';
import type { Loan, LoanForecast } from '@domain/types';

export function termCaption(forecast: LoanForecast): string {
  if (forecast.closed) return 'Закрыт';
  if (!forecast.payoffDate) return 'Долг при этом платеже растёт';
  return `Ещё ${formatMonths(forecast.monthsLeft)}`;
}

export interface LoanView {
  loan: Loan;
  forecast: LoanForecast;
  balance: number;
  nextAmount: number | null;
  nextDate: string | null;
  calculatedNext: number | null;
  origin: number;
  paid: number;
  progress: number;
}

export function presentLoan(loan: Loan, today: string): LoanView {
  const forecast = buildSchedule(loan, today);
  const origin = loan.originalPrincipal ?? loan.principal;
  const balance = forecast.balance;
  const paid = Math.max(0, origin - balance);
  return {
    loan,
    forecast,
    balance,
    nextAmount: forecast.nextPayment ? bankAmountOn(loan, forecast.nextPayment.date) ?? forecast.nextPayment.amount : null,
    nextDate: forecast.nextPayment?.date ?? null,
    calculatedNext: forecast.nextPayment?.amount ?? null,
    origin,
    paid,
    progress: origin <= 0 ? 1 : Math.min(1, paid / origin),
  };
}

export function balanceSeries(view: LoanView, today: string): number[] {
  const future = view.forecast.entries.filter((entry) => entry.type === 'installment' && isUpcoming(entry, today));
  const points = [view.balance, ...future.map((entry) => entry.balanceAfter)];
  if (points.length <= 28) return points;
  const step = Math.ceil(points.length / 28);
  return points.filter((_, index) => index % step === 0 || index === points.length - 1);
}

export function paymentMix(view: LoanView, today: string) {
  return view.forecast.entries
    .filter((entry) => entry.type === 'installment' && isUpcoming(entry, today))
    .slice(0, 8)
    .map((entry) => ({
      label: new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(new Date(`${entry.date}T00:00:00`)).replace('.', ''),
      interest: entry.interest,
      principal: entry.principalPart,
    }));
}

export function loanColor(id: string): string {
  if (id === 'kitchen') return '#e07a2f';
  if (id === 'apartment') return '#0c7a62';
  return '#3d6b8a';
}
