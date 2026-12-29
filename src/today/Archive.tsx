import { dayKey, shortDate } from '../lib/dates';
import { book, putAway, useBook, type Task } from '../lib/store';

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
