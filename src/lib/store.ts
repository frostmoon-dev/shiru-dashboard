import { useSyncExternalStore } from 'react';
import { foodSummary, kcal, kg, type Body, type Food, type Weight } from './body';
import { dayKey, shortDate } from './dates';
import type { Birth } from './sky';
import { STATUSES, type Project, type Repo } from './projects';
import type { Entry, Hours, Lists } from './hours';
import type { Intention, Offer, Year } from './year';
import { RM, summary, type Bill, type Money, type Spend } from './money';

/** Three at most on the desk: the one in front and two waiting. */
export const TODAY_LIMIT = 3;
const KEY = 'daybook:v1';
const UNREADABLE_KEY = 'daybook:unreadable';

export interface Task {
  id: string;
  title: string;
  /** The first small step. Empty when none was given. */
  step: string;
  where: 'today' | 'later';
  /** ISO time it was put away, or null while it is still open. */
  done: string | null;
}
export interface Thought {
  id: string;
  text: string;
}
/** Running while `endsAt` is set; paused while `left` is set. Both are milliseconds. */
export interface Timer {
  endsAt: number | null;
  left: number | null;
  /** The whole length it was set for. 0 in books saved before the digital clock, which did not keep it. */
  total: number;
}
export interface Book {
  v: 1;
  tasks: Task[];
  thoughts: Thought[];
  timer: Timer | null;
  chime: boolean;
  /** Null until it is set up, and in books saved before the Money page. */
  money: Money | null;
  body: Body;
  /** Null until the person draws their chart. */
  birth: Birth | null;
  /** In the person's own order: the first one being worked on is the one in front. */
  projects: Project[];
  year: Year;
  hours: Hours;
}
interface Snapshot {
  book: Book;
  /** What just happened, for the status line. `n` changes each time, so repeats are announced again. */
  status: { text: string; n: number; undo: Book | null } | null;
  storage: 'ok' | 'blocked' | 'unreadable';
}

const EMPTY: Book = {
  v: 1,
  tasks: [],
  thoughts: [],
  timer: null,
  chime: true,
  money: null,
  body: { goal: null, limit: null, weights: [], foods: [] },
  birth: null,
  projects: [],
  year: { intentions: [], days: [] },
  hours: { lists: null, worker: '', department: '', home: '', fullDay: 8, entries: [] },
};

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const text = (x: unknown) => typeof x === 'string';
const numberOrNull = (x: unknown) => x === null || (typeof x === 'number' && Number.isFinite(x));

const isTask = (t: unknown): t is Task =>
  isObject(t) &&
  text(t.id) &&
  text(t.title) &&
  text(t.step) &&
  (t.where === 'today' || t.where === 'later') &&
  (t.done === null || (typeof t.done === 'string' && !Number.isNaN(Date.parse(t.done))));
const isThought = (t: unknown): t is Thought => isObject(t) && text(t.id) && text(t.text);
const isTimer = (t: unknown): t is Omit<Timer, 'total'> & { total?: number } =>
  isObject(t) && numberOrNull(t.endsAt) && numberOrNull(t.left) && (t.total === undefined || Number.isFinite(t.total));

const whole = (x: unknown) => Number.isSafeInteger(x) && (x as number) >= 0;
const isDate = (x: unknown) => typeof x === 'string' && !Number.isNaN(Date.parse(x));
const isBill = (b: unknown): b is Bill =>
  isObject(b) && text(b.id) && text(b.name) && whole(b.amount) && (b.paid === null || isDate(b.paid));
const isSpend = (s: unknown): s is Spend => isObject(s) && text(s.id) && whole(s.amount) && text(s.note) && isDate(s.at);
const isMoney = (m: unknown): m is Money =>
  isObject(m) &&
  whole(m.income) &&
  Number.isInteger(m.payday) &&
  (m.payday as number) >= 1 &&
  (m.payday as number) <= 31 &&
  Array.isArray(m.bills) &&
  m.bills.every(isBill) &&
  Array.isArray(m.spends) &&
  m.spends.every(isSpend);

