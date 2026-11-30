import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { bankAmountOn, buildSchedule } from '@domain/schedule';
import { isISODate, todayISO } from '@domain/dates';
import {
  formatFullDate,
  formatInMonth,
  formatMoney,
  formatMonths,
  parseDecimal,
} from '@domain/format';
import type { LoanDraft, PaymentKind } from '@domain/types';
import { addLoan, deleteLoan, updateLoan, useLoans } from '../store';

export function LoanFormScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loans = useLoans();
  const existing = loans.find((loan) => loan.id === id);
  const [name, setName] = useState(existing?.name ?? '');
  const [principal, setPrincipal] = useState(existing ? String(existing.principal).replace('.', ',') : '');
  const [rate, setRate] = useState(existing ? String(existing.annualRatePercent).replace('.', ',') : '');
  const [years, setYears] = useState(existing ? String(Math.floor(existing.termMonths / 12) || '') : '');
  const [months, setMonths] = useState(existing ? String(existing.termMonths % 12) : '');
  const [startDate, setStartDate] = useState(existing?.startDate ?? todayISO());
  const [paymentDay, setPaymentDay] = useState(existing ? String(existing.paymentDay) : '15');
  const [paymentKind, setPaymentKind] = useState<PaymentKind>(existing?.paymentKind ?? 'annuity');
  const [remindEarly, setRemindEarly] = useState(existing ? existing.remindDaysBefore != null : true);
  const [remindDays, setRemindDays] = useState(existing?.remindDaysBefore ? String(existing.remindDaysBefore) : '3');
  const [remindOnPaymentDay, setRemindOnPaymentDay] = useState(existing?.remindOnPaymentDay ?? true);
  const [error, setError] = useState('');

  const preview = useMemo(() => {
    const amount = parseDecimal(principal);
    const annualRate = parseDecimal(rate);
    const yearCount = years.trim() === '' ? 0 : parseDecimal(years);
    const monthCount = months.trim() === '' ? 0 : parseDecimal(months);
    const day = parseDecimal(paymentDay);
    if (amount == null || annualRate == null || yearCount == null || monthCount == null || day == null || amount <= 0) {
      return null;
    }
    const termMonths = Math.round(yearCount) * 12 + Math.round(monthCount);
    if (termMonths < 1 || termMonths > 600 || !isISODate(startDate)) return null;
    const terms = {
      ...existing,
      principal: Math.round(amount * 100) / 100,
      annualRatePercent: Math.round(annualRate * 100) / 100,
      termMonths,
      startDate,
      paymentDay: Math.round(day),
      paymentKind,
      earlyRepayments: existing?.earlyRepayments ?? [],
    };
    const forecast = buildSchedule(terms, todayISO());
    const due = forecast.nextPayment;
    return { ...forecast, nextPayment: due && { ...due, amount: bankAmountOn(terms, due.date) ?? due.amount } };
  }, [existing, months, paymentDay, paymentKind, principal, rate, startDate, years]);

  if (id && !existing) return <p className="hint">Кредит не найден</p>;

  const save = () => {
    const amount = parseDecimal(principal);
    const annualRate = parseDecimal(rate);
    const yearCount = years.trim() === '' ? 0 : parseDecimal(years);
    const monthCount = months.trim() === '' ? 0 : parseDecimal(months);
    const day = parseDecimal(paymentDay);
    const days = parseDecimal(remindDays);
    const termMonths = yearCount != null && monthCount != null ? Math.round(yearCount) * 12 + Math.round(monthCount) : 0;
    if (!name.trim()) return setError('Укажите название');
    if (!isISODate(startDate)) return setError('Укажите дату выдачи');
    if (amount == null || amount <= 0) return setError('Сумма должна быть больше нуля');
    if (annualRate == null || annualRate < 0 || annualRate > 100) return setError('Ставка от 0 до 100');
    if (termMonths < 1 || termMonths > 600) return setError('Срок от 1 месяца до 50 лет');
    if (day == null || day < 1 || day > 31) return setError('День платежа от 1 до 31');
    if (remindEarly && (days == null || days < 1 || days > 30)) return setError('Напоминание: от 1 до 30 дней');

    const draft: LoanDraft = {
      name: name.trim(),
      principal: Math.round(amount * 100) / 100,
      annualRatePercent: Math.round(annualRate * 100) / 100,
      termMonths,
      startDate,
      paymentDay: Math.round(day),
      paymentKind,
      remindDaysBefore: remindEarly && days != null ? Math.round(days) : null,
      remindOnPaymentDay,
    };
    if (existing) {
      updateLoan({ ...existing, ...draft, earlyRepayments: existing.earlyRepayments });
      navigate(-1);
    } else {
      navigate(`/loan/${addLoan(draft)}`, { replace: true });
    }
  };

  return (
    <>
      <header className="top">
        <button className="icon-btn back" type="button" aria-label="Назад" onClick={() => navigate(-1)}>‹</button>
        <h1>{existing ? 'Условия' : 'Новый кредит'}</h1>
      </header>
      <div className="stack">
        <Field label="Название" value={name} onChange={setName} placeholder="Квартира" />
        <Field label="Сумма" value={principal} onChange={setPrincipal} inputMode="decimal" placeholder="4500000" />
        <div className="pair">
          <Field label="Ставка, % годовых" value={rate} onChange={setRate} inputMode="decimal" placeholder="16,9" />
          <Field label="День платежа" value={paymentDay} onChange={setPaymentDay} inputMode="numeric" placeholder="15" />
        </div>
        <div className="pair">
          <Field label="Лет" value={years} onChange={setYears} inputMode="numeric" placeholder="15" />
          <Field label="Месяцев" value={months} onChange={setMonths} inputMode="numeric" placeholder="0" />
        </div>
        <Field label="Дата выдачи" value={startDate} onChange={setStartDate} type="date" />
        <div className="seg">
          <button className={paymentKind === 'annuity' ? 'on' : ''} type="button" onClick={() => setPaymentKind('annuity')}>Аннуитет</button>
          <button className={paymentKind === 'differentiated' ? 'on' : ''} type="button" onClick={() => setPaymentKind('differentiated')}>Дифференцированный</button>
        </div>
        <label className="switch">
          <span>Напомнить заранее</span>
          <input type="checkbox" checked={remindEarly} onChange={(event) => setRemindEarly(event.target.checked)} />
        </label>
        {remindEarly ? <Field label="За сколько дней" value={remindDays} onChange={setRemindDays} inputMode="numeric" /> : null}
        <label className="switch">
          <span>В день платежа</span>
          <input type="checkbox" checked={remindOnPaymentDay} onChange={(event) => setRemindOnPaymentDay(event.target.checked)} />
        </label>
        {preview?.nextPayment ? (
          <div className="preview">
            <strong>Как это считается</strong>
            <p>Остаток {formatMoney(preview.balance)}</p>
            <p>Следующий платёж {formatFullDate(preview.nextPayment.date)} — {formatMoney(preview.nextPayment.amount)}</p>
            <p>Осталось {formatMonths(preview.monthsLeft)}, закрытие {formatInMonth(preview.payoffDate ?? preview.nextPayment.date)}</p>
            <p>Переплата {formatMoney(preview.overpayment)}</p>
          </div>
        ) : null}
        {error ? <p className="error">{error}</p> : null}
        <button className="btn" type="button" onClick={save}>Сохранить</button>
        {existing ? (
          <button
            className="danger-link"
            type="button"
            onClick={() => {
              if (confirm(`Удалить «${existing.name}»?`)) {
                deleteLoan(existing.id);
                navigate('/');
              }
            }}
          >
            Удалить кредит
          </button>
        ) : null}
      </div>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: 'decimal' | 'numeric';
  type?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type={type} inputMode={inputMode} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
