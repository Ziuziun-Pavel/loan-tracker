import { useState } from 'react';
import { Link } from 'react-router-dom';

import { buildPaymentsCalendar, calendarEventCount } from '@domain/calendar';
import { todayISO } from '@domain/dates';
import { formatDaysUntil, formatFullDate, formatMoney, formatMonths, plural } from '@domain/format';
import { sortLoans, summarize } from '@domain/portfolio';
import { pickTextFile, shareTextFile } from '../files';
import { parseBackup, replaceLoans, useLoans } from '../store';

export function HomeScreen() {
  const loans = useLoans();
  const today = todayISO();
  const rows = sortLoans(loans, today);
  const summary = summarize(rows);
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

  const openCount = summary.activeCount;

  return (
    <>
      <header className="top">
        <h1>Кредиты</h1>
        <div className="head-actions">
          <button className="icon-btn" type="button" aria-label="Ещё" onClick={() => { setMessage(''); setMore(true); }}>⋯</button>
          {rows.length > 0 ? <Link className="icon-btn" to="/new" aria-label="Добавить">+</Link> : null}
        </div>
      </header>

      {rows.length === 0 ? (
        <div className="empty">
          <h2>Пока пусто</h2>
          <p>Квартира, кухня, машина — каждый кредит отдельно.</p>
          <Link className="btn slim" to="/new">Добавить</Link>
        </div>
      ) : (
        <>
          <p className="eyebrow">Осталось выплатить</p>
          <p className="figure">{formatMoney(summary.balance)}</p>
          <p className="sub">
            {openCount === 0
              ? 'Все кредиты закрыты'
              : `${openCount} ${plural(openCount, 'кредит', 'кредита', 'кредитов')}`}
          </p>

          {summary.next ? (
            <section className="highlight">
              <p className="label">Ближайший платёж</p>
              <p className="sum">{formatMoney(summary.next.amount)}</p>
              <p className="meta">{formatFullDate(summary.next.date)} · {formatDaysUntil(today, summary.next.date)}</p>
              <p className="meta">{summary.next.parts.map((part) => part.name).join(', ')}</p>
            </section>
          ) : null}

          <div className="list">
            {rows.map(({ loan, forecast }) => (
              <Link className="loan" key={loan.id} to={`/loan/${loan.id}`}>
                <div className="loan-top">
                  <strong>{loan.name}</strong>
                  <span className="amount">{formatMoney(forecast.balance)}</span>
                </div>
                <p className="hint">{forecast.closed ? 'Закрыт' : `Ещё ${formatMonths(forecast.monthsLeft)}`}</p>
                <div className="track"><span style={{ width: `${Math.round(forecast.progress * 100)}%` }} /></div>
                {forecast.nextPayment ? (
                  <p className="meta">{formatShort(forecast.nextPayment.date)} · {formatMoney(forecast.nextPayment.amount)}</p>
                ) : (
                  <p className="meta">Платежей больше нет</p>
                )}
              </Link>
            ))}
          </div>
        </>
      )}

      {more ? (
        <div className="scrim" onClick={() => setMore(false)}>
          <div className="sheet" role="dialog" aria-label="Ещё" onClick={(event) => event.stopPropagation()}>
            {rows.length > 0 ? <button type="button" onClick={() => void toCalendar()}>Платежи в календарь</button> : null}
            {rows.length > 0 ? <button type="button" onClick={() => void saveCopy()}>Сохранить копию</button> : null}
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