const isWeight = (w: unknown): w is Weight => isObject(w) && text(w.id) && whole(w.grams) && isDate(w.at);
const isFood = (f: unknown): f is Food => isObject(f) && text(f.id) && whole(f.kcal) && text(f.note) && isDate(f.at);
const isBody = (b: unknown): b is Body =>
  isObject(b) &&
  (b.goal === null || whole(b.goal)) &&
  (b.limit === null || whole(b.limit)) &&
  Array.isArray(b.weights) &&
  b.weights.every(isWeight) &&
  Array.isArray(b.foods) &&
  b.foods.every(isFood);

const isZone = (z: unknown) => {
  try {
    return typeof z === 'string' && Boolean(new Intl.DateTimeFormat('en', { timeZone: z }));
  } catch {
    return false;
  }
};
const isBirth = (b: unknown): b is Birth =>
  isObject(b) &&
  text(b.date) &&
  /^\d{4}-\d\d-\d\d$/.test(b.date as string) &&
  isDate(b.date) &&
  text(b.time) &&
  /^(([01]\d|2[0-3]):[0-5]\d)?$/.test(b.time as string) &&
  isObject(b.place) &&
  text(b.place.name) &&
  Math.abs(Number(b.place.lat)) <= 90 &&
  Math.abs(Number(b.place.lng)) <= 180 &&
  isZone(b.place.zone);

const isProject = (p: unknown): p is Project =>
  isObject(p) &&
  text(p.id) &&
  text(p.name) &&
  text(p.step) &&
  typeof p.status === 'string' &&
  Object.hasOwn(STATUSES, p.status) &&
  // these become links, so a copy brought back may hold nothing but web addresses
  typeof p.link === 'string' &&
  /^(https?:\/\/.*)?$/.test(p.link) &&
  (p.repo === null || (typeof p.repo === 'string' && /^[\w.-]+\/[\w.-]+$/.test(p.repo))) &&
  (p.pushed === null || isDate(p.pushed));

const isIntention = (i: unknown): i is Intention => isObject(i) && text(i.id) && text(i.words) && text(i.step);
const isYear = (y: unknown): y is Year =>
  isObject(y) &&
  Array.isArray(y.intentions) &&
  y.intentions.every(isIntention) &&
  Array.isArray(y.days) &&
  y.days.every((d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d));

const isDay = (d: unknown) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && isDate(d);
const WORDS = ['id', 'category', 'system', 'requester', 'devops', 'detail', 'result', 'region'];
const isEntry = (e: unknown): e is Entry =>
  isObject(e) && isDay(e.date) && typeof e.hours === 'number' && e.hours > 0 && e.hours <= 24 && WORDS.every((k) => text(e[k]));
const isLists = (l: unknown): l is Lists =>
  isObject(l) &&
  text(l.sheet) &&
  Array.isArray(l.headings) &&
  l.headings.length === 13 &&
  l.headings.every(text) &&
  Array.isArray(l.categories) &&
  l.categories.length > 0 &&
  l.categories.every(text) &&
  Array.isArray(l.systems) &&
  l.systems.length > 0 &&
  l.systems.every((s) => isObject(s) && text(s.name) && text(s.shown)) &&
  Array.isArray(l.regions) &&
  l.regions.length > 0 &&
  l.regions.every((r) => isObject(r) && text(r.name) && text(r.code));
const isHours = (h: unknown): h is Hours =>
  isObject(h) &&
  (h.lists === null || isLists(h.lists)) &&
  text(h.worker) &&
  text(h.department) &&
  text(h.home) &&
  typeof h.fullDay === 'number' &&
  h.fullDay > 0 &&
  Array.isArray(h.entries) &&
  h.entries.every(isEntry);

