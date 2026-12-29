import { useState } from 'react';
import { book, type Task } from '../lib/store';
import butterfly from '../assets/butterfly.webp';
import { AddTask, EditTask } from './Tasks';

/** The sheet of paper: whatever is in front, and nothing else. */
export function TheOne({ task, hasLater }: { task: Task | undefined; hasLater: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  // counts finished tasks since the page opened; each one sends the butterfly around once
  const [flights, setFlights] = useState(0);

  return (
    <section className="one" data-tone="paper" aria-labelledby="one-title">
      <img
        key={flights}
        className={flights ? 'one__butterfly is-flying' : 'one__butterfly'}
        src={butterfly.src}
        width={butterfly.width}
        height={butterfly.height}
        alt=""
      />
      <h2 className="label" id="one-title">
        The one thing
      </h2>
      {/* a new key is a new sheet of paper, which settles into place */}
      <div className="one__sheet" key={task?.id ?? 'empty'}>
        {!task ? (
          <>
            <p className="one__task one__task--none">Nothing on the desk.</p>
            <p>{hasLater ? 'Rest, bring one thing over from Later, or write down something new.' : 'Rest, or write down one thing.'}</p>
            <AddTask full={false} />
          </>
        ) : editing === task.id ? (
          <EditTask task={task} close={() => setEditing(null)} />
        ) : (
          <>
            <p className="one__task">{task.title}</p>
            {task.step && <p className="one__step">First, {task.step}</p>}
            <div className="form__actions">
              <button
                className="btn btn--solid"
                type="button"
                onClick={() => {
                  setFlights(flights + 1);
                  book.finish(task.id);
                }}
              >
                Done
              </button>
              <button className="btn" type="button" onClick={() => book.notNow(task.id)}>
                Not now
              </button>
              <button className="link" type="button" aria-label={`Change: ${task.title}`} onClick={() => setEditing(task.id)}>
                Change
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
