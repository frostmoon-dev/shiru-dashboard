import { useRef, useState, type SubmitEvent } from 'react';
import { book } from '../lib/store';
import quail from '../assets/quail.webp';

/** The quail is always in the corner, so a thought can be put down without leaving what is in front. */
export function Quail() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [words, setWords] = useState('');
  const [error, setError] = useState(false);

  const keep = (e: SubmitEvent) => {
    e.preventDefault();
    if (!words.trim()) return setError(true);
    book.think(words.trim());
    setWords('');
    dialog.current?.close();
  };
  return (
    <>
      <button className="quail" type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <span className="quail__label">Tell the quail</span>
        <img src={quail.src} width={quail.width} height={quail.height} alt="" />
      </button>
      <dialog className="note" data-tone="paper" ref={dialog} aria-labelledby="note-title" onClose={() => setError(false)}>
        <form className="form" noValidate onSubmit={keep}>
          <h2 id="note-title">Put it down here</h2>
          <div className="field">
            <label htmlFor="note-words">What crossed your mind?</label>
            <input
              id="note-words"
              value={words}
              autoComplete="off"
              aria-invalid={error}
              aria-describedby={error ? 'note-error' : undefined}
              onChange={(e) => {
                setWords(e.target.value);
                setError(false);
              }}
            />
            {error && (
              <p className="error" id="note-error">
                Write a few words first.
              </p>
            )}
          </div>
          <div className="form__actions">
            <button className="btn btn--solid" type="submit">
              Leave it with the quail
            </button>
            <button className="btn" type="button" onClick={() => dialog.current?.close()}>
              Never mind
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