type SetUp = Pick<Hours, 'lists' | 'worker' | 'department' | 'home' | 'fullDay'>;
/** Reads a private link's lists and details, written after the # so they are never sent to a server. Null if it is not whole. */
export function setUpFrom(hash: string): SetUp | null {
  try {
    const bytes = Uint8Array.from(
      atob(
        hash
          .replace(/^#lists=/, '')
          .replaceAll('-', '+')
          .replaceAll('_', '/'),
      ),
      (c) => c.charCodeAt(0),
    );
    const { lists, worker, department, home, fullDay } = JSON.parse(new TextDecoder().decode(bytes));
    const set = { lists, worker, department, home, fullDay };
    return isLists(lists) && isHours({ ...set, entries: [] }) ? set : null;
  } catch {
    return null;
  }
}

/** Returns null for anything that is not a whole, readable day book. */
export function parseBook(raw: string): Book | null {
  let x: unknown;
  try {
    x = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(x) || x.v !== 1 || typeof x.chime !== 'boolean') return null;
  if (!Array.isArray(x.tasks) || !x.tasks.every(isTask)) return null;
  if (!Array.isArray(x.thoughts) || !x.thoughts.every(isThought)) return null;
  if (x.timer !== null && !isTimer(x.timer)) return null;
  const money = x.money ?? null;
  if (money !== null && !isMoney(money)) return null;
  const body = x.body ?? EMPTY.body;
  if (!isBody(body)) return null;
  const birth = x.birth ?? null;
  if (birth !== null && !isBirth(birth)) return null;
  const projects = x.projects ?? [];
  if (!Array.isArray(projects) || !projects.every(isProject)) return null;
  const year = x.year ?? EMPTY.year;
  if (!isYear(year)) return null;
  const hours = isObject(x.hours) ? { ...EMPTY.hours, ...x.hours } : EMPTY.hours;
  if (!isHours(hours)) return null;
  const timer = x.timer && { ...x.timer, total: x.timer.total ?? 0 };
  // x first: a tab still running an older version passes on what it does not know, instead of dropping it
  return { ...x, v: 1, tasks: x.tasks, thoughts: x.thoughts, timer, chime: x.chime, money, body, birth, projects, year, hours };
}

function load(): Snapshot {
  try {
    const raw = localStorage.getItem(KEY);
    const book = raw === null ? EMPTY : parseBook(raw);
    if (book) return { book, status: null, storage: 'ok' };
    // Never write over something unreadable: set it aside first, so it can still be downloaded.
    localStorage.setItem(UNREADABLE_KEY, raw!);
    return { book: EMPTY, status: null, storage: 'unreadable' };
  } catch {
    return { book: EMPTY, status: null, storage: 'blocked' };
  }
}

let snap: Snapshot = load();
let count = 0;
const listeners = new Set<() => void>();
const publish = (next: Snapshot) => {
  snap = next;
  listeners.forEach((l) => l());
};

/** Saves a new book. With `say`, the status line announces it; with `undoable`, it can also be taken back. */
function commit(book: Book, say?: string, undoable = false) {
  let storage = snap.storage;
  try {
    localStorage.setItem(KEY, JSON.stringify(book));
    if (storage === 'blocked') storage = 'ok';
  } catch {
    storage = 'blocked';
  }
  const status = say ? { text: say, n: ++count, undo: undoable ? snap.book : null } : snap.status;
  publish({ book, status, storage });
}

// The same book open in another tab: follow it. An older undo would throw away that tab's work, so it goes.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || e.newValue === null) return;
  const book = parseBook(e.newValue);
  if (book) publish({ ...snap, book, status: null });
});

export const useBook = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => snap,
  );

/* ---------- Reading ---------- */
export const onDesk = (b: Book) => b.tasks.filter((t) => t.where === 'today' && !t.done);
export const forLater = (b: Book) => b.tasks.filter((t) => t.where === 'later' && !t.done);
export const putAway = (b: Book) =>
  b.tasks.filter((t): t is Task & { done: string } => t.done !== null).sort((a, z) => z.done.localeCompare(a.done));
export const unreadableCopy = () => localStorage.getItem(UNREADABLE_KEY) ?? '';

