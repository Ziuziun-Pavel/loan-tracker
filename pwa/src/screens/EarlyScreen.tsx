import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { todayISO } from '@domain/dates';
import { formatMoney, formatMonths, parseDecimal } from '@domain/format';
import { buildSchedule } from '@domain/schedule';
import type { EarlyStrategy } from '@domain/types';
import { createId } from '../../../src/id';
import { addEarly, useLoans } from '../store';

export function EarlyScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loan = useLoans().find((item) => item.id === id);
  const today = todayISO();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [strategy, setStrategy] = useState<EarlyStrategy>('reduce_payment');
  const [error, setError] = useState('');
  const parsed = parseDecimal(amount);

  const current = useMemo(() => (loan ? buildSchedule(loan, today) : null), [loan, today]);
  const preview = useMemo(() => {
    if (!loan || parsed == null || parsed <= 0) return null;
    return buildSchedule(
      { ...loan, earlyRepayments: [...loan.earlyRepayments, { id: 'preview', date, amount: parsed, strategy }] },
      today,
    );
  }, [date, loan, parsed, strategy, today]);

  if (!loan || !current) return <p className="hint">Кредит не найден</p>;

  const applied = preview?.entries.some((entry) => entry.id === 'early-preview') ?? false;
  const paymentAfter = preview?.entries.find((entry) => entry.type === 'installment' && entry.date > date);
  const paymentBefore = current.entries.find((entry) => entry.type === 'installment' && entry.date > date);
  const saved = current.overpayment - (preview?.overpayment ?? current.overpayment);

  const save = () => {
    if (parsed == null || parsed <= 0) return setError('Сумма должна быть больше нуля');
    if (date < loan.startDate) return setError('Дата не может быть раньше выдачи кредита');
    if (!applied) return setError('К этой дате кредит уже закрыт. Выберите более ранний день');
    addEarly(loan.id, { id: createId(), date, amount: parsed, strategy });
    navigate(-1);
  };

  return (
    <>
      <header className="top">
        <button className="icon-btn back" type="button" aria-label="Назад" onClick={() => navigate(-1)}>‹</button>
        <h1>Досрочное</h1>
      </header>
      <div className="stack">
        <p>Остаток сейчас {formatMoney(current.balance)}</p>
        <label className="field">
          <span>Сумма</span>
          <input inputMode="decimal" value={amount} placeholder="100000" onChange={(event) => setAmount(event.target.value)} />
        </label>
        <label className="field">
          <span>Дата</span>
          <input type="date" value={date} min={loan.startDate} onChange={(event) => setDate(event.target.value)} />
        </label>
        <button className={strategy === 'reduce_payment' ? 'choice on' : 'choice'} type="button" onClick={() => setStrategy('reduce_payment')}>
          <strong>Уменьшить платёж</strong>
          <span className="muted">Срок останется прежним</span>
        </button>
        <button className={strategy === 'reduce_term' ? 'choice on' : 'choice'} type="button" onClick={() => setStrategy('reduce_term')}>
          <strong>Уменьшить срок</strong>
          <span className="muted">Платёж останется прежним, кредит закроется раньше</span>
        </button>
        {error ? <p className="error">{error}</p> : null}
        {preview && applied ? (
          <div className="preview">
            <strong>После этого погашения</strong>
            <p>Осталось {formatMonths(preview.monthsLeft)}</p>
            {paymentAfter ? (
              <p>
                Следующий платёж {formatMoney(paymentAfter.amount)}
                {paymentBefore && Math.round(paymentBefore.amount * 100) !== Math.round(paymentAfter.amount * 100)
                  ? ` вместо ${formatMoney(paymentBefore.amount)}`
                  : ''}
              </p>
            ) : (
              <p>Кредит закроется этим погашением</p>
            )}
            {saved > 1 ? <p>Переплата меньше на {formatMoney(saved)}</p> : null}
          </div>
        ) : null}
        <button className="btn" type="button" onClick={save}>Записать</button>
      </div>
    </>
  );
}
