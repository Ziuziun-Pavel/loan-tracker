import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { createId } from '@/id';
import {
  ensureNotificationPermission,
  getNotificationPermission,
  syncNotifications,
} from '@/notifications';
import { loadLoans, saveLoans } from '@/storage';
import type { EarlyRepayment, Loan, LoanDraft } from '@/domain/types';

interface LoansContextValue {
  loans: Loan[];
  ready: boolean;
  notificationsAllowed: boolean | null;
  addLoan: (draft: LoanDraft) => Promise<string>;
  updateLoan: (loan: Loan) => Promise<void>;
  deleteLoan: (id: string) => Promise<void>;
  addEarlyRepayment: (loanId: string, repayment: EarlyRepayment) => Promise<void>;
  deleteEarlyRepayment: (loanId: string, repaymentId: string) => Promise<void>;
  replaceLoans: (next: Loan[]) => Promise<void>;
}

const LoansContext = createContext<LoansContextValue | null>(null);

function wantsReminders(loans: Loan[]): boolean {
  return loans.some((loan) => loan.remindOnPaymentDay || (loan.remindDaysBefore ?? 0) > 0);
}

export function LoansProvider({ children }: { children: ReactNode }) {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [ready, setReady] = useState(false);
  const [notificationsAllowed, setNotificationsAllowed] = useState<boolean | null>(null);

  const persist = useCallback(async (next: Loan[]) => {
    setLoans(next);
    await saveLoans(next);
  }, []);

  const refreshNotifications = useCallback(async (next: Loan[], ask: boolean) => {
    if (!wantsReminders(next)) {
      setNotificationsAllowed(await getNotificationPermission());
      await syncNotifications(next);
      return;
    }
    const allowed = ask ? await ensureNotificationPermission() : await getNotificationPermission();
    setNotificationsAllowed(allowed);
    await syncNotifications(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadLoans()
      .then((stored) => {
        if (cancelled) return;
        setLoans(stored);
        setReady(true);
        void refreshNotifications(stored, false);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshNotifications]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && ready) void refreshNotifications(loans, false);
    });
    return () => subscription.remove();
  }, [loans, ready, refreshNotifications]);

  const addLoan = useCallback(
    async (draft: LoanDraft) => {
      const now = new Date().toISOString();
      const loan: Loan = { ...draft, id: createId(), earlyRepayments: [], createdAt: now, updatedAt: now };
      const next = [loan, ...loans];
      await persist(next);
      await refreshNotifications(next, true);
      return loan.id;
    },
    [loans, persist, refreshNotifications],
  );

  const updateLoan = useCallback(
    async (loan: Loan) => {
      const next = loans.map((item) =>
        item.id === loan.id ? { ...loan, updatedAt: new Date().toISOString() } : item,
      );
      await persist(next);
      await refreshNotifications(next, true);
    },
    [loans, persist, refreshNotifications],
  );

  const deleteLoan = useCallback(
    async (id: string) => {
      const next = loans.filter((loan) => loan.id !== id);
      await persist(next);
      await refreshNotifications(next, false);
    },
    [loans, persist, refreshNotifications],
  );

  const addEarlyRepayment = useCallback(
    async (loanId: string, repayment: EarlyRepayment) => {
      const next = loans.map((loan) =>
        loan.id === loanId
          ? {
              ...loan,
              earlyRepayments: [...loan.earlyRepayments, repayment],
              updatedAt: new Date().toISOString(),
            }
          : loan,
      );
      await persist(next);
      await refreshNotifications(next, false);
    },
    [loans, persist, refreshNotifications],
  );

  const deleteEarlyRepayment = useCallback(
    async (loanId: string, repaymentId: string) => {
      const next = loans.map((loan) =>
        loan.id === loanId
          ? {
              ...loan,
              earlyRepayments: loan.earlyRepayments.filter((item) => item.id !== repaymentId),
              updatedAt: new Date().toISOString(),
            }
          : loan,
      );
      await persist(next);
      await refreshNotifications(next, false);
    },
    [loans, persist, refreshNotifications],
  );

  const replaceLoans = useCallback(
    async (next: Loan[]) => {
      await persist(next);
      await refreshNotifications(next, false);
    },
    [persist, refreshNotifications],
  );

  const value = useMemo(
    () => ({
      loans,
      ready,
      notificationsAllowed,
      addLoan,
      updateLoan,
      deleteLoan,
      addEarlyRepayment,
      deleteEarlyRepayment,
      replaceLoans,
    }),
    [
      loans,
      ready,
      notificationsAllowed,
      addLoan,
      updateLoan,
      deleteLoan,
      addEarlyRepayment,
      deleteEarlyRepayment,
      replaceLoans,
    ],
  );

  return <LoansContext.Provider value={value}>{children}</LoansContext.Provider>;
}

export function useLoans(): LoansContextValue {
  const value = useContext(LoansContext);
  if (!value) throw new Error('useLoans must be used inside LoansProvider');
  return value;
}
