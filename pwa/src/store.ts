import { useSyncExternalStore } from 'react';

import { createId } from '../../src/id';
import type { EarlyRepayment, Loan, LoanDraft } from '@domain/types';
import { starterLoans } from './seed';

const KEY = 'loans.v5';

function isLoan(value: unknown): value is Loan {
  if (!value || typeof value !== 'object') return false;
  const loan = value as Partial<Loan>;
  return (
    typeof loan.id === 'string' &&
    typeof loan.name === 'string' &&
    typeof loan.principal === 'number' &&
    Array.isArray(loan.earlyRepayments) &&
    typeof loan.remindOnPaymentDay === 'boolean'
  );
}

function read(): Loan[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw == null) {
      const seed = starterLoans();
      localStorage.setItem(KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLoan);
  } catch {
    return [];
  }
}

let loans = read();
const listeners = new Set<() => void>();

function commit(next: Loan[]) {
  loans = next;
  localStorage.setItem(KEY, JSON.stringify(next));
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

export function parseBackup(raw: string): Loan[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const next = parsed.filter(isLoan);
    if (next.length !== parsed.length) return null;
    return next;
  } catch {
    return null;
  }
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
