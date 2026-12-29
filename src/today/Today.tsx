import { useEffect, useRef, useState } from 'react';
import { longDate, weekday, yearLine } from '../lib/dates';
import { book, download, forLater, onDesk, TODAY_LIMIT, unreadableCopy, useBook } from '../lib/store';
import roses from '../assets/roses.webp';
import { AddTask, TaskLine } from './Tasks';
import { TheOne } from './TheOne';
import { Watch, WatchReading } from './Watch';
import { Copies, PutAway } from './Archive';
import { Quail } from './Quail';
import { StatusLine } from './StatusLine';

/** Re-reads the clock every half minute and whenever the page is looked at again, so midnight turns the page. */
function useToday() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const read = () => setNow((old) => (old.toDateString() === new Date().toDateString() ? old : new Date()));
    const every = setInterval(read, 30_000);
    document.addEventListener('visibilitychange', read);
    return () => {
      clearInterval(every);
      document.removeEventListener('visibilitychange', read);
    };
  }, []);
  return now;
}

export default function Today() {
  const { book: b, storage } = useBook();
  const now = useToday();
  const [onlyThis, setOnlyThis] = useState(false);
  const main = useRef<HTMLElement>(null);

  const [front, ...waiting] = onDesk(b);
  const later = forLater(b);
  const full = waiting.length + (front ? 1 : 0) >= TODAY_LIMIT;

  return (
    <>
      <header className="bar">
        <p className="bar__name">Day book</p>
        <p className="bar__year">{yearLine(now)}</p>
        <WatchReading timer={b.timer} />
        <button className="btn bar__only" type="button" onClick={() => setOnlyThis(!onlyThis)}>
          {onlyThis ? 'Bring the rest back' : 'Show only one thing'}
        </button>
      </header>

      <main id="main" tabIndex={-1} ref={main}>
        {storage === 'blocked' && (
          <p className="warning" role="alert">
            This browser is not letting me save. Anything you write now is lost when the page closes, so download a copy below before you
            go.
          </p>
        )}
        {storage === 'unreadable' && (
          <div className="warning" role="alert">
            <p>What was saved here could not be read, so I set it aside and opened an empty book. Nothing was deleted.</p>
            <button className="btn" type="button" onClick={() => download('day-book-unreadable.json', unreadableCopy())}>
              Download what was set aside
            </button>
          </div>
        )}

        <div className={onlyThis ? 'desk desk--only' : 'desk'}>
          <div className="desk__date">
            <h1>{weekday(now)}</h1>
            <p className="quiet">{longDate(now)}</p>
          </div>
          {!onlyThis && <img className="desk__roses" src={roses.src} width={roses.width} height={roses.height} alt="" />}

          <TheOne task={front} hasLater={later.length > 0} />
          <Watch timer={b.timer} chime={b.chime} />

          {!onlyThis && front && (
            <section className="desk__rest" aria-labelledby="rest-title">
              <h2 className="label" id="rest-title">
                Also today, {TODAY_LIMIT - 1} at most
              </h2>
              {waiting.length > 0 && (
                <ul className="lines">
                  {waiting.map((t) => (
                    <TaskLine
                      key={t.id}
                      task={t}
                      actions={[
                        ['Do this first', book.first],
                        ['Later', book.later],
                      ]}
                    />
                  ))}
                </ul>
              )}
              <AddTask full={full} />
            </section>
          )}
        </div>

        {!onlyThis && (
          <div className="wall">
            <section className="wall__later" aria-labelledby="later-title">
              <h2 id="later-title">Later</h2>
              {later.length === 0 ? (
                <p className="quiet">Nothing is waiting. When today is full, new tasks land here.</p>
              ) : (
                <ul className="lines">
                  {later.map((t) => (
                    <TaskLine key={t.id} task={t} actions={[['Bring to today', book.today]]} />
                  ))}
                </ul>
              )}
              {front && (
                <button className="btn" type="button" onClick={book.clearDesk}>
                  Too much today: move it all to Later
                </button>
              )}
            </section>

            <section className="wall__quail" aria-labelledby="thoughts-title">
              <h2 id="thoughts-title">Left with the quail</h2>
              {b.thoughts.length === 0 ? (
                <p className="quiet">No stray thoughts. When one interrupts you, tell the quail and carry on.</p>
              ) : (
                <ul className="lines">
                  {b.thoughts.map((t) => (
                    <li className="line" key={t.id}>
                      <p className="line__words">{t.text}</p>
                      <div className="line__actions">
                        <button
                          className="link"
                          type="button"
                          aria-label={`Make it a task: ${t.text}`}
                          onClick={() => book.thoughtToTask(t.id)}
                        >
                          Make it a task
                        </button>
                        <button className="link" type="button" aria-label={`Let it go: ${t.text}`} onClick={() => book.forget(t.id)}>
                          Let it go
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <PutAway now={now} />
          </div>
        )}
      </main>

      {!onlyThis && <Copies />}
      <Quail />
      <StatusLine fallback={main} />
    </>
  );
}
