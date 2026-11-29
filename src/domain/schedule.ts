import { firstPaymentDate, isISODate, parseISODate, paymentDateByIndex, toISODate } from './dates';
import type { EarlyRepayment, EarlyStrategy, LoanForecast, LoanTerms, ScheduleEntry } from './types';

const MAX_EXTRA_MONTHS = 36;

function rubToKopeks(rub: number): number {
  return Math.round(rub * 100);
}

function kopeksToRub(kopeks: number): number {
  return kopeks / 100;
}

function interestKopeks(balanceKopeks: number, monthlyRate: number): number {
  return Math.round(balanceKopeks * monthlyRate);
}

function annuityKopeks(balanceKopeks: number, monthlyRate: number, months: number): number {
  if (balanceKopeks <= 0) return 0;
  if (months <= 1) return balanceKopeks + interestKopeks(balanceKopeks, monthlyRate);
  if (monthlyRate === 0) return Math.floor(balanceKopeks / months);
  const factor = Math.pow(1 + monthlyRate, months);
  return Math.round((balanceKopeks * monthlyRate * factor) / (factor - 1));
}

function emptyForecast(principal: number): LoanForecast {
  const balance = Math.max(0, principal);
  return {
    entries: [],
    balance,
    nextPayment: null,
    monthsLeft: 0,
    payoffDate: null,
    overpayment: 0,
    progress: principal <= 0 ? 1 : 0,
    closed: principal <= 0,
  };
}

/**
 * Monthly schedule. Interest for a period is remaining balance × annual rate / 12.
 * The first installment is the first payment day strictly after the issue date.
 * An early repayment before that day reduces the balance first. One on the payment
 * day is applied after the regular installment. "Reduce payment" keeps the remaining
 * term and recalculates the installment. "Reduce term" keeps the installment.
 */
