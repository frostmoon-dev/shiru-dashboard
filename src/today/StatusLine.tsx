import { useEffect, useRef, type RefObject } from 'react';
import { book, useBook } from '../lib/store';

/** Says what just happened and offers to take it back. It waits to be dismissed, so nobody has to be quick. */
export function StatusLine({ fallback }: { fallback: RefObject<HTMLElement | null> }) {
  const { status } = useBook();
  const line = useRef<HTMLDivElement>(null);
  const spoke = useRef(false);

  useEffect(() => {
    // nothing has happened yet: a page that has just opened keeps the browser's own starting point
    if (!status && !spoke.current) return;
    spoke.current = true;
    // The pressed button often leaves with its task. Without this, a keyboard starts again from the top.
    if (document.activeElement !== document.body) return;
    (status ? line.current : fallback.current)?.focus({ preventScroll: true });
  }, [status, fallback]);

  return (
    <div className="status" data-empty={!status} ref={line} tabIndex={-1}>
      <p role="status">{status && <span key={status.n}>{status.text}</span>}</p>
      {status?.undo && (
        <button className="link" type="button" onClick={book.undo}>
          Undo
        </button>
      )}
      {status && (
        <button className="link" type="button" aria-label="Close this message" onClick={book.hush}>
          Close
        </button>
      )}
    </div>
  );
}
