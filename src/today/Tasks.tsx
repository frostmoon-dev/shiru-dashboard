import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { book, type Task } from '../lib/store';

type Action = [label: string, run: (id: string) => void];

/** One task on a line: tick it, change it, or move it. */
export function TaskLine({ task, actions }: { task: Task; actions: Action[] }) {
  const [editing, setEditing] = useState(false);
  const change = useRef<HTMLButtonElement>(null);
  const close = () => {
    setEditing(false);
    // the button only exists again after this render
    requestAnimationFrame(() => change.current?.focus());
  };
  if (editing) {
    return (
      <li className="line">
        <EditTask task={task} close={close} />
      </li>
    );
  }
  return (
    <li className="line">
      <label className="tick">
        <input type="checkbox" checked={false} onChange={() => book.finish(task.id)} />
        <span className="line__words">
          {task.title}
          {task.step && <span className="line__step">First, {task.step}</span>}
        </span>
      </label>
      <div className="line__actions">
        {actions.map(([label, run]) => (
          <button className="link" type="button" aria-label={`${label}: ${task.title}`} key={label} onClick={() => run(task.id)}>
            {label}
          </button>
        ))}
        <button className="link" type="button" aria-label={`Change: ${task.title}`} ref={change} onClick={() => setEditing(true)}>
          Change
        </button>
      </div>
    </li>
  );
}

export function EditTask({ task, close }: { task: Task; close: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [step, setStep] = useState(task.step);
  const [error, setError] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.select(), []);

  const save = (e: SubmitEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(true);
      first.current?.focus();
      return;
    }
    book.edit(task.id, title.trim(), step.trim());
    close();
  };
  return (
    <form className="form" noValidate onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div className="field">
        <label htmlFor={`t-${task.id}`}>Task</label>
        <input
          id={`t-${task.id}`}
          ref={first}
          value={title}
          autoComplete="off"
          aria-invalid={error}
          aria-describedby={error ? `e-${task.id}` : undefined}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(false);
          }}
        />
        {error && (
          <p className="error" id={`e-${task.id}`}>
            It needs a few words. To delete it, press Remove.
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor={`s-${task.id}`}>First small step, if it helps</label>
        <input id={`s-${task.id}`} value={step} autoComplete="off" onChange={(e) => setStep(e.target.value)} />
      </div>
      <div className="form__actions">
        <button className="btn btn--solid" type="submit">
          Save the change
        </button>
        <button className="btn" type="button" onClick={close}>
          Leave it as it was
        </button>
        <button className="link" type="button" onClick={() => book.remove(task.id)}>
          Remove
        </button>
      </div>
    </form>
  );
}

export function AddTask({ full }: { full: boolean }) {
  const [title, setTitle] = useState('');
  const [step, setStep] = useState('');
  const [error, setError] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    first.current?.focus();
    if (!title.trim()) return setError(true);
    book.add(title.trim(), step.trim());
    setTitle('');
    setStep('');
  };
  return (
    <form className="form form--add" noValidate onSubmit={add}>
      <div className="field">
        <label htmlFor="add-title">What needs doing?</label>
        <input
          id="add-title"
          ref={first}
          value={title}
          autoComplete="off"
          aria-invalid={error}
          aria-describedby={error ? 'add-error' : undefined}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(false);
          }}
        />
        {error && (
          <p className="error" id="add-error">
            Write a few words first.
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="add-step">First small step, if it helps</label>
        <input id="add-step" value={step} autoComplete="off" onChange={(e) => setStep(e.target.value)} />
      </div>
      <button className="btn" type="submit">
        {full ? 'Add it to Later' : 'Put it on the desk'}
      </button>
    </form>
  );
}
