import { useRef, useState, type ChangeEvent } from 'react';
import { dayKey, shortDate } from '../lib/dates';
import { book, downloadBook, putAway, useBook, type Task } from '../lib/store';

type Done = Task & { done: string };

function DoneLine({ task, dated }: { task: Done; dated?: boolean }) {
  return (
    <li className="line">
      <p className="line__words">
        {task.title}
        {dated && <span className="line__step">{shortDate(new Date(task.done))}</span>}
      </p>
      <div className="line__actions">
        <button className="link" type="button" aria-label={`Take it out again: ${task.title}`} onClick={() => book.reopen(task.id)}>
          Take it out again
        </button>
      </div>
    </li>
  );
}

export function PutAway({ now }: { now: Date }) {
  const done = putAway(useBook().book);
  const today = done.filter((t) => dayKey(new Date(t.done)) === dayKey(now));
  const earlier = done.filter((t) => !today.includes(t));
  return (
    <section className="wall__done" aria-labelledby="done-title">
      <h2 id="done-title">Put away</h2>
      {today.length === 0 ? (
        <p className="quiet">What you finish today is kept here, as proof that you did.</p>
      ) : (
        <ul className="lines">
          {today.map((t) => (
            <DoneLine key={t.id} task={t} />
          ))}
        </ul>
      )}
      {earlier.length > 0 && (
        <details>
          <summary>Earlier days</summary>
          <ul className="lines">
            {earlier.map((t) => (
              <DoneLine key={t.id} task={t} dated />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

export function Copies() {
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  const bringBack = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const chosen = input.files?.[0];
    if (!chosen) return;
    const raw = await chosen.text().catch(() => '');
    setError(!book.restore(raw));
    // so choosing the same file again still counts as a change
    input.value = '';
  };
  return (
    <footer className="copies">
      <p>This book is kept in this browser, on this device, and nowhere else. Download a copy now and then.</p>
      <div className="form__actions">
        <button className="btn" type="button" onClick={downloadBook}>
          Download a copy
        </button>
        <button className="btn" type="button" onClick={() => file.current?.click()}>
          Bring a copy back
        </button>
        <input ref={file} type="file" accept="application/json,.json" aria-label="A copy of the day book" hidden onChange={bringBack} />
      </div>
      {error && (
        <p className="error" role="alert">
          That file is not a copy of this book, so nothing was changed. Choose one named day-book, then a date.
        </p>
      )}
    </footer>
  );
}
