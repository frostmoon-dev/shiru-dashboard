import { lazy, Suspense, useEffect, useRef, useState, type MouseEvent } from 'react';
import { planYear, yearLine } from '../lib/dates';
import { download, unreadableCopy, useBook } from '../lib/store';
import { Copies } from './Copies';
import { Quail } from './Quail';
import { StatusLine } from './StatusLine';
import HoursPage from '../hours/HoursPage';
import MoneyPage from '../money/MoneyPage';
import ProjectsPage from '../projects/ProjectsPage';
import WeightPage from '../weight/WeightPage';
import YearPage from '../year/YearPage';
import { TimeLeft } from '../today/Clock';
import Today from '../today/Today';

const NotLoaded = () => (
  <p className="opening" role="alert">
    This page did not load. Check your connection, then refresh. Nothing you wrote is lost.
  </p>
);
// The planets are a lot of arithmetic, so they come over only when this page is opened.
const SkyPage = lazy(() => import('../sky/SkyPage').catch(() => ({ default: NotLoaded })));

const PAGES = [
  { href: '/', name: 'Today', title: 'Today, in the day book' },
  { href: '/hours/', name: 'Hours', title: 'Hours, in the day book' },
  { href: '/money/', name: 'Money', title: 'Money, in the day book' },
  { href: '/weight/', name: 'Weight', title: 'Weight, in the day book' },
  { href: '/sky/', name: 'Sky', title: 'Sky, in the day book' },
  { href: '/projects/', name: 'Projects', title: 'Projects, in the day book' },
  { href: '/year/', name: 'Year', title: 'The year, in the day book' },
] as const;
const pageAt = (path: string) => PAGES.find((p) => p.href !== '/' && path.startsWith(p.href.slice(0, -1))) ?? PAGES[0];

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

/**
 * Every page has a file of its own, but moving between them happens here without a reload: a reload would
 * silence the bell that is already booked for the end of a countdown.
 */
export default function App() {
  const { book, storage } = useBook();
  const now = useToday();
  const [page, setPage] = useState(() => pageAt(location.pathname));
  const [onlyThis, setOnlyThis] = useState(false);
  const main = useRef<HTMLElement>(null);
  const only = onlyThis && page.name === 'Today';

  useEffect(() => {
    const back = () => setPage(pageAt(location.pathname));
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  const show = (to: (typeof PAGES)[number]) => {
    if (to !== page) history.pushState(null, '', to.href);
    setPage(to);
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  };
  const turnTo = (e: MouseEvent, to: (typeof PAGES)[number]) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    show(to);
  };

  return (
    <>
      <header className="bar">
        {!only && (
          <nav className="bar__pages" aria-label="Day book">
            {PAGES.map((p) => (
              <a key={p.href} href={p.href} aria-current={p === page ? 'page' : undefined} onClick={(e) => turnTo(e, p)}>
                {p.name === 'Year' ? planYear(now) : p.name}
              </a>
            ))}
          </nav>
        )}
        <p className="bar__year">{yearLine(now)}</p>
        <TimeLeft timer={book.timer} title={page.title} />
        {page.name === 'Today' && (
          <button className="btn bar__only" type="button" onClick={() => setOnlyThis(!onlyThis)}>
            {only ? 'Bring the rest back' : 'Show only one thing'}
          </button>
        )}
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
        {page.name === 'Today' && <Today now={now} only={only} />}
        {page.name === 'Hours' && <HoursPage now={now} />}
        {page.name === 'Money' && <MoneyPage now={now} />}
        {page.name === 'Weight' && <WeightPage now={now} />}
        {page.name === 'Projects' && <ProjectsPage />}
        {page.name === 'Year' && <YearPage now={now} goToToday={() => show(PAGES[0])} />}
        {page.name === 'Sky' && (
          <Suspense
            fallback={
              <p className="opening" role="status">
                Looking up.
              </p>
            }
          >
            <SkyPage now={now} />
          </Suspense>
        )}
      </main>

      {!only && <Copies />}
      <Quail />
      <StatusLine fallback={main} />
    </>
  );
}
