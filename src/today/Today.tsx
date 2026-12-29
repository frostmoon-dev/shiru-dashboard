import { longDate, weekday } from '../lib/dates';
import { book, forLater, onDesk, TODAY_LIMIT, useBook } from '../lib/store';
import { PutAway } from './Archive';
import { Clock } from './Clock';
import { AddTask, TaskLine } from './Tasks';
import { TheOne } from './TheOne';

export default function Today({ now, only }: { now: Date; only: boolean }) {
  const { book: b } = useBook();
  const [front, ...waiting] = onDesk(b);
  const later = forLater(b);
  const full = waiting.length + (front ? 1 : 0) >= TODAY_LIMIT;

  return (
    <>
      <div className={only ? 'desk desk--only' : 'desk'}>
        <div className="desk__date">
          <h1>{weekday(now)}</h1>
          <p className="quiet">{longDate(now)}</p>
        </div>

        <TheOne task={front} hasLater={later.length > 0} />
        <Clock timer={b.timer} chime={b.chime} />

        {!only && front && (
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

      {!only && (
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
    </>
  );
}
