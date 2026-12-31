/** The work timesheet. It starts with plain lists of its own. A workplace's exact ones stay in the browser: none are in this repository. */

export interface Lists {
  /** The first sheet's name and the headings of its first thirteen columns, so the export looks like the original. */
  sheet: string;
  headings: string[];
  categories: string[];
  systems: { name: string; shown: string }[];
  regions: { name: string; code: string }[];
}
export interface Entry {
  id: string;
  /** Local calendar day: YYYY-MM-DD. */
  date: string;
  category: string;
  system: string;
  requester: string;
  devops: string;
  detail: string;
  result: string;
  hours: number;
  region: string;
}
export type Draft = Omit<Entry, 'id' | 'hours'> & { hours: string };
export interface Hours {
  /** Null while the plain lists below are in use. */
  lists: Lists | null;
  worker: string;
  /** Who a day away is written for, and where. Empty in books from before these were asked. */
  department: string;
  home: string;
  /** How many hours make a full day. */
  fullDay: number;
  entries: Entry[];
}

const same = (names: string[]) => names.map((name) => ({ name, shown: name, code: '' }));
/** The thirteen columns, in the order of the sheet. The form, the table and the copied rows all follow it. */
export const COLUMNS = [
  'No',
  'Category',
  'System',
  'System (displayed)',
  'Worker full name',
  'Requester',
  'Date',
  'DevOps No',
  'Task detail',
  'Result',
  'Work hours',
  'Region/Area',
  'Task code',
] as const;
/** What the form offers from the first visit, before any workplace's own wording. */
export const PLAIN: Lists = {
  sheet: 'Timesheet',
  headings: [...COLUMNS],
  categories: [
    'Questions and support',
    'System changes and requests',
    'Testing and checks',
    'Regular meetings',
    'Other meetings',
    'Training and documents',
    'Other, such as leave',
  ],
  systems: same(['Main system', 'Another system']),
  regions: same(['Asia', 'Europe', 'North America', 'South America', 'Middle East and Africa']),
};
export const listsOf = (h: Pick<Hours, 'lists'>) => h.lists ?? PLAIN;

export interface SheetData {
  sheet: string;
  data: unknown[][];
}

const say = (x: unknown) => (x === null || x === undefined ? '' : String(x).replace(/\r\n?/g, '\n').trim());

/** Finds the dropdown lists in the workbook, or says in words what is missing. */
export function readLists(sheets: SheetData[]): { lists: Lists; names: string[] } | string {
  const named = (name: string) => sheets.find((s) => s.sheet.trim() === name)?.data;
  const main = sheets[0];
  const options = named('list');
  const targets = named('Target System');
  if (!main || !options || !targets)
    return 'This file has no sheets called "list" and "Target System". Choose the maintenance timesheet itself.';

  const headings = Array.from({ length: 13 }, (_, i) => say(main.data[0]?.[i]));
  // further down, the same column holds notes and an older list; the dropdown stops at the first gap
  const all = options.slice(1).map((r) => say(r?.[0]));
  const gap = all.indexOf('');
  const categories = gap < 0 ? all : all.slice(0, gap);
  const systems = targets
    .slice(2)
    .map((r) => ({ name: say(r?.[2]), shown: say(r?.[4]) }))
    .filter((s) => s.name);
  const regions = main.data
    .slice(1, 30)
    .map((r) => ({ name: say(r?.[21]), code: say(r?.[20]) }))
    .filter((r) => r.name);
  const missing = [
    !headings.every(Boolean) && 'the thirteen headings',
    !categories.length && 'the categories',
    !systems.length && 'the systems',
    !regions.length && 'the regions',
  ].filter(Boolean);
  if (missing.length) return `I could not find ${missing.join(', ')} in this file. Open it in Excel, save it, then choose it again.`;
  const names = (named('人員一覧') ?? [])
    .slice(1)
    .map((r) => say(r?.[3]))
    .filter(Boolean);
  return { lists: { sheet: main.sheet, headings, categories, systems, regions }, names: [...new Set(names)] };
}

/** Reads "1", "1.5", "0.25", "1,5" or "1.5h". Null for nothing, and for more than a day. */
export function parseHours(typed: string): number | null {
  const text = typed
    .trim()
    .replace(/\s*h(ours?)?$/i, '')
    .replace(',', '.');
  if (!/^(\d{1,2}(\.\d{1,2})?|\.\d{1,2})$/.test(text)) return null;
  const hours = Number(text);
  return hours > 0 && hours <= 24 ? hours : null;
}

export const total = (entries: Entry[]) => Math.round(entries.reduce((sum, e) => sum + e.hours, 0) * 100) / 100;
export const inMonth = (entries: Entry[], month: string) => entries.filter((e) => e.date.startsWith(`${month}-`));

/** Days in order, each with its entries as they were written. */
export function byDay(entries: Entry[]): { date: string; entries: Entry[] }[] {
  const days = new Map<string, Entry[]>();
  for (const e of entries) days.set(e.date, [...(days.get(e.date) ?? []), e]);
  return [...days].map(([date, of]) => ({ date, entries: of })).sort((a, z) => a.date.localeCompare(z.date));
}

