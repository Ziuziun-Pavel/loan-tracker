export type PaymentKind = 'annuity' | 'differentiated';

export type EarlyStrategy = 'reduce_payment' | 'reduce_term';

export interface EarlyRepayment {
  id: string;
  date: string;
  amount: number;
  strategy: EarlyStrategy;
}

export interface LoanTerms {
  principal: number;
  annualRatePercent: number;
  termMonths: number;
  startDate: string;
  paymentDay: number;
  paymentKind: PaymentKind;
  earlyRepayments: EarlyRepayment[];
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
  /** Next installment the bank actually asks for. */
  bankNextPayment?: number;
  note?: string;
}

export type LoanDraft = Omit<Loan, 'id' | 'createdAt' | 'updatedAt' | 'earlyRepayments'>;

export type ScheduleEntryType = 'installment' | 'early';

export interface ScheduleEntry {
  id: string;
  date: string;
  type: ScheduleEntryType;
  amount: number;
  interest: number;
  principalPart: number;
  balanceAfter: number;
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
