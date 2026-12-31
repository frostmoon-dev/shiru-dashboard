import { useEffect, useId, useRef, useState, type ReactNode, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { useEditing } from '../app/form';
import { dayKey, shortDate } from '../lib/dates';
import {
  COLUMNS,
  blank,
  byDay,
  inMonth,
  often,
  homeRegion,
  listsOf,
  openDays,
  otherCategory,
  parseHours,
  regionOf,
  rowsFor,
  suggestCategory,
  textFor,
  total,
  type Draft,
  type Entry,
  type Hours,
  type Lists,
} from '../lib/hours';
import { book, putAway, save, setUpFrom, useBook } from '../lib/store';

const at = (date: string) => new Date(`${date}T12:00:00`);
const day = (date: string) => shortDate(at(date));
const monthName = (month: string) => at(`${month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const beside = (month: string, by: number) => dayKey(new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + by, 1)).slice(0, 7);
const count = (n: number) => (n === 1 ? '1 entry' : `${n} entries`);
/** The library that reads and writes Excel comes over only when it is needed. */
const excel = () => import('../lib/excel');

function Labelled({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: (ids: FieldIds) => ReactNode;
}) {
  const id = useId();
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error !== undefined, 'aria-describedby': described || undefined })}
      {hint && (
        <p className="field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
interface FieldIds {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

/* ---------- Bringing the lists in ---------- */
function FilePicker({ label, onRead }: { label: string; onRead: (lists: Lists, names: string[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const chosen = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setProblem('');
    const found = await excel()
      .then((x) => x.listsFrom(file))
      .catch(() => 'The part that reads Excel did not load. Check your connection, then choose the file again.');
    setBusy(false);
    // so choosing the same file again still counts as a change
    input.current!.value = '';
    if (typeof found === 'string') setProblem(found);
    else onRead(found.lists, found.names);
  };
  return (
    <>
      <div className="form__actions">
        <button className="btn" type="button" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Reading it' : label}
        </button>
        <input
          ref={input}
          type="file"
          accept=".xlsx"
          aria-label="The Excel timesheet"
          hidden
          onChange={(e) => void chosen(e.target.files?.[0])}
        />
      </div>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

function WhoForm({ lists, names, hours, close }: { lists: Lists | null; names: string[]; hours: Hours; close: () => void }) {
  const { regions } = listsOf({ lists });
  const [worker, setWorker] = useState(hours.worker);
  const [department, setDepartment] = useState(hours.department);
  const [home, setHome] = useState(homeRegion(hours, listsOf({ lists })));
  const [full, setFull] = useState(String(hours.fullDay));
  const [errors, setErrors] = useState<{ worker?: string; full?: string }>({});
  const listed = names.length === 0 || names.includes(worker.trim());
  const submit = (e: SubmitEvent) => {
    e.preventDefault();
    const fullDay = parseHours(full);
    const found = {
      worker: worker.trim() ? undefined : 'Write your name as the work file spells it.',
      full: fullDay ? undefined : 'Write hours like 8 or 8.5.',
    };
    setErrors(found);
    if (found.worker || !fullDay) return;
    book.setUpHours({ lists, worker: worker.trim(), department: department.trim(), home, fullDay });
    close();
  };
  return (
    <form className="form" noValidate onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && close?.()}>
      <Labelled
        label="Your full name"
        error={errors.worker}
        hint={
          worker.trim() && !listed
            ? 'This is not in the file’s list of names. The file may not count it.'
            : 'As the work file spells it. It goes in every row.'
        }
      >
        {(ids) => <input {...ids} list="names" autoComplete="off" autoFocus value={worker} onChange={(e) => setWorker(e.target.value)} />}
      </Labelled>
      <datalist id="names">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <Labelled label="Your department" hint="Written as the requester when you are away.">
        {(ids) => <input {...ids} autoComplete="off" value={department} onChange={(e) => setDepartment(e.target.value)} />}
      </Labelled>
      <Labelled label="Your own region, for days away">
        {(ids) => (
          <select {...ids} value={home} onChange={(e) => setHome(e.target.value)}>
            {regions.map((r) => (
              <option key={r.name}>{r.name}</option>
            ))}
          </select>
        )}
      </Labelled>
      <Labelled label="Hours in a full day" error={errors.full}>
        {(ids) => <input {...ids} inputMode="decimal" autoComplete="off" value={full} onChange={(e) => setFull(e.target.value)} />}
      </Labelled>
      <div className="form__actions">
        <button className="btn btn--solid" type="submit">
          Save my details
        </button>
        <button className="btn" type="button" onClick={close}>
          Leave it as it was
        </button>
      </div>
    </form>
  );
}

/* ---------- Writing an entry ---------- */
type Problems = Partial<Record<keyof Draft, string>>;
function check(d: Draft): Problems {
  const found: Problems = {};
  if (!d.date) found.date = 'Choose a day.';
  if (!d.detail.trim()) found.detail = 'Write a few words first.';
  if (!parseHours(d.hours)) found.hours = 'Write hours like 1 or 1.5.';
  if (!d.category) found.category = 'Choose one.';
  if (!d.region) found.region = 'Choose one.';
  if (!d.system) found.system = 'Choose one.';
  if (!d.result.trim()) found.result = 'Write how it went, even one word.';
  return found;
}

function EntryForm({ hours, start, day: chosen, onDay, entry, close }: EntryFormProps) {
  const lists = listsOf(hours);
  const [draft, setDraft] = useState<Draft>(start);
  const [errors, setErrors] = useState<Problems>({});
  const form = useRef<HTMLFormElement>(null);
  const names = useId();
  // what the person has chosen by hand in this entry is never changed for them
  const [byHand, setByHand] = useState<ReadonlySet<keyof Draft>>(new Set(entry ? (['category', 'region'] as const) : []));
  const [guessed, setGuessed] = useState<{ category?: string; region?: string }>({});
  const set = (change: Partial<Draft>) => {
    const next = { ...draft, ...change };
    const guess = { ...guessed };
    const hand = new Set(byHand);
    for (const key of ['category', 'region'] as const)
      if (key in change) {
        hand.add(key);
        delete guess[key];
      }
    if (('detail' in change || 'devops' in change) && !hand.has('category')) {
      const category = suggestCategory(lists, next);
      if (category) next.category = category;
      if (category) guess.category = 'Chosen from your words. Change it if it is wrong.';
      else delete guess.category;
    }
    if ('requester' in change && !hand.has('region')) {
      const region = regionOf(hours.entries, next.requester);
      if (region) next.region = region;
      if (region) guess.region = `As last time for ${next.requester.trim()}.`;
      else delete guess.region;
    }
    setDraft(next);
    setByHand(hand);
    setGuessed(guess);
    const touched = Object.keys(next).filter((k) => next[k as keyof Draft] !== draft[k as keyof Draft]);
    setErrors({ ...errors, ...Object.fromEntries(touched.map((k) => [k, undefined])) });
    if (change.date) onDay?.(change.date);
  };
  // the day can also be chosen from outside, by pressing one that has room
  useEffect(() => {
    if (chosen) setDraft((d) => (d.date === chosen ? d : { ...d, date: chosen }));
  }, [chosen]);

  const submit = (e: SubmitEvent) => {
    e.preventDefault();
    const found = check(draft);
    if (Object.keys(found).length) {
      // the messages first, so the first field they belong to can be found
      flushSync(() => setErrors(found));
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    const clean = {
      ...draft,
      detail: draft.detail.trim(),
      result: draft.result.trim(),
      requester: draft.requester.trim(),
      devops: draft.devops.trim().replace(/^#/, ''),
    };
    const words = { ...clean, hours: parseHours(draft.hours)! };
    if (entry) {
      book.changeEntry(entry.id, words);
      return close?.();
    }
    book.logHours([words]);
    setDraft({ ...clean, detail: '', hours: '', devops: '', result: 'Completed' });
    setByHand(new Set());
    setGuessed({});
    form.current?.querySelector<HTMLElement>('[name="detail"]')?.focus();
  };
  const requesters = [...new Set(hours.entries.map((e) => e.requester).filter(Boolean))];
  const results = [...new Set(['Completed', 'In progress', ...hours.entries.map((e) => e.result).filter(Boolean)])];
  const select = (key: 'category' | 'region' | 'system', label: string, options: string[]) => (
    <Labelled label={label} error={errors[key]} hint={key === 'system' ? undefined : guessed[key]}>
      {(ids) => (
        <select {...ids} name={key} value={draft[key]} onChange={(e) => set({ [key]: e.target.value })}>
          <option value="">Choose one</option>
          {/* an entry from before the lists changed keeps its own word */}
          {draft[key] && !options.includes(draft[key]) && <option>{draft[key]}</option>}
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      )}
    </Labelled>
  );
  const input = (key: 'detail' | 'requester' | 'devops' | 'result', label: string, more: { list?: string; inputMode?: 'numeric' } = {}) => (
    <Labelled label={label} error={errors[key]}>
      {(ids) => (
        <input {...ids} {...more} name={key} autoComplete="off" value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} />
      )}
    </Labelled>
  );

  return (
    <form className="form entry" noValidate ref={form} onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && close?.()}>
      {/* in the order of the sheet's columns; the ones left out fill themselves in */}
      {select('category', 'Category', lists.categories)}
      <div className="form form--pair">
        {select(
          'system',
          'System',
          lists.systems.map((s) => s.name),
        )}
        {input('requester', 'Requester, if any', { list: `${names}-who` })}
        <Labelled label="Date" error={errors.date}>
          {(ids) => <input {...ids} type="date" name="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />}
        </Labelled>
        {input('devops', 'DevOps No, if any', { inputMode: 'numeric' })}
      </div>
      {input('detail', 'Task detail')}
      {input('result', 'Result', { list: `${names}-result` })}
      <div className="entry__hours">
        <Labelled label="Work hours" error={errors.hours}>
          {(ids) => (
            <input
              {...ids}
              name="hours"
              inputMode="decimal"
              autoComplete="off"
              value={draft.hours}
              onChange={(e) => set({ hours: e.target.value })}
            />
          )}
        </Labelled>
        <div className="entry__quick" role="group" aria-label="Hours in one press">
          {['0.5', '1', '2', '4'].map((h) => (
            <button
              className="btn"
              type="button"
              key={h}
              aria-label={`${h} hours`}
              aria-pressed={draft.hours === h}
              onClick={() => set({ hours: h })}
            >
              {h}
            </button>
          ))}
        </div>
      </div>
      {select(
        'region',
        'Region/Area',
        lists.regions.map((r) => r.name),
      )}
      <datalist id={`${names}-who`}>
        {requesters.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
      <datalist id={`${names}-result`}>
        {results.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
      <p className="field__hint">No, System (displayed), Worker full name and Task code fill themselves in.</p>
      <div className="form__actions">
        <button className="btn btn--solid" type="submit">
          {entry ? 'Save the change' : 'Write it down'}
        </button>
        {entry && (
          <>
            <button className="btn" type="button" onClick={close}>
              Leave it as it was
            </button>
            <button className="link" type="button" onClick={() => book.removeEntry(entry.id)}>
              Remove
            </button>
          </>
        )}
      </div>
    </form>
  );
}
interface EntryFormProps {
  hours: Hours;
  start: Draft;
  day?: string;
  onDay?: (date: string) => void;
  entry?: Entry;
  close?: () => void;
}

/** Everything that can be written in one press: what comes back often, work finished on Today, and days away. */
function OnePress({ hours, date, onUse }: { hours: Hours; date: string; onUse: (detail: string) => void }) {
  const b = useBook().book;
  const again = often(hours.entries, 4);
  const written = new Set(hours.entries.filter((e) => e.date === date).map((e) => e.detail.toLowerCase()));
  const finished = putAway(b).filter((t) => dayKey(new Date(t.done)) === date && !written.has(t.title.toLowerCase()));
  const base = blank(hours, date);
  const away = (detail: string, share: number) =>
    book.logHours([
      {
        ...base,
        region: homeRegion(hours, listsOf(hours)),
        category: otherCategory(listsOf(hours)),
        requester: hours.department,
        detail,
        result: detail,
        devops: '',
        hours: hours.fullDay * share,
      },
    ]);
  return (
    <>
      {again.length > 0 && (
        <div className="again" role="group" aria-labelledby="often-title">
          <p id="often-title">Again, on {day(date)}</p>
          {again.map((e) => (
            <button
              className="btn"
              type="button"
              key={e.id}
              aria-label={`Write again: ${e.detail}, ${e.hours} hours`}
              onClick={() => {
                const { id: _, ...words } = e;
                book.logHours([{ ...words, date }]);
              }}
            >
              {e.detail}, {e.hours} h
            </button>
          ))}
        </div>
      )}
      {finished.length > 0 && (
        <div className="again" role="group" aria-labelledby="finished-title">
          <p id="finished-title">Finished on Today, not written here yet</p>
          {finished.slice(0, 5).map((t) => (
            <button className="btn" type="button" key={t.id} aria-label={`Fill in: ${t.title}`} onClick={() => onUse(t.title)}>
              {t.title}
            </button>
          ))}
        </div>
      )}
      <details className="away">
        <summary>Away on {day(date)}?</summary>
        <div className="again" role="group" aria-label="A day away">
          {(
            [
              ['Holiday', 1],
              ['Annual leave', 1],
              ['Half leave', 0.5],
              ['Medical leave', 1],
            ] as const
          ).map(([name, share]) => (
            <button className="btn" type="button" key={name} onClick={() => away(name, share)}>
              {name}
            </button>
          ))}
        </div>
      </details>
    </>
  );
}

/* ---------- Reading them back ---------- */
function EntryLine({ entry: e, hours, today }: { entry: Entry; hours: Hours; today: string }) {
  const { editing, open, close, button } = useEditing();
  if (editing)
    return (
      <li className="line">
        <EntryForm hours={hours} start={{ ...e, hours: String(e.hours) }} entry={e} close={close} />
      </li>
    );
  return (
    <li className="line">
      <p className="line__words">
        {e.hours} h, {e.detail}
        <span className="line__step">
          {[e.requester ? `${e.region}, for ${e.requester}` : e.region, e.devops && `DevOps ${e.devops}`, e.result && `Result: ${e.result}`]
            .filter(Boolean)
            .join(', ')}
        </span>
      </p>
      <div className="line__actions">
        <button className="link" type="button" aria-label={`Change: ${e.detail}, ${day(e.date)}`} ref={button} onClick={open}>
          Change
        </button>
        {e.date !== today && (
          <button
            className="link"
            type="button"
            aria-label={`Same again today: ${e.detail}, ${day(e.date)}`}
            onClick={() => {
              const { id: _, ...words } = e;
              book.logHours([{ ...words, date: today }]);
            }}
          >
            Same again today
          </button>
        )}
        <button className="link" type="button" aria-label={`Remove: ${e.detail}, ${day(e.date)}`} onClick={() => book.removeEntry(e.id)}>
          Remove
        </button>
      </div>
    </li>
  );
}

/** The rows as the work file will have them, so nothing about the copy is a surprise. */
function Sheet({ hours, entries, label }: { hours: Hours; entries: Entry[]; label: string }) {
  return (
    <div className="sheet" role="region" aria-label={label} tabIndex={0}>
      <table>
        <thead>
          <tr>
            {COLUMNS.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rowsFor(hours, entries).map((row) => (
            <tr key={String(row[0])}>
              {row.map((value, i) => (
                <td key={COLUMNS[i]}>{value instanceof Date ? value.toISOString().slice(0, 10).replaceAll('-', '/') : value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ExportAndClear({ hours, month }: { hours: Hours; month: string }) {
  const [asking, setAsking] = useState<'month' | 'all' | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const here = inMonth(hours.entries, month);
  const others = hours.entries.length > here.length;
  const scope = asking === 'all' ? hours.entries : here;
  const words = asking === 'all' ? 'every month' : monthName(month);

  const toExcel = async (entries: Entry[], name: string) => {
    setFailed(false);
    try {
      save(`${name}.xlsx`, await (await excel()).excelFrom(hours, entries));
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  };
  const copy = () =>
    navigator.clipboard.writeText(textFor(hours, here)).then(
      () => setCopied('yes'),
      () => setCopied('no'),
    );
  const clear = () => {
    book.clearHours(asking === 'all' ? null : month);
    setAsking(null);
  };
  return (
    <section className="wall__wide" aria-labelledby="export-title">
      <h2 id="export-title">Excel</h2>
      {asking ? (
        <div className="form" role="group" aria-labelledby="clear-question">
          <p id="clear-question">
            Clear {words}? That takes {count(scope.length)} out of this book.
          </p>
          <div className="form__actions">
            <button
              className="btn btn--solid"
              type="button"
              autoFocus
              onClick={async () => (await toExcel(scope, asking === 'all' ? 'timesheet-all' : `timesheet-${month}`)) && clear()}
            >
              Download, then clear
            </button>
            <button className="btn" type="button" onClick={clear}>
              Clear without a file
            </button>
            <button className="btn" type="button" onClick={() => setAsking(null)}>
              Keep {scope.length === 1 ? 'it' : 'them'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="quiet">
            {here.length
              ? `${monthName(month)}: ${count(here.length)}, ${total(here)} hours.`
              : `Nothing is written for ${monthName(month)} yet.`}
          </p>
          {here.length > 0 && !hours.worker && <p>Your name is not in these rows yet. Add it under Your details, below.</p>}
          <div className="form__actions">
            <button className="btn btn--solid" type="button" disabled={!here.length} onClick={() => void copy()}>
              Copy all 13 columns
            </button>
            <button className="btn" type="button" disabled={!here.length} onClick={() => void toExcel(here, `timesheet-${month}`)}>
              Download {monthName(month)}
            </button>
            <button className="btn" type="button" disabled={!here.length} onClick={() => setAsking('month')}>
              Clear {monthName(month)}
            </button>
            {others && (
              <button className="link" type="button" onClick={() => setAsking('all')}>
                Clear every month
              </button>
            )}
          </div>
        </>
      )}
      <p role="status">
        {copied === 'yes' &&
          !asking &&
          'Copied. In the work file, find the first row with no Category, click its No cell in column A, then paste.'}
        {copied === 'no' && !asking && 'This browser would not let me copy. Download the file instead.'}
      </p>
      {failed && (
        <p className="error" role="alert">
          The Excel file could not be made, so nothing was cleared. Check your connection and try again.
        </p>
      )}
      {here.length > 0 && <Sheet hours={hours} entries={here} label={`${monthName(month)}, as it goes into the work file`} />}
      {here.length > 0 && <p className="quiet sheet__slide">Slide the table sideways to see every column.</p>}
    </section>
  );
}

function Settings({ hours }: { hours: Hours }) {
  const { editing, open, close, button } = useEditing();
  const [fresh, setFresh] = useState<{ lists: Lists; names: string[] } | null>(null);
  const done = () => {
    setFresh(null);
    close();
  };
  if (editing || fresh)
    return (
      <section aria-labelledby="who-title">
        <h2 id="who-title">Your details</h2>
        <WhoForm lists={fresh?.lists ?? hours.lists} names={fresh?.names ?? []} hours={hours} close={done} />
      </section>
    );
  return (
    <section aria-labelledby="who-title">
      <h2 id="who-title">Your details</h2>
      <p>
        {hours.worker
          ? `${[hours.worker, hours.department, homeRegion(hours, listsOf(hours))].filter(Boolean).join(', ')}. `
          : 'Your name goes in every row you copy or download. '}
        A full day is {hours.fullDay} hours.
      </p>
      <button className="btn" type="button" ref={button} onClick={open}>
        {hours.worker ? 'Change my details' : 'Add my details'}
      </button>
      <p className="quiet">
        {hours.lists ? 'The dropdowns use the wording of your work file.' : 'The dropdowns use plain wording.'} To match a work file, read
        its lists. Your entries stay.
      </p>
      <FilePicker label="Read lists from an Excel file" onRead={(lists, names) => setFresh({ lists, names })} />
    </section>
  );
}

export default function HoursPage({ now }: { now: Date }) {
  const { hours } = useBook().book;
  const today = dayKey(now);
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [broken, setBroken] = useState(false);
  // a private link brings the workplace's own lists, then leaves the address bar
  useEffect(() => {
    const read = () => {
      if (!location.hash.startsWith('#lists=')) return;
      const set = setUpFrom(location.hash);
      history.replaceState(null, '', location.pathname);
      setBroken(!set);
      if (set) book.setUpHours(set, 'Your work lists are in place.');
    };
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);
  // a new start means a new form: it is filled in from outside, or the lists have changed
  const [use, setUse] = useState({ detail: '', n: 0 });
  const paper = useRef<HTMLElement>(null);

  const Heading = (
    <div className="desk__date">
      <h1>Hours</h1>
      <p className="quiet">Your work timesheet</p>
    </div>
  );

  const goTo = (to: string) => {
    if (!to) return;
    setDate(to);
    setMonth(to.slice(0, 7));
  };
  const onDay = hours.entries.filter((e) => e.date === date);
  const sum = total(onDay);
  const open = openDays(hours, month, today).filter((d) => d.date !== date);
  const days = byDay(inMonth(hours.entries, month)).reverse();
  const pickDay = (to: string) => {
    goTo(to);
    paper.current?.scrollIntoView({ block: 'start' });
    paper.current?.querySelector<HTMLElement>('[name="detail"]')?.focus({ preventScroll: true });
  };

  return (
    <>
      <div className="desk">
        {Heading}
        <section className="one" data-tone="paper" aria-labelledby="write-title" ref={paper}>
          <h2 className="label" id="write-title">
            Write down
          </h2>
          {broken && (
            <p className="error" role="alert">
              That link was cut short, so nothing changed. Copy the whole link and open it again.
            </p>
          )}
          <OnePress hours={hours} date={date} onUse={(detail) => setUse({ detail, n: use.n + 1 })} />
          <EntryForm
            key={`${use.n}${JSON.stringify(hours.lists)}`}
            hours={hours}
            start={{ ...blank(hours, date), detail: use.detail }}
            day={date}
            onDay={goTo}
          />
        </section>

        <section className="panel" aria-labelledby="day-title">
          <h2 className="label" id="day-title">
            {date === today ? `Today, ${day(date)}` : day(date)}
          </h2>
          <p className="digits">
            {sum}
            <small> of {hours.fullDay} h</small>
          </p>
          <div className="clock__track" aria-hidden="true">
            <div className="clock__left" style={{ transform: `scaleX(${Math.min(1, sum / hours.fullDay)})` }} />
          </div>
          {onDay.length === 0 ? (
            <p className="quiet">Nothing written for this day yet.</p>
          ) : (
            <ul className="lines">
              {onDay.map((e) => (
                <EntryLine key={e.id} entry={e} hours={hours} today={today} />
              ))}
            </ul>
          )}
          {open.length > 0 && (
            <div className="again" role="group" aria-labelledby="open-title">
              <p id="open-title">Days with room left</p>
              {open.slice(-6).map((d) => (
                <button
                  className="btn"
                  type="button"
                  key={d.date}
                  aria-label={`Go to ${day(d.date)}, ${d.hours} hours written`}
                  onClick={() => pickDay(d.date)}
                >
                  {day(d.date)}, {d.hours} h
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="wall">
        <ExportAndClear key={month} hours={hours} month={month} />
        <section aria-labelledby="month-title">
          <h2 id="month-title">{monthName(month)}</h2>
          <div className="form__actions">
            <button className="btn" type="button" onClick={() => setMonth(beside(month, -1))}>
              {monthName(beside(month, -1))}
            </button>
            {month < today.slice(0, 7) && (
              <button className="btn" type="button" onClick={() => setMonth(beside(month, 1))}>
                {monthName(beside(month, 1))}
              </button>
            )}
          </div>
          {days.length === 0 ? (
            <p className="quiet">Nothing is written for this month.</p>
          ) : (
            days.map((d) => (
              <details key={d.date}>
                <summary>
                  {day(d.date)}, {total(d.entries)} h
                </summary>
                <ul className="lines">
                  {d.entries.map((e) => (
                    <EntryLine key={e.id} entry={e} hours={hours} today={today} />
                  ))}
                </ul>
              </details>
            ))
          )}
        </section>
        <Settings hours={hours} />
      </div>
    </>
  );
}