const DAY = 86_400_000;
/** Weekdays of a month with room left, from the first day ever written until today. */
export function openDays(h: Hours, month: string, today: string): { date: string; hours: number }[] {
  const first = h.entries.reduce((min, e) => (e.date < min ? e.date : min), today);
  const open: { date: string; hours: number }[] = [];
  for (let at = Date.parse(`${month}-01`); ; at += DAY) {
    const date = new Date(at).toISOString().slice(0, 10);
    if (!date.startsWith(month) || date > today) break;
    const weekday = new Date(at).getUTCDay();
    if (date < first || weekday === 0 || weekday === 6) continue;
    const hours = total(h.entries.filter((e) => e.date === date));
    if (hours < h.fullDay) open.push({ date, hours });
  }
  return open;
}

/** What has been written more than once, most often first, as it was last time. */
export function often(entries: Entry[], limit: number): Entry[] {
  const seen = new Map<string, { last: Entry; times: number }>();
  for (const e of entries) {
    const key = e.detail.toLowerCase();
    seen.set(key, { last: e, times: (seen.get(key)?.times ?? 0) + 1 });
  }
  return [...seen.values()]
    .filter((s) => s.times > 1)
    .sort((a, z) => z.times - a.times)
    .slice(0, limit)
    .map((s) => s.last);
}

/** A fresh form that remembers whatever rarely changes. */
export function blank(h: Hours, date: string): Draft {
  const last = h.entries.at(-1);
  const kept = (value: string | undefined, options: string[]) => (value && options.includes(value) ? value : '');
  const l = listsOf(h);
  return {
    date,
    detail: '',
    hours: '',
    category: kept(last?.category, l.categories) || (suggestCategory(l, { detail: '', devops: '1' }) ?? ''),
    system:
      kept(
        last?.system,
        l.systems.map((s) => s.name),
      ) || l.systems[0]!.name,
    region: kept(
      last?.region,
      l.regions.map((r) => r.name),
    ),
    requester: last?.requester ?? '',
    devops: '',
    result: 'Completed',
  };
}

/** The person's own region: the one they chose, or the one that reads like Asia, or the first. */
export const homeRegion = (h: Pick<Hours, 'home'>, l: Lists) =>
  (l.regions.find((r) => r.name === h.home) ?? l.regions.find((r) => /asia|apac/i.test(r.name)) ?? l.regions[0]!).name;

const MEETING = /\b(meetings?|morning check|stand-?up|daily|weekly|sync|catch-?up)\b/i;
/**
 * What the words of an entry say about its category: a repeating meeting is a regular one, and a ticket is a change to
 * the system. Null when they say nothing, or when the file has no such category.
 */
export function suggestCategory(l: Lists, d: Pick<Draft, 'detail' | 'devops'>): string | null {
  const like = (words: RegExp) => l.categories.find((c) => words.test(c)) ?? null;
  if (MEETING.test(d.detail)) return like(/regular meeting/i);
  if (d.devops.trim()) return like(/modification|changes?\b/i);
  return null;
}
/** The region of a requester, as it was the last time something was written for them. */
export const regionOf = (entries: Entry[], requester: string) =>
  entries.findLast((e) => e.requester && e.requester.toLowerCase() === requester.trim().toLowerCase())?.region ?? null;

/** The category for a day away: the one that calls itself "other", or else the last one. */
export const otherCategory = (l: Lists) => l.categories.findLast((c) => /^\W*other\b(?! meeting)/i.test(c)) ?? l.categories.at(-1)!;

/** One row for each entry, in the thirteen columns of the original. */
export function rowsFor(h: Hours, entries: Entry[]) {
  const l = listsOf(h);
  return byDay(entries)
    .flatMap((d) => d.entries)
    .map((e, i) => [
      i + 1,
      e.category,
      e.system,
      l.systems.find((s) => s.name === e.system)?.shown ?? '',
      h.worker,
      e.requester,
      new Date(`${e.date}T00:00:00Z`),
      /^\d+$/.test(e.devops) ? Number(e.devops) : e.devops,
      e.detail,
      e.result,
      e.hours,
      e.region,
      l.regions.find((r) => r.name === e.region)?.code ?? '',
    ]);
}

/**
 * The rows as plain text for pasting into the original sheet, all thirteen columns, which keeps the sheet's own look.
 * The number is a formula, as it is in the original: it depends on the row the paste lands on.
 */
export function textFor(h: Hours, entries: Entry[]): string {
  const cell = (value: string | number | Date) => {
    if (value instanceof Date) return value.toISOString().slice(0, 10).replaceAll('-', '/');
    if (typeof value === 'number') return String(value);
    // a space keeps words that begin like a sum from becoming one
    const text = /^[=+\-@]/.test(value) ? ` ${value}` : value;
    return /[\t\n"]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return rowsFor(h, entries)
    .map(([, ...row]) => ['=ROW()-1', ...row.map(cell)].join('\t'))
    .join('\r\n');
}
