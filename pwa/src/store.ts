import { useSyncExternalStore } from 'react';

import { createId } from '../../src/id';
import { buildSchedule } from '@domain/schedule';
import type { EarlyRepayment, Loan, LoanDraft } from '@domain/types';
import { loadStoredLoans, parseBackup, STORAGE_KEY } from './storage';
export { parseBackup } from './storage';

let loans: Loan[] = [];
export let storageError = '';
try {
  loans = loadStoredLoans(localStorage);
} catch {
  storageError = 'Не удалось открыть хранилище кредитов. Проверьте свободное место и доступ к данным сайта, затем обновите страницу.';
}
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.storageArea !== localStorage || event.key !== STORAGE_KEY || event.newValue === null) return;
    const stored = parseBackup(event.newValue);
    if (!stored) return;
    loans = stored;
    listeners.forEach((listener) => listener());
  });
}

function commit(next: Loan[]) {
  if (storageError) throw new Error(storageError);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  loans = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return loans;
}

export function useLoans(): Loan[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}

export function addLoan(draft: LoanDraft): string {
  const now = new Date().toISOString();
  const loan: Loan = { ...draft, id: createId(), earlyRepayments: [], createdAt: now, updatedAt: now };
  commit([loan, ...loans]);
  return loan.id;
}

export function updateLoan(loan: Loan) {
  commit(loans.map((item) => (item.id === loan.id ? { ...loan, updatedAt: new Date().toISOString() } : item)));
}

export function deleteLoan(id: string) {
  commit(loans.filter((loan) => loan.id !== id));
}

export function replaceLoans(next: Loan[]) {
  commit(next);
}

export function addEarly(loanId: string, repayment: EarlyRepayment) {
  commit(
    loans.map((loan) =>
      loan.id === loanId
        ? { ...loan, earlyRepayments: [...loan.earlyRepayments, repayment], updatedAt: new Date().toISOString() }
        : loan,
    ),
  );
}

export function recordPayment(
  loanId: string,
  input: { date: string; required: number; paid: number },
  today: string,
) {
  commit(
    loans.map((loan) => {
      if (loan.id !== loanId) return loan;
      const id = `monthly-${input.date}`;
      const earlyRepayments = loan.earlyRepayments.filter((item) => item.id !== id);
      const previous = loan.payments?.find((item) => item.date === input.date);
      const otherPayments = (loan.payments ?? []).filter((item) => item.date !== input.date);
      const base = { ...loan, earlyRepayments, payments: otherPayments };
      const scheduled = buildSchedule(base, input.date).nextPayment?.amount ?? input.required;
      const paidOn = previous ? previous.paidOn ?? previous.date : today;
      const payments = [...otherPayments, { ...input, id, paidOn }];
      const minimumPayment = Math.abs(input.required - scheduled) >= 1 ? input.required : undefined;
      return {
        ...loan,
        payments,
        earlyRepayments,
        minimumPayment,
        updatedAt: new Date().toISOString(),
      };
    }),
  );
}

export function deletePayment(loanId: string, paymentId: string) {
  commit(
    loans.map((loan) =>
      loan.id === loanId
        ? {
            ...loan,
            payments: (loan.payments ?? []).filter((item) => item.id !== paymentId),
            earlyRepayments: loan.earlyRepayments.filter((item) => item.id !== paymentId),
            updatedAt: new Date().toISOString(),
          }
        : loan,
    ),
  );
}

export function deleteEarly(loanId: string, repaymentId: string) {
  commit(
    loans.map((loan) =>
      loan.id === loanId
        ? {
            ...loan,
            earlyRepayments: loan.earlyRepayments.filter((item) => item.id !== repaymentId),
            updatedAt: new Date().toISOString(),
          }
        : loan,
    ),
  );
}
