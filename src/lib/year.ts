import type { Task } from './store';
import type { Project } from './projects';

/** Five for a whole year: few enough to know by heart. */
export const INTENTION_LIMIT = 5;

export interface Intention {
  id: string;
  /** What the person wants more of. */
  words: string;
  /** One tiny step towards it. Empty when there is none. */
  step: string;
}
export interface Year {
  intentions: Intention[];
  /** Good days, as local calendar days: YYYY-MM-DD. */
  days: string[];
}

/** One thing that could be done now, and where it was found. */
export interface Offer {
  words: string;
  /** The first small step of a task that has one. */
  step: string;
  from: 'Today' | 'Later' | 'Projects' | 'your intentions';
  /** The task itself, when it is one already. */
  task: string | null;
}

export function offers(b: { tasks: Task[]; projects: Project[]; year: Year }): Offer[] {
  const open = b.tasks.filter((t) => !t.done);
  const tasks: Offer[] = open.map((t) => ({ words: t.title, step: t.step, from: t.where === 'today' ? 'Today' : 'Later', task: t.id }));
  const steps: Offer[] = [
    ...b.projects
      .filter((p) => p.status === 'working' && p.step)
      .map((p) => ({ words: `${p.name}: ${p.step}`, step: '', from: 'Projects' as const, task: null })),
    ...b.year.intentions.filter((i) => i.step).map((i) => ({ words: i.step, step: '', from: 'your intentions' as const, task: null })),
  ];
  // a step that was already sent to Today is there as a task
  return [...tasks, ...steps.filter((s) => !open.some((t) => t.title === s.words))];
}

/** Any one of them, but not the one just turned down, unless it is the only one. */
export function pickOne(from: Offer[], not: Offer | null, random = Math.random): Offer | null {
  const others = from.filter((o) => o.words !== not?.words);
  const choice = others.length ? others : from;
  return choice[Math.floor(random() * choice.length)] ?? null;
}

const two = (n: number) => String(n).padStart(2, '0');
/** The year as twelve rows of days, each named the way good days are kept. */
export const monthsOf = (year: number) =>
  Array.from({ length: 12 }, (_, m) =>
    Array.from({ length: new Date(year, m + 1, 0).getDate() }, (_, d) => `${year}-${two(m + 1)}-${two(d + 1)}`),
  );
