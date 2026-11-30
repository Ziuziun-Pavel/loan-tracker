export type PaymentKind = 'annuity' | 'differentiated';

export type EarlyStrategy = 'reduce_payment' | 'reduce_term';

export interface EarlyRepayment {
  id: string;
  date: string;
  amount: number;
  strategy: EarlyStrategy;
}

/** One month: the required installment and the amount that actually left the account. */
export interface MonthlyPayment {
  id: string;
  date: string;
  /** Actual transfer date. Older records only have the contractual due date. */
  paidOn?: string;
  required: number;
  paid: number;
}

export interface LoanTerms {
  /** Bank balances confirmed between installments, in the order they were saved. */
  balanceCorrections?: BalanceCorrection[];
  principal: number;
  annualRatePercent: number;
  termMonths: number;
  startDate: string;
  paymentDay: number;
  paymentKind: PaymentKind;
  earlyRepayments: EarlyRepayment[];
  payments?: MonthlyPayment[];
  /** One bank quote for a specific due date, independent of the regular installment. */
  bankNextPayment?: number;
  bankNextPaymentDate?: string;
  /** Use this date for the first installment when the bank skips the issue month. */
  firstInstallment?: string;
  /** Opening payments that cover interest only, before the annuity starts. */
  interestOnlyMonths?: number;
  interestOnlyAnnualRatePercent?: number;
  /** Interest charged on the first of those payments, when the month is incomplete. */
  firstInterest?: number;
  /** First amortizing installment, when the bank charges a partial month before the regular annuity. */
  firstAnnuity?: { interest: number; principal: number };
  /** Charge interest on the balance from before the previous principal payment. */
  interestLagPayments?: number;
  /** Bank installment that stays the same. It is not replaced by a calculated annuity. */
  fixedInstallment?: number;
}

export interface Loan extends LoanTerms {
  id: string;
  name: string;
  remindDaysBefore: number | null;
  remindOnPaymentDay: boolean;
  createdAt: string;
  updatedAt: string;
  /** Contract amount, when the schedule itself starts from today's balance. */
  originalPrincipal?: number;
  /** When the contract was signed, if the schedule starts later. */
  issuedOn?: string;
  /** Payoff date written in the contract. */
  contractEnd?: string;
  /** Obligatory payment the bank accepts. The schedule can still expect a larger installment. */
  minimumPayment?: number;
  note?: string;
}

export type LoanDraft = Omit<Loan, 'id' | 'createdAt' | 'updatedAt' | 'earlyRepayments'>;

export interface BalanceCorrection {
  date: string;
  amount: number;
  nextDue: string;
  includedEarlyIds: string[];
}

export type ScheduleEntryType = 'installment' | 'early' | 'correction';

export interface ScheduleEntry {
  id: string;
  date: string;
  type: ScheduleEntryType;
  amount: number;
  interest: number;
  principalPart: number;
  balanceAfter: number;
  recorded?: boolean;
  strategy?: EarlyStrategy;
}

export interface NextPayment {
  date: string;
  amount: number;
  interest: number;
  principalPart: number;
}

export interface LoanForecast {
  entries: ScheduleEntry[];
  balance: number;
  nextPayment: NextPayment | null;
  monthsLeft: number;
  payoffDate: string | null;
  overpayment: number;
  progress: number;
  closed: boolean;
}
