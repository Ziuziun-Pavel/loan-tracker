import type { Loan } from '@domain/types';
import { starterLoans } from './seed';

export const STORAGE_KEY = 'loan-tracker.loans';

export function parseBackup(raw: string): Loan[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.every((loan) => loan && typeof loan.id === 'string' &&
      typeof loan.name === 'string' && typeof loan.principal === 'number' &&
      Array.isArray(loan.earlyRepayments) && typeof loan.remindOnPaymentDay === 'boolean') ? parsed : null;
  } catch {
    return null;
  }
}

function isStarter(loan: Loan) {
  return (loan.id === 'kitchen' || loan.id === 'apartment') &&
    loan.createdAt === '2026-11-29T00:00:00.000Z' && loan.createdAt === loan.updatedAt &&
    !loan.payments?.length && !loan.earlyRepayments.length;
}

function mergeVersions(older: Loan[], newer: Loan[]): Loan[] {
  if (newer.length === 0) return [];
  const freshInstall = newer.length === 2 && newer.every(isStarter);
  const result = new Map(newer.map((loan) => [loan.id, loan]));
  if (freshInstall) {
    // A release re-seeded the whole browser. Respect the previous user's deletions.
    for (const id of result.keys()) {
      if (!older.some((loan) => loan.id === id)) result.delete(id);
    }
  }
  for (const previous of older) {
    if (isStarter(previous)) continue;
    const current = result.get(previous.id);
    if (!current || isStarter(current)) {
      result.set(previous.id, previous);
      continue;
    }
    const payments = new Map([...(previous.payments ?? []), ...(current.payments ?? [])]
      .map((payment) => [payment.date, payment]));
    const early = new Map([...previous.earlyRepayments, ...current.earlyRepayments].map((item) => [item.id, item]));
    result.set(current.id, { ...current, payments: [...payments.values()], earlyRepayments: [...early.values()] });
  }
  return [...result.values()];
}

export function loadStoredLoans(storage: Storage): Loan[] {
  const read = (raw: string) => {
    const loans = parseBackup(raw);
    if (!loans) throw new Error('Не удалось прочитать сохранённые кредиты.');
    return loans;
  };
  const current = storage.getItem(STORAGE_KEY);
  if (current !== null) return read(current);

  let migrated: Loan[] | undefined;
  for (let version = 1; version <= 10; version++) {
    const raw = storage.getItem(`loans.v${version}`);
    if (raw === null) continue;
    const snapshot = read(raw);
    migrated = migrated === undefined ? snapshot : mergeVersions(migrated, snapshot);
  }
  const loans = migrated ?? starterLoans();
  // One atomic write. The old keys remain available if storage is full or migration is interrupted.
  storage.setItem(STORAGE_KEY, JSON.stringify(loans));
  return loans;
}
