import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { todayISO } from '@domain/dates';
import { formatFullDate, formatInMonth, formatMoney, formatMonths, parseDecimal } from '@domain/format';
import { assessPayment, type PaymentStory } from '@domain/payment';
import { bankAmountOn, buildSchedule } from '@domain/schedule';
import { recordPayment, useLoans } from '../store';

export function PayScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loan = useLoans().find((item) => item.id === id);
  const today = todayISO();
  const [query] = useSearchParams();
  const savedPayment = loan?.payments?.find((item) => item.date === query.get('date'));
  const scheduledOn = savedPayment?.date ?? today;
  const terms = useMemo(() => loan && savedPayment ? {
    ...loan,
    payments: loan.payments?.filter((item) => item.id !== savedPayment.id),
    earlyRepayments: loan.earlyRepayments.filter((item) => item.id !== savedPayment.id),
  } : loan, [loan, savedPayment]);
  const forecast = useMemo(() => (loan ? buildSchedule(loan, today) : null), [loan, today]);
  const due = savedPayment && terms ? buildSchedule(terms, scheduledOn).nextPayment : forecast?.nextPayment;
  const [requiredText, setRequiredText] = useState(() =>
    moneyInput(savedPayment?.required ?? (loan && due ? bankAmountOn(loan, due.date) : undefined)
      ?? (due && loan?.minimumPayment != null ? Math.min(loan.minimumPayment, due.amount) : due?.amount) ?? 0),
  );
  const [paidText, setPaidText] = useState(() => (savedPayment ? moneyInput(savedPayment.paid) : ''));
  const [error, setError] = useState('');
  const [done, setDone] = useState<PaymentStory | 'exact' | null>(null);
  const [balanceBefore, setBalanceBefore] = useState<number | null>(null);

  if (!loan || !forecast || (!due && !done)) {
    return (
      <>
        <header className="top">
          <button className="icon-btn back" type="button" aria-label="Назад" onClick={() => navigate(-1)}>‹</button>
          <h1>Платёж</h1>
        </header>
        <p className="hint">{loan ? 'Платежей больше нет' : 'Кредит не найден'}</p>
      </>
    );
  }

  const required = parseDecimal(requiredText);
  const paid = parseDecimal(paidText);
  const preview = terms && due && required != null && paid != null && paid >= required
    ? assessPayment(terms, required, paid, scheduledOn, savedPayment?.paidOn ?? scheduledOn)
    : null;

  const save = () => {
    if (!due) return;
    if (required == null || required <= 0) return setError('Впишите обязательный платёж');
    if (paid == null || paid <= 0) return setError('Впишите, сколько внесли');
    if (paid + 0.001 < required) return setError('Внесённая сумма меньше обязательной');
    try {
      recordPayment(loan.id, { date: due.date, required, paid }, today);
    } catch {
      return setError('Не удалось сохранить платёж. Проверьте доступ к хранилищу и повторите попытку.');
    }
    setError('');
    setBalanceBefore(forecast.balance);
    setDone(preview && preview.extra > 0 ? preview : 'exact');
  };

  if (done === 'exact') {
    return (
      <>
        <header className="top">
          <button className="icon-btn back" type="button" aria-label="Назад" onClick={() => navigate(`/loan/${loan.id}`)}>‹</button>
          <h1>{loan.name}</h1>
        </header>
        <section className="letter">
          <div className="success-mark" aria-hidden="true">✓</div>
          <h2>Платёж записан</h2>
          <p>Остаток до платежа: {formatMoney(balanceBefore ?? forecast.balance)}. Сейчас: <strong>{formatMoney(forecast.balance)}</strong>.</p>
          <p>{forecast.closed ? 'Кредит погашен.' : 'Обязательная сумма внесена.'}</p>
        </section>
        <button className="btn" type="button" onClick={() => navigate(`/loan/${loan.id}`)}>К кредиту</button>
      </>
    );
  }

  if (done) {
    return (
      <>
        <header className="top">
          <button className="icon-btn back" type="button" aria-label="Назад" onClick={() => navigate(`/loan/${loan.id}`)}>‹</button>
          <h1>{loan.name}</h1>
        </header>
        <Letter name={loan.name} story={done} />
        <p>Остаток до платежа: {formatMoney(balanceBefore ?? forecast.balance)}. Сейчас: <strong>{formatMoney(forecast.balance)}</strong>.</p>
        <button className="btn" type="button" onClick={() => navigate(`/loan/${loan.id}`)}>К кредиту</button>
      </>
    );
  }

  if (!due) return null;
  return (
    <>
      <header className="top">
        <button className="icon-btn back" type="button" aria-label="Назад" onClick={() => navigate(-1)}>‹</button>
        <h1>Платёж</h1>
      </header>
      <p className="eyebrow">{loan.name}</p>
      <p className="sub">{formatFullDate(due.date)}</p>
      <div className="stack">
        <label className="field">
          <span>Обязательный платёж</span>
          <input inputMode="decimal" value={requiredText} onChange={(event) => setRequiredText(event.target.value)} />
        </label>
        {loan.minimumPayment == null ? (
          <p className="hint field-note">По графику в этом месяце {formatMoney(due.amount)}.</p>
        ) : null}
        <label className="field">
          <span>Внесено всего</span>
          <input
            autoFocus
            inputMode="decimal"
            value={paidText}
            placeholder={requiredText || moneyInput(due.amount)}
            onChange={(event) => setPaidText(event.target.value)}
          />
        </label>
        <Preview preview={preview} paid={paid} required={required} />
        {error ? <p className="error">{error}</p> : null}
        <button className="btn" type="button" onClick={save}>Записать платёж</button>
      </div>
    </>
  );
}

