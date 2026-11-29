import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { todayISO } from '@domain/dates';
import {
  earlyStrategyLabel,
  formatDaysUntil,
  formatFullDate,
  formatInMonth,
  formatMoney,
  formatMonths,
  formatPercent,
  formatShortDate,
  paymentKindLabel,
  plural,
} from '@domain/format';
import { buildSchedule } from '@domain/schedule';
import { deleteEarly, useLoans } from '../store';

export function LoanScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loan = useLoans().find((item) => item.id === id);
  const [mode, setMode] = useState<'upcoming' | 'history'>('upcoming');
  if (!loan) return <p className="hint">Кредит не найден</p>;

  const today = todayISO();
  const forecast = buildSchedule(loan, today);
  const rows = mode === 'upcoming'
    ? forecast.entries.filter((entry) => entry.date >= today)
    : forecast.entries.filter((entry) => entry.date < today).reverse();

  return (
    <>
      <header className="top">
        <button className="icon-btn back" type="button" aria-label="Назад" onClick={() => navigate('/')}>‹</button>
        <h1>{loan.name}</h1>
        <Link className="text-btn" to={`/loan/${loan.id}/edit`}>Изменить</Link>
      </header>

      <p className="eyebrow">{paymentKindLabel(loan.paymentKind)} · {formatPercent(loan.annualRatePercent)}</p>
      <p className="figure">{formatMoney(forecast.balance)}</p>
      <p className="sub">{forecast.closed ? 'Закрыт' : `Ещё ${formatMonths(forecast.monthsLeft)}`}</p>
      <div className="track"><span style={{ width: `${Math.round(forecast.progress * 100)}%` }} /></div>
      <p className="hint">Выплачено {formatMoney(loan.principal - forecast.balance)} из {formatMoney(loan.principal)}</p>

      {forecast.nextPayment ? (
        <section className="highlight">
          <p className="label">Следующий платёж</p>
          <p className="sum">{formatMoney(forecast.nextPayment.amount)}</p>
          <p className="meta">{formatFullDate(forecast.nextPayment.date)} · {formatDaysUntil(today, forecast.nextPayment.date)}</p>
          <p className="meta">проценты {formatMoney(forecast.nextPayment.interest)} · долг {formatMoney(forecast.nextPayment.principalPart)}</p>
        </section>
      ) : null}

      <div className="group">
        {forecast.payoffDate && !forecast.closed ? (
          <div className="fact"><span>Закрытие</span><b>{formatInMonth(forecast.payoffDate)}</b></div>
        ) : null}
        <div className="fact"><span>Переплата</span><b>{formatMoney(forecast.overpayment)}</b></div>
        <div className="fact"><span>День платежа</span><b>{loan.paymentDay}</b></div>
        <div className="fact"><span>Напоминание</span><b>{reminderText(loan.remindDaysBefore, loan.remindOnPaymentDay)}</b></div>
        <Link className="row-link" to={`/loan/${loan.id}/early`}>Досрочное погашение <span>›</span></Link>
        {[...loan.earlyRepayments].sort((a, b) => (a.date < b.date ? -1 : 1)).map((item) => (
          <div className="line" key={item.id}>
            <div>
              <strong>{formatShortDate(item.date)} · {formatMoney(item.amount)}</strong>
              <p className="hint">{earlyStrategyLabel(item.strategy)}</p>
            </div>
            <button className="ghost" type="button" onClick={() => deleteEarly(loan.id, item.id)}>Удалить</button>
          </div>
        ))}
      </div>

      <div className="seg">
        <button className={mode === 'upcoming' ? 'on' : ''} type="button" onClick={() => setMode('upcoming')}>Предстоящие</button>
        <button className={mode === 'history' ? 'on' : ''} type="button" onClick={() => setMode('history')}>История</button>
      </div>
      <div className="list">
        {rows.length === 0 ? <p className="hint" style={{ padding: 16 }}>{mode === 'history' ? 'Прошедших платежей нет' : 'Платежей больше нет'}</p> : null}
        {rows.map((entry) => (
          <div className="line pay" key={entry.id}>
            <div>
              <strong>
                {formatShortDate(entry.date)}
                {entry.date === today ? <span className="tag">сегодня</span> : null}
              </strong>
              <p className="hint">
                {entry.type === 'early'
                  ? `Досрочно · ${entry.strategy === 'reduce_term' ? 'короче срок' : 'меньше платёж'}`
                  : `проценты ${formatMoney(entry.interest)} · долг ${formatMoney(entry.principalPart)}`}
              </p>
              <p className="hint">остаток {formatMoney(entry.balanceAfter)}</p>
            </div>
            <span className="amount">{formatMoney(entry.amount)}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function reminderText(days: number | null, onDay: boolean): string {
  const parts: string[] = [];
  if (days) parts.push(`за ${days} ${plural(days, 'день', 'дня', 'дней')}`);
  if (onDay) parts.push('в день платежа');
  if (parts.length === 0) return 'выключено';
  return parts.join(', ');
}
