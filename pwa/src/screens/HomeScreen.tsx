import { useState } from 'react';
import { Link } from 'react-router-dom';

import { buildPaymentsCalendar, calendarEventCount } from '@domain/calendar';
import { todayISO } from '@domain/dates';
import { formatDaysUntil, formatFullDate, formatMoney, formatMonths, plural } from '@domain/format';
import { PaymentChart, ShareBar } from '../charts';
import { pickTextFile, shareTextFile } from '../files';
import { loanColor, presentLoan } from '../present';
import { parseBackup, replaceLoans, useLoans } from '../store';

export function HomeScreen() {
  const loans = useLoans();
  const today = todayISO();
  const views = loans
    .map((loan) => presentLoan(loan, today))
    .sort((a, b) => (a.nextDate ?? '9999').localeCompare(b.nextDate ?? '9999'));
  const open = views.filter((view) => !view.forecast.closed);
  const balance = open.reduce((sum, view) => sum + view.balance, 0);
  const soonest = open.find((view) => view.nextDate) ?? null;
  const [more, setMore] = useState(false);
  const [message, setMessage] = useState('');

  const saveCopy = async () => {
    try {
      await shareTextFile(`kredity-${today}.json`, 'application/json', JSON.stringify(loans, null, 2));
      setMessage('Файл готов. Сохраните его в «Файлы».');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setMessage('Не удалось сохранить копию');
    }
  };

  const loadCopy = async () => {
    try {
      const raw = await pickTextFile();
      const next = parseBackup(raw);
      if (!next) {
        setMessage('Этот файл не является копией кредитов');
        return;
      }
      if (confirm(`Заменить текущие кредиты? В файле ${next.length}.`)) {
        replaceLoans(next);
        setMore(false);
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'cancel') return;
      setMessage('Не удалось прочитать файл');
    }
  };

  const toCalendar = async () => {
    const ics = buildPaymentsCalendar(loans, today);
    if (calendarEventCount(ics) === 0) {
      setMessage('Предстоящих платежей нет');
      return;
    }
    try {
      await shareTextFile('platezhi.ics', 'text/calendar', ics);
      setMessage('В меню «Поделиться» выберите «Календарь».');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setMessage('Не удалось открыть календарь');
    }
  };

  const yearPayments = paymentYear(views, today);

  return (
    <>
      <header className="top">
        <h1>Кредиты</h1>
        <div className="head-actions">
          <button className="icon-btn" type="button" aria-label="Ещё" onClick={() => { setMessage(''); setMore(true); }}>⋯</button>
          {views.length > 0 ? <Link className="icon-btn" to="/new" aria-label="Добавить">+</Link> : null}
        </div>
      </header>

      {views.length === 0 ? (
        <div className="empty">
          <h2>Пока пусто</h2>
          <p>Квартира, кухня, машина — каждый кредит отдельно.</p>
          <Link className="btn slim" to="/new">Добавить</Link>
        </div>
      ) : (
        <>
          <p className="eyebrow">Осталось выплатить</p>
          <p className="figure">{formatMoney(balance)}</p>
          <p className="sub">
            {open.length === 0
              ? 'Все кредиты закрыты'
              : `${open.length} ${plural(open.length, 'кредит', 'кредита', 'кредитов')}`}
          </p>

          {soonest?.nextDate && soonest.nextAmount != null ? (
            <section className="highlight">
              <p className="label">Ближайший платёж · {soonest.loan.name}</p>
              <p className="sum">{formatMoney(soonest.nextAmount)}</p>
              <p className="meta">{formatFullDate(soonest.nextDate)} · {formatDaysUntil(today, soonest.nextDate)}</p>
            </section>
          ) : null}

          <ShareBar parts={open.map((view) => ({ name: view.loan.name, value: view.balance, color: loanColor(view.loan.id) }))} />
          <div className="legend">
            {open.map((view) => (
              <span key={view.loan.id}><i style={{ background: loanColor(view.loan.id) }} />{view.loan.name}</span>
            ))}
          </div>

          <div className="list">
            {views.map((view) => (
              <article className="loan" key={view.loan.id}>
                <Link className="loan-body" to={`/loan/${view.loan.id}`}>
                  <div className="loan-top">
                    <strong>{view.loan.name}</strong>
                    <span className="amount">{formatMoney(view.balance)}</span>
                  </div>
                  <p className="hint">{view.forecast.closed ? 'Закрыт' : `Ещё ${formatMonths(view.forecast.monthsLeft)}`}</p>
                  <div className="track"><span style={{ width: `${Math.round(view.progress * 100)}%`, background: loanColor(view.loan.id) }} /></div>
                  {view.nextDate && view.nextAmount != null ? (
                    <p className="meta">{formatShort(view.nextDate)} · {formatMoney(view.nextAmount)}</p>
                  ) : (
                    <p className="meta">Платежей больше нет</p>
                  )}
                </Link>
                {view.forecast.closed ? null : (
                  <Link className="pay-link" to={`/loan/${view.loan.id}/pay`}>Внести платёж</Link>
                )}
              </article>
            ))}
          </div>

          {yearPayments.length > 0 ? (
            <section className="panel">
              <h2>Платежи по месяцам</h2>
              <p className="hint">Оранжевый — проценты, зелёный — долг. Ближайшие восемь месяцев.</p>
              <PaymentChart rows={yearPayments} />
            </section>
          ) : null}
        </>
      )}

      {more ? (
        <div className="scrim" onClick={() => setMore(false)}>
          <div className="sheet" role="dialog" aria-label="Ещё" onClick={(event) => event.stopPropagation()}>
            {views.length > 0 ? <button type="button" onClick={() => void toCalendar()}>Платежи в календарь</button> : null}
            {views.length > 0 ? <button type="button" onClick={() => void saveCopy()}>Сохранить копию</button> : null}
            <button type="button" onClick={() => void loadCopy()}>Загрузить копию</button>
            {message ? <p className="note">{message}</p> : null}
            <button className="cancel" type="button" onClick={() => setMore(false)}>Закрыть</button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function formatShort(iso: string): string {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T00:00:00`));
}

function paymentYear(views: ReturnType<typeof presentLoan>[], today: string) {
  const buckets = new Map<string, { label: string; interest: number; principal: number }>();
  for (const view of views) {
    for (const entry of view.forecast.entries) {
      if (entry.type !== 'installment' || entry.date < today) continue;
      const key = entry.date.slice(0, 7);
      const current = buckets.get(key) ?? {
        label: new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(new Date(`${entry.date}T00:00:00`)).replace('.', ''),
        interest: 0,
        principal: 0,
      };
      current.interest += entry.interest;
      current.principal += entry.principalPart;
      buckets.set(key, current);
    }
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 8)
    .map(([, row]) => row);
}
