import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { todayISO } from '@domain/dates';
import {
  earlyStrategyLabel,
  formatDaysUntil,
  formatFullDate,
  formatInMonth,
  formatMoney,
  formatPercent,
  formatShortDate,
  paymentKindLabel,
  plural,
} from '@domain/format';
import { BalanceChart, PaymentChart } from '../charts';
import { balanceSeries, loanColor, paymentMix, presentLoan, termCaption } from '../present';
import { deleteEarly, deletePayment, useLoans } from '../store';

export function LoanScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loan = useLoans().find((item) => item.id === id);
  const [mode, setMode] = useState<'upcoming' | 'history'>('upcoming');
  const [showAll, setShowAll] = useState(false);
  if (!loan) return <p className="hint">Кредит не найден</p>;

  const today = todayISO();
  const view = presentLoan(loan, today);
  const forecast = view.forecast;
  const rows = mode === 'upcoming'
    ? forecast.entries.filter((entry) => entry.date >= today)
    : forecast.entries.filter((entry) => entry.date < today).reverse();
  const visible = showAll ? rows : rows.slice(0, 6);
  const bankDiffers = loan.bankNextPayment != null && view.calculatedNext != null
    && Math.abs(loan.bankNextPayment - view.calculatedNext) >= 1;

  return (
    <>
      <header className="top">
        <button className="icon-btn back" type="button" aria-label="Назад" onClick={() => navigate('/')}>‹</button>
        <h1>{loan.name}</h1>
        <Link className="text-btn" to={`/loan/${loan.id}/edit`}>Изменить</Link>
      </header>

      <p className="eyebrow">{paymentKindLabel(loan.paymentKind)} · {formatPercent(loan.annualRatePercent)}</p>
      <p className="figure">{formatMoney(view.balance)}</p>
      <p className="sub">{termCaption(forecast)}</p>
      <div className="track"><span style={{ width: `${Math.round(view.progress * 100)}%`, background: loanColor(loan.id) }} /></div>
      {loan.originalPrincipal ? (
        <p className="hint">Выплачено {formatMoney(view.paid)} из {formatMoney(view.origin)}</p>
      ) : (
        <p className="hint">Остаток основного долга по банку</p>
      )}

      {view.nextDate && view.nextAmount != null ? (
        <section className="highlight">
          <p className="label">Следующий платёж</p>
          <p className="sum">{formatMoney(view.nextAmount)}</p>
          <p className="meta">{formatFullDate(view.nextDate)} · {formatDaysUntil(today, view.nextDate)}</p>
          {forecast.nextPayment && !bankDiffers && forecast.nextPayment.interest > forecast.nextPayment.amount + 0.009 ? (
            <p className="meta">проценты {formatMoney(forecast.nextPayment.interest)}, платёж их не покрывает</p>
          ) : null}
          {forecast.nextPayment && !bankDiffers && forecast.nextPayment.interest <= forecast.nextPayment.amount + 0.009 ? (
            <p className="meta">проценты {formatMoney(forecast.nextPayment.interest)} · долг {formatMoney(forecast.nextPayment.principalPart)}</p>
          ) : null}
          {bankDiffers && view.calculatedNext != null ? (
            <p className="meta">По ставке {formatPercent(loan.annualRatePercent)} до конца срока выходит {formatMoney(view.calculatedNext)}</p>
          ) : null}
          {forecast.closed ? null : <Link className="pay-link" to={`/loan/${loan.id}/pay`}>Внести платёж</Link>}
        </section>
      ) : null}

      <section className="panel">
        <h2>Как убывает долг</h2>
        <BalanceChart values={balanceSeries(view, today)} color={loanColor(loan.id)} />
      </section>
      <section className="panel">
        <h2>Из чего платёж</h2>
        <p className="hint">Зелёный — погашение долга, оранжевый — проценты.</p>
        <PaymentChart rows={paymentMix(view, today)} />
      </section>

      <div className="group">
        {forecast.payoffDate && !forecast.closed ? (
          <div className="fact"><span>Реальный срок</span><b>{formatInMonth(forecast.payoffDate)}</b></div>
        ) : null}
        {loan.issuedOn ? <div className="fact"><span>Оформлен</span><b>{formatInMonth(loan.issuedOn)}</b></div> : null}
        {loan.contractEnd ? <div className="fact"><span>По договору до</span><b>{formatInMonth(loan.contractEnd)}</b></div> : null}
        <div className="fact"><span>Переплата впереди</span><b>{formatMoney(forecast.entries.filter((entry) => entry.date >= today).reduce((sum, entry) => sum + entry.interest, 0))}</b></div>
        <div className="fact"><span>День платежа</span><b>{loan.paymentDay === 31 ? 'последний' : loan.paymentDay}</b></div>
        <div className="fact"><span>Напоминание</span><b>{reminderText(loan.remindDaysBefore, loan.remindOnPaymentDay)}</b></div>
        {loan.note ? <p className="note-block">{loan.note}</p> : null}
        <Link className="row-link" to={`/loan/${loan.id}/pay`}>Внести ежемесячный платёж <span>›</span></Link>
        <Link className="row-link" to={`/loan/${loan.id}/early`}>Крупное досрочное <span>›</span></Link>
        {(loan.payments ?? []).slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((item) => (
          <div className="line" key={item.id}>
            <div>
              <strong>{formatShortDate(item.date)} · внесено {formatMoney(item.paid)}</strong>
              <p className="hint">
                обязательный {formatMoney(item.required)}
                {item.paid - item.required > 0.009 ? ` · досрочно ${formatMoney(item.paid - item.required)}` : ''}
              </p>
            </div>
            <button className="ghost" type="button" onClick={() => deletePayment(loan.id, item.id)}>Удалить</button>
          </div>
        ))}
        {[...loan.earlyRepayments].filter((item) => !(loan.payments ?? []).some((payment) => payment.id === item.id)).sort((a, b) => (a.date < b.date ? -1 : 1)).map((item) => (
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
        {visible.map((entry) => (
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
      {rows.length > 6 ? (
        <button className="text-btn more-rows" type="button" onClick={() => setShowAll((value) => !value)}>
          {showAll ? 'Свернуть график' : `Весь график · ${rows.length}`}
        </button>
      ) : null}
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
