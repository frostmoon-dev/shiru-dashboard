import { useRef, useState, type ChangeEvent } from 'react';
import { book, downloadBook } from '../lib/store';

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
