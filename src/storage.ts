import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Loan } from '@/domain/types';

const STORAGE_KEY = 'loans.v1';

function isLoan(value: unknown): value is Loan {
  if (!value || typeof value !== 'object') return false;
  const loan = value as Partial<Loan>;
  return (
    typeof loan.id === 'string' &&
    typeof loan.name === 'string' &&
    typeof loan.principal === 'number' &&
    typeof loan.annualRatePercent === 'number' &&
    typeof loan.termMonths === 'number' &&
    typeof loan.startDate === 'string' &&
    typeof loan.paymentDay === 'number' &&
    (loan.paymentKind === 'annuity' || loan.paymentKind === 'differentiated') &&
    Array.isArray(loan.earlyRepayments) &&
    typeof loan.remindOnPaymentDay === 'boolean'
  );
}

export async function loadLoans(): Promise<Loan[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLoan);
  } catch {
    return [];
  }
}

export function parseLoansBackup(raw: string): Loan[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const loans = parsed.filter(isLoan);
    if (loans.length !== parsed.length) return null;
    return loans;
  } catch {
    return null;
  }
}

export async function saveLoans(loans: Loan[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(loans));
}