/* ---------- Tasks ---------- */
const deskHasRoom = (b: Book) => onDesk(b).length < TODAY_LIMIT;
const patch = (b: Book, id: string, change: Partial<Task>): Book => ({
  ...b,
  tasks: b.tasks.map((t) => (t.id === id ? { ...t, ...change } : t)),
});
const toEnd = (b: Book, id: string): Book => ({
  ...b,
  tasks: [...b.tasks.filter((t) => t.id !== id), ...b.tasks.filter((t) => t.id === id)],
});
const toFront = (b: Book, id: string): Book => ({
  ...b,
  tasks: [...b.tasks.filter((t) => t.id === id), ...b.tasks.filter((t) => t.id !== id)],
});
const withMoney = (change: (m: Money) => Partial<Money>): Book => {
  const m = snap.book.money;
  return m ? { ...snap.book, money: { ...m, ...change(m) } } : snap.book;
};
const withBody = (change: (b: Body) => Partial<Body>): Book => ({ ...snap.book, body: { ...snap.book.body, ...change(snap.book.body) } });
const withProject = (id: string, change: Partial<Project>): Book => ({
  ...snap.book,
  projects: snap.book.projects.map((p) => (p.id === id ? { ...p, ...change } : p)),
});
const withYear = (change: Partial<Year>): Book => ({ ...snap.book, year: { ...snap.book.year, ...change } });
const withHours = (change: Partial<Hours>): Book => ({ ...snap.book, hours: { ...snap.book.hours, ...change } });
const FULL = `Today already holds ${TODAY_LIMIT}, so it is waiting in Later.`;