function Preview({ preview, paid, required }: { preview: PaymentStory | null; paid: number | null; required: number | null }) {
  if (required == null || paid == null) return <p className="hint">Впишите обе суммы. Досрочным считается всё, что выше обязательного.</p>;
  if (paid + 0.001 < required) return <p className="error">Меньше обязательного на {formatMoney(required - paid)}</p>;
  if (!preview || preview.extra <= 0) return <p className="hint">Это ровно обязательный платёж.</p>;
  return (
    <div className="preview">
      <strong>Досрочно {formatMoney(preview.extra)}</strong>
      {preview.kept.covers && preview.kept.payoffDate ? (
        <p>Если и дальше вносить {formatMoney(preview.paid)}, закрытие {formatInMonth(preview.kept.payoffDate)}.</p>
      ) : (
        <p>Этой суммы не хватает, чтобы покрыть проценты {formatMoney(preview.kept.firstInterest)}.</p>
      )}
      {preview.monthsSaved != null && preview.moneySaved != null && preview.monthsSaved > 0 ? (
        <p>Это на {formatMonths(preview.monthsSaved)} раньше, чем если платить только обязательную сумму, и примерно на {formatMoney(preview.moneySaved)} меньше процентов.</p>
      ) : null}
      {preview.monthsSaved == null && preview.kept.covers ? (
        <p>Обязательный платёж долг не закрывает: проценты сейчас {formatMoney(preview.minimum.firstInterest)}.</p>
      ) : null}
    </div>
  );
}

function Letter({ name, story }: { name: string; story: PaymentStory }) {
  const minimumFails = !story.minimum.covers;
  const scheduleMoved = story.aboveSchedule > 0
    && story.after.payoffDate != null
    && story.after.payoffDate !== story.plan.payoffDate;

  return (
    <section className="letter">
      <div className="success-mark" aria-hidden="true">✓</div>
      <h2>Получилось</h2>
      <p>По кредиту «{name}» сверх обязательных {formatMoney(story.required)} внесено {formatMoney(story.extra)}.</p>
      {story.kept.covers && story.kept.payoffDate ? (
        <p>Если и дальше вносить {formatMoney(story.paid)}, кредит закроется {formatInMonth(story.kept.payoffDate)}. Это ещё {formatMonths(story.kept.months)}.</p>
      ) : (
        <p>Внесённые {formatMoney(story.paid)} пока не покрывают проценты {formatMoney(story.kept.firstInterest)}, поэтому срок от этой суммы не появляется.</p>
      )}
      {minimumFails && story.kept.covers ? (
        <p>
          Обязательные {formatMoney(story.required)} меньше процентов {formatMoney(story.minimum.firstInterest)}. Если платить только их, долг не заканчивается.
          Этот размер платежа как раз даёт дату закрытия. Проценты на таком пути составят около {formatMoney(story.kept.interest)} и на этом закончатся.
        </p>
      ) : null}
      {!minimumFails && story.monthsSaved != null && story.moneySaved != null && story.monthsSaved > 0 ? (
        <p>
          Это на {formatMonths(story.monthsSaved)} раньше, чем если платить только обязательную сумму, и примерно на {formatMoney(story.moneySaved)} меньше процентов.
        </p>
      ) : null}
      {!minimumFails && story.monthsSaved === 0 && story.moneySaved != null && story.moneySaved > 0 ? (
        <p>Месяц закрытия тот же, а процентов меньше примерно на {formatMoney(story.moneySaved)}.</p>
      ) : null}
      {scheduleMoved && story.after.payoffDate ? (
        <p>
          В графике сверх расчётных {formatMoney(story.scheduled)} уже лежит {formatMoney(story.aboveSchedule)}.
          Закрытие сдвинулось на {formatInMonth(story.after.payoffDate)}.
        </p>
      ) : null}
    </section>
  );
}

function moneyInput(value: number): string {
  const kopeks = Math.round(value * 100);
  const rub = Math.trunc(Math.abs(kopeks) / 100);
  const cents = Math.abs(kopeks) % 100;
  return cents === 0 ? String(rub) : `${rub},${String(cents).padStart(2, '0')}`;
}
