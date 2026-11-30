import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { todayISO } from '@domain/dates';
import { confirmBalance, isUpcoming } from '@domain/schedule';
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
  parseDecimal,
} from '@domain/format';
import { BalanceChart, PaymentChart } from '../charts';
import { balanceSeries, loanColor, paymentMix, presentLoan, termCaption } from '../present';
import { deleteEarly, deletePayment, updateLoan, useLoans } from '../store';

export function LoanScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loan = useLoans().find((item) => item.id === id);
  const [mode, setMode] = useState<'upcoming' | 'history'>('upcoming');
  const [showAll, setShowAll] = useState(false);
  const [balanceText, setBalanceText] = useState<string | null>(null);
  const [balanceError, setBalanceError] = useState('');
  if (!loan) return <p className="hint">Кредит не найден</p>;

  const today = todayISO();
  const view = presentLoan(loan, today);
  const forecast = view.forecast;
  const rows = mode === 'upcoming'
    ? forecast.entries.filter((entry) => isUpcoming(entry, today))
    : forecast.entries.filter((entry) => !isUpcoming(entry, today)).reverse();
  const visible = showAll ? rows : rows.slice(0, 6);
  const bankDiffers = view.nextAmount !== view.calculatedNext;

  return (
    <>
      <header className="top">
        <button className="icon-btn back" type="button" aria-label="Назад" onClick={() => navigate('/')}>‹</button>
        <h1>{loan.name}</h1>
        <Link className="text-btn" to={`/loan/${loan.id}/edit`}>Изменить</Link>
      </header>

      <p className="eyebrow">{paymentKindLabel(loan.paymentKind)} · {formatPercent(loan.annualRatePercent)}</p>
      <p className="figure">{formatMoney(view.balance)}</p>
      {balanceText === null ? (
        <button className="text-btn" type="button" onClick={() => {
          setBalanceText(String(view.balance).replace('.', ','));
          setBalanceError('');
        }}>Изменить остаток</button>
      ) : (
        <form className="stack" onSubmit={(event) => {
          event.preventDefault();
          const amount = parseDecimal(balanceText);
          if (amount == null || !/^\d+([.,]\d{1,2})?$/.test(balanceText.replace(/\s/g, '')) ||
            !Number.isSafeInteger(Math.round(amount * 100))) {
            setBalanceError('Введите остаток в Br с точностью до копейки');
            return;
          }
          try {
            if (amount !== view.balance) updateLoan({ ...loan, balanceCorrections: confirmBalance(loan, amount, today) });
            setBalanceText(null);
          } catch {
            setBalanceError('Не удалось сохранить остаток. Повторите попытку.');
          }
        }}>
          <label className="field"><span>Остаток по банку, Br</span>
            <input autoFocus inputMode="decimal" value={balanceText} onChange={(e) => setBalanceText(e.target.value)} />
          </label>
          {balanceError && <p role="alert" className="error">{balanceError}</p>}
          <button className="btn" type="submit">Сохранить остаток</button>
          <button className="text-btn" type="button" onClick={() => setBalanceText(null)}>Отмена</button>
        </form>
      )}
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
        <div className="fact"><span>Переплата впереди</span><b>{formatMoney(forecast.entries.filter((entry) => isUpcoming(entry, today)).reduce((sum, entry) => sum + entry.interest, 0))}</b></div>
        <div className="fact"><span>День платежа</span><b>{loan.paymentDay === 31 ? 'последний' : loan.paymentDay}</b></div>
        <div className="fact"><span>Напоминание</span><b>{reminderText(loan.remindDaysBefore, loan.remindOnPaymentDay)}</b></div>
        {loan.note ? <p className="note-block">{loan.id === 'kitchen' || loan.id === 'apartment'
          ? `Данные на ${formatShortDate(loan.startDate)}. ` : ''}{loan.note}</p> : null}
        <Link className="row-link" to={`/loan/${loan.id}/pay`}>Внести ежемесячный платёж <span>›</span></Link>
        <Link className="row-link" to={`/loan/${loan.id}/early`}>Крупное досрочное <span>›</span></Link>
        {(loan.payments ?? []).slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((item) => (
          <div className="line" key={item.id}>
            <div>
              <strong>{formatShortDate(item.paidOn ?? item.date)} · внесено {formatMoney(item.paid)}</strong>
              <p className="hint">
                обязательный {formatMoney(item.required)}
                {item.paid - item.required > 0.009 ? ` · досрочно ${formatMoney(item.paid - item.required)}` : ''}
              </p>
            </div>
            <Link className="text-btn" to={`/loan/${loan.id}/pay?date=${item.date}`}>Изменить</Link>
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
                {entry.type === 'correction' ? 'Остаток по выписке банка' : entry.type === 'early'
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