export function buildSchedule(terms: LoanTerms, today: string): LoanForecast {
  const principalKopeks = rubToKopeks(terms.principal);
  if (!isISODate(terms.startDate) || !isISODate(today) || principalKopeks <= 0) {
    return emptyForecast(Number.isFinite(terms.principal) ? terms.principal : 0);
  }

  const termMonths = Math.max(1, Math.trunc(terms.termMonths) || 1);
  const paymentDay = Math.min(31, Math.max(1, Math.trunc(terms.paymentDay) || 1));
  const annualRate = Number.isFinite(terms.annualRatePercent) ? Math.max(0, terms.annualRatePercent) : 0;
  const monthlyRate = annualRate / 100 / 12;
  const graceMonths = Math.max(0, Math.min(termMonths - 1, Math.trunc(terms.interestOnlyMonths ?? 0)));
  const graceAnnual = Number.isFinite(terms.interestOnlyAnnualRatePercent)
    ? Math.max(0, terms.interestOnlyAnnualRatePercent ?? 0)
    : annualRate;
  const graceMonthly = graceAnnual / 100 / 12;
  const amortizingMonths = Math.max(1, termMonths - graceMonths);
  const first = terms.firstInstallment && isISODate(terms.firstInstallment)
    ? parseISODate(terms.firstInstallment)
    : firstPaymentDate(terms.startDate, paymentDay);

  const earlyQueue = terms.earlyRepayments
    .filter((item) => item.amount > 0 && isISODate(item.date) && item.date >= terms.startDate)
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  let balance = principalKopeks;
  let contractMonthsLeft = amortizingMonths;
  const fixedKopeks = terms.fixedInstallment != null && terms.fixedInstallment > 0
    ? rubToKopeks(terms.fixedInstallment)
    : null;
  let paymentKopeks = fixedKopeks ?? (terms.paymentKind === 'annuity' ? annuityKopeks(balance, monthlyRate, amortizingMonths) : 0);
  let principalSlice = terms.paymentKind === 'differentiated' ? Math.floor(balance / amortizingMonths) : 0;
  let earlyIndex = 0;
  const entries: ScheduleEntry[] = [];

  const recalculate = (strategy: EarlyStrategy) => {
    if (fixedKopeks != null) return;
    if (balance <= 0 || contractMonthsLeft <= 0) return;
    if (strategy === 'reduce_term') return;
    if (terms.paymentKind === 'annuity') {
      paymentKopeks = annuityKopeks(balance, monthlyRate, contractMonthsLeft);
      return;
    }
    principalSlice = Math.max(1, Math.floor(balance / contractMonthsLeft));
  };

  const takeEarly = (item: EarlyRepayment) => {
    const applied = Math.min(balance, rubToKopeks(item.amount));
    if (applied <= 0) return;
    balance -= applied;
    entries.push({
      id: `early-${item.id}`,
      date: item.date,
      type: 'early',
      amount: kopeksToRub(applied),
      interest: 0,
      principalPart: kopeksToRub(applied),
      balanceAfter: kopeksToRub(balance),
      strategy: item.strategy,
    });
    if (balance > 0) recalculate(item.strategy);
  };

  let installmentIndex = 0;
  let priorPrincipal = 0;
  const maxInstallments = fixedKopeks != null ? 600 : termMonths + MAX_EXTRA_MONTHS;

  while (balance > 0 && installmentIndex < maxInstallments) {
    const payDate = toISODate(paymentDateByIndex(first, installmentIndex, paymentDay));

    while (earlyIndex < earlyQueue.length && earlyQueue[earlyIndex].date < payDate) {
      takeEarly(earlyQueue[earlyIndex]);
      earlyIndex += 1;
    }

    if (balance <= 0) break;

    const inGrace = installmentIndex < graceMonths;
    const bridge = !inGrace && installmentIndex === graceMonths ? terms.firstAnnuity : undefined;
    let interest: number;
    let principalPart: number;
    if (inGrace) {
      interest = installmentIndex === 0 && terms.firstInterest != null
        ? rubToKopeks(terms.firstInterest)
        : interestKopeks(balance, graceMonthly);
      principalPart = 0;
    } else if (bridge) {
      interest = rubToKopeks(bridge.interest);
      principalPart = Math.min(balance, rubToKopeks(bridge.principal));
      balance -= principalPart;
      contractMonthsLeft -= 1;
    } else {
      const interestBase = balance + (terms.interestLagPayments ? priorPrincipal : 0);
      interest = installmentIndex === 0 && terms.firstInterest != null
        ? rubToKopeks(terms.firstInterest)
        : interestKopeks(interestBase, monthlyRate);
      if (fixedKopeks != null) {
        if (fixedKopeks >= balance + interest) {
          principalPart = balance;
          balance = 0;
        } else if (fixedKopeks > interest) {
          principalPart = fixedKopeks - interest;
          balance -= principalPart;
        } else {
          principalPart = 0;
          balance += interest - fixedKopeks;
        }
      } else if (contractMonthsLeft <= 1) {
        principalPart = balance;
        balance -= principalPart;
        contractMonthsLeft -= 1;
      } else if (terms.paymentKind === 'annuity') {
        principalPart = Math.min(balance, Math.max(0, paymentKopeks - interest));
        if (principalPart === 0) principalPart = balance;
        balance -= principalPart;
        contractMonthsLeft -= 1;
      } else {
        principalPart = Math.min(balance, Math.max(1, principalSlice));
        balance -= principalPart;
        contractMonthsLeft -= 1;
      }
      priorPrincipal = principalPart;
    }
    installmentIndex += 1;

    const charged = fixedKopeks != null
      ? Math.min(fixedKopeks, principalPart + interest)
      : principalPart + interest;
    entries.push({
      id: `installment-${installmentIndex}`,
      date: payDate,
      type: 'installment',
      amount: kopeksToRub(charged),
      interest: kopeksToRub(interest),
      principalPart: kopeksToRub(principalPart),
      balanceAfter: kopeksToRub(balance),
    });

    while (earlyIndex < earlyQueue.length && earlyQueue[earlyIndex].date === payDate) {
      takeEarly(earlyQueue[earlyIndex]);
      earlyIndex += 1;
    }

    if (fixedKopeks != null && installmentIndex >= 12 && fixedKopeks <= interestKopeks(balance, monthlyRate)) break;
  }

  if (balance > 0 && fixedKopeks == null) {
    const interest = interestKopeks(balance, monthlyRate);
    installmentIndex += 1;
    const payDate = toISODate(paymentDateByIndex(first, installmentIndex - 1, paymentDay));
    entries.push({
      id: `installment-${installmentIndex}`,
      date: payDate,
      type: 'installment',
      amount: kopeksToRub(balance + interest),
      interest: kopeksToRub(interest),
      principalPart: kopeksToRub(balance),
      balanceAfter: 0,
    });
    balance = 0;
  }

  const past = entries.filter((entry) => entry.date < today);
  const currentBalance = past.length > 0 ? past[past.length - 1].balanceAfter : kopeksToRub(principalKopeks);
  const next = entries.find((entry) => entry.type === 'installment' && entry.date >= today);
  const monthsLeft = entries.filter((entry) => entry.type === 'installment' && entry.date >= today).length;
  const overpayment = entries.reduce((sum, entry) => sum + entry.interest, 0);
  const paidPrincipal = Math.max(0, kopeksToRub(principalKopeks) - currentBalance);

  return {
    entries,
    balance: currentBalance,
    nextPayment: next
      ? {
          date: next.date,
          amount: next.amount,
          interest: next.interest,
          principalPart: next.principalPart,
        }
      : null,
    monthsLeft,
    payoffDate: balance <= 0 && entries.length > 0 ? entries[entries.length - 1].date : null,
    overpayment,
    progress: principalKopeks <= 0 ? 1 : Math.min(1, Math.max(0, paidPrincipal / kopeksToRub(principalKopeks))),
    closed: currentBalance <= 0,
  };
}