export const book = {
  add(title: string, step: string) {
    const room = deskHasRoom(snap.book);
    const task: Task = { id: crypto.randomUUID(), title, step, where: room ? 'today' : 'later', done: null };
    commit({ ...snap.book, tasks: [...snap.book.tasks, task] }, room ? 'On the desk.' : FULL);
  },
  edit(id: string, title: string, step: string) {
    commit(patch(snap.book, id, { title, step }), 'Changed.', true);
  },
  remove(id: string) {
    commit({ ...snap.book, tasks: snap.book.tasks.filter((t) => t.id !== id) }, 'Removed.', true);
  },
  finish(id: string) {
    commit(patch(snap.book, id, { done: new Date().toISOString() }), 'Done, and put away.', true);
  },
  reopen(id: string) {
    const room = deskHasRoom(snap.book);
    commit(toEnd(patch(snap.book, id, { done: null, where: room ? 'today' : 'later' }), id), room ? 'Back on the desk.' : FULL, true);
  },
  first(id: string) {
    commit(toFront(snap.book, id), 'In front now.', true);
  },
  /** Behind the others if any are waiting; otherwise off the desk altogether. */
  notNow(id: string) {
    if (onDesk(snap.book).length > 1) commit(toEnd(snap.book, id), 'Moved behind the others.', true);
    else book.later(id);
  },
  later(id: string) {
    commit(toEnd(patch(snap.book, id, { where: 'later' }), id), 'Waiting in Later.', true);
  },
  today(id: string) {
    if (deskHasRoom(snap.book)) commit(toEnd(patch(snap.book, id, { where: 'today' }), id), 'On the desk.', true);
    else commit(snap.book, `Today already holds ${TODAY_LIMIT}. Finish one or move one to Later first.`);
  },
  clearDesk() {
    const tasks = snap.book.tasks.map((t) => (t.where === 'today' && !t.done ? { ...t, where: 'later' as const } : t));
    commit({ ...snap.book, tasks }, 'The desk is clear. Everything is waiting in Later.', true);
  },

  /* ---------- Stray thoughts ---------- */
  think(words: string) {
    commit({ ...snap.book, thoughts: [{ id: crypto.randomUUID(), text: words }, ...snap.book.thoughts] }, 'The quail has it.');
  },
  forget(id: string) {
    commit({ ...snap.book, thoughts: snap.book.thoughts.filter((t) => t.id !== id) }, 'Let go.', true);
  },
  /** A thought always becomes a task for Later, so catching one never adds to today. */
  thoughtToTask(id: string) {
    const thought = snap.book.thoughts.find((t) => t.id === id);
    if (!thought) return;
    const task: Task = { id: thought.id, title: thought.text, step: '', where: 'later', done: null };
    commit(
      { ...snap.book, thoughts: snap.book.thoughts.filter((t) => t.id !== id), tasks: [...snap.book.tasks, task] },
      'A task now, waiting in Later.',
      true,
    );
  },

  /* ---------- The clock ---------- */
  setTimer(timer: Timer | null) {
    commit({ ...snap.book, timer });
  },
  setChime(chime: boolean) {
    commit({ ...snap.book, chime });
  },

  /* ---------- Money ---------- */
  setIncome(income: number, payday: number) {
    const old = snap.book.money;
    commit(
      { ...snap.book, money: { bills: old?.bills ?? [], spends: old?.spends ?? [], income, payday } },
      old ? 'Changed.' : 'Ready. Add your bills and savings next.',
      old !== null,
    );
  },
  addBill(name: string, amount: number) {
    const bill: Bill = { id: crypto.randomUUID(), name, amount, paid: null };
    commit(
      withMoney((m) => ({ bills: [...m.bills, bill] })),
      `${RM(amount)} set aside for ${name}.`,
      true,
    );
  },
  editBill(id: string, name: string, amount: number) {
    commit(
      withMoney((m) => ({ bills: m.bills.map((b) => (b.id === id ? { ...b, name, amount } : b)) })),
      'Changed.',
      true,
    );
  },
  removeBill(id: string) {
    commit(
      withMoney((m) => ({ bills: m.bills.filter((b) => b.id !== id) })),
      'Removed.',
      true,
    );
  },
  tickBill(id: string, done: boolean) {
    const paid = done ? new Date().toISOString() : null;
    commit(
      withMoney((m) => ({ bills: m.bills.map((b) => (b.id === id ? { ...b, paid } : b)) })),
      done ? 'Paid.' : 'Not paid yet.',
      true,
    );
  },
  spend(amount: number, note: string) {
    const spend: Spend = { id: crypto.randomUUID(), amount, note, at: new Date().toISOString() };
    const next = withMoney((m) => ({ spends: [...m.spends, spend] }));
    const safe = next.money ? summary(next.money, new Date()).safe : 0;
    commit(next, `${RM(amount)} written down. ${safe < 0 ? `${RM(safe)} over.` : `${RM(safe)} left.`}`, true);
  },
  unspend(id: string) {
    commit(
      withMoney((m) => ({ spends: m.spends.filter((s) => s.id !== id) })),
      'Removed.',
      true,
    );
  },

  /* ---------- Weight and food ---------- */
  weigh(grams: number) {
    const weight: Weight = { id: crypto.randomUUID(), grams, at: new Date().toISOString() };
    commit(
      withBody((b) => ({ weights: [...b.weights, weight] })),
      `${kg(grams)} kg written down.`,
      true,
    );
  },
  unweigh(id: string) {
    commit(
      withBody((b) => ({ weights: b.weights.filter((w) => w.id !== id) })),
      'Removed.',
      true,
    );
  },
  eat(amount: number, note: string) {
    const food: Food = { id: crypto.randomUUID(), kcal: amount, note, at: new Date().toISOString() };
    const next = withBody((b) => ({ foods: [...b.foods, food] }));
    commit(next, `${kcal(amount)} kcal added. ${kcal(foodSummary(next.body, new Date()).eaten)} today.`, true);
  },
  uneat(id: string) {
    commit(
      withBody((b) => ({ foods: b.foods.filter((f) => f.id !== id) })),
      'Removed.',
      true,
    );
  },
  setGoals(goal: number | null, limit: number | null) {
    commit(
      withBody(() => ({ goal, limit })),
      'Changed.',
      true,
    );
  },

  /* ---------- Sky ---------- */
  setBirth(birth: Birth | null) {
    commit({ ...snap.book, birth }, birth ? 'Your chart is drawn.' : 'Forgotten.', true);
  },

  /* ---------- Projects ---------- */
  addProjects(added: Project[]) {
    const say = added.length === 1 ? `${added[0]!.name} is here now.` : `${added.length} projects are here now.`;
    commit({ ...snap.book, projects: [...snap.book.projects, ...added] }, say, true);
  },
  changeProject(id: string, change: Partial<Project>, say: string) {
    commit(withProject(id, change), say, true);
  },
  restProject(id: string) {
    commit(withProject(id, { status: 'resting' }), 'Resting. It will keep.', true);
  },
  frontProject(id: string) {
    const next = withProject(id, { status: 'working' }).projects;
    commit({ ...snap.book, projects: [...next.filter((p) => p.id === id), ...next.filter((p) => p.id !== id)] }, 'In front now.', true);
  },
  removeProject(id: string) {
    commit(
      { ...snap.book, projects: snap.book.projects.filter((p) => p.id !== id) },
      'Removed from here. Nothing on GitHub changed.',
      true,
    );
  },
  /** Brings the last-worked-on dates up to date, without a word. */
  dateProjects(repos: Repo[]) {
    const pushed = new Map(repos.map((r) => [r.repo, r.pushed]));
    const projects = snap.book.projects.map((p) => ({ ...p, pushed: (p.repo && pushed.get(p.repo)) || p.pushed }));
    if (projects.some((p, i) => p.pushed !== snap.book.projects[i]!.pushed)) commit({ ...snap.book, projects });
  },

  /* ---------- The year ---------- */
  addIntention(words: string, step: string) {
    const intentions = [...snap.book.year.intentions, { id: crypto.randomUUID(), words, step }];
    commit(withYear({ intentions }), 'Kept for the year.', true);
  },
  changeIntention(id: string, words: string, step: string) {
    commit(withYear({ intentions: snap.book.year.intentions.map((i) => (i.id === id ? { id, words, step } : i)) }), 'Changed.', true);
  },
  removeIntention(id: string) {
    commit(withYear({ intentions: snap.book.year.intentions.filter((i) => i.id !== id) }), 'Removed.', true);
  },
  markDay(day: string, good: boolean) {
    const others = snap.book.year.days.filter((d) => d !== day);
    commit(withYear({ days: good ? [...others, day].sort() : others }), good ? 'A good day, filled in.' : 'Empty again.', true);
  },
  /** Puts what was picked in front on Today. If the desk is full, the last one waiting goes to Later to make room. */
  takeUp(offer: Offer) {
    const id = offer.task ?? crypto.randomUUID();
    const made: Task[] = offer.task ? [] : [{ id, title: offer.words, step: offer.step, where: 'today', done: null }];
    let next = toFront(patch({ ...snap.book, tasks: [...snap.book.tasks, ...made] }, id, { where: 'today' }), id);
    const moved = onDesk(next)[TODAY_LIMIT];
    if (moved) next = patch(next, moved.id, { where: 'later' });
    commit(next, moved ? `Only this now. ${moved.title} is waiting in Later.` : 'Only this now.', true);
  },

  /* ---------- Hours ---------- */
  setUpHours(set: SetUp, words = 'Changed.') {
    commit(withHours(set), words, true);
  },
  logHours(added: Omit<Entry, 'id'>[]) {
    const entries = [...snap.book.hours.entries, ...added.map((e) => ({ id: crypto.randomUUID(), ...e }))];
    const { hours, detail, date } = added[0]!;
    const day = shortDate(new Date(`${date}T12:00:00`));
    commit(withHours({ entries }), `${hours} h on ${day}: ${detail}.`, true);
  },
  changeEntry(id: string, words: Omit<Entry, 'id'>) {
    commit(withHours({ entries: snap.book.hours.entries.map((e) => (e.id === id ? { id, ...words } : e)) }), 'Changed.', true);
  },
  removeEntry(id: string) {
    commit(withHours({ entries: snap.book.hours.entries.filter((e) => e.id !== id) }), 'Removed.', true);
  },
  /** Takes out one month (YYYY-MM), or every one of them. The name and the lists stay. */
  clearHours(month: string | null) {
    const entries = month === null ? [] : snap.book.hours.entries.filter((e) => !e.date.startsWith(`${month}-`));
    commit(withHours({ entries }), 'Cleared.', true);
  },

  /* ---------- The whole book ---------- */
  undo() {
    const back = snap.status?.undo;
    // the clock and its chime keep going: undo is about the lists
    if (back) commit({ ...back, timer: snap.book.timer, chime: snap.book.chime }, 'Taken back.');
  },
  hush() {
    publish({ ...snap, status: null });
  },
  restore(raw: string): boolean {
    const next = parseBook(raw);
    if (next) commit({ ...next, timer: null }, 'The copy is back in place.', true);
    return next !== null;
  },
};

export const download = (name: string, contents: string) => save(name, new Blob([contents], { type: 'application/json' }));
export function save(name: string, contents: Blob) {
  const url = URL.createObjectURL(contents);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  // some browsers read the file only after this task has ended
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const downloadBook = () => download(`day-book-${dayKey(new Date())}.json`, JSON.stringify(snap.book, null, 2));
