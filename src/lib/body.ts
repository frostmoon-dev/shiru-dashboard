import { dayKey } from './dates.ts';

/** Weights are whole grams and energy is whole kilocalories. */
export interface Weight {
  id: string;
  grams: number;
  at: string;
}
export interface Food {
  id: string;
  kcal: number;
  /** What it was. Empty when not given. */
  note: string;
  at: string;
}
export interface Body {
  goal: number | null;
  /** Calories a day, chosen by the person. Nothing here ever works one out for them. */
  limit: number | null;
  weights: Weight[];
  foods: Food[];
}

const DAY = 86_400_000;

export const kg = (grams: number) => (Math.abs(grams) / 1000).toFixed(1);
export const kcal = (n: number) => n.toLocaleString('en-MY');

/** Reads "64", "64.5" or "64,5 kg". Null outside 25 to 350 kg, which is a slip of the finger. */
export function parseWeight(typed: string): number | null {
  const text = typed
    .trim()
    .replace(/\s*kg$/i, '')
    .replace(',', '.');
  if (!/^\d{2,3}(\.\d{1,2})?$/.test(text)) return null;
  const grams = Math.round(Number(text) * 100) * 10;
  return grams >= 25_000 && grams <= 350_000 ? grams : null;
}

/** Reads "450", "1,200" or "450 kcal". */
export function parseKcal(typed: string): number | null {
  const text = typed.trim().replace(/\s*k?cal$/i, '');
  if (!/^(\d{1,4}|\d,\d{3})$/.test(text)) return null;
  return Number(text.replace(',', '')) || null;
}

export interface Point {
  id: string;
  at: number;
  grams: number;
  steady: number;
}

/**
 * The weigh-ins in order, each with a steadier value beside it. That value leans on the last five days or so,
 * and by the time between them, because they come whenever the person likes and not once a day.
 */
export function steadyLine(weights: Weight[]): Point[] {
  const points: Point[] = [];
  for (const w of [...weights].sort((a, z) => a.at.localeCompare(z.at))) {
    const at = Date.parse(w.at);
    const before = points.at(-1);
    const steady = before ? before.steady + (w.grams - before.steady) * (1 - Math.exp(-(at - before.at) / (5 * DAY))) : w.grams;
    points.push({ id: w.id, at, grams: w.grams, steady });
  }
  return points;
}

export function weightSummary(b: Body) {
  const points = steadyLine(b.weights);
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return { points, last: null, since: null, toGoal: null, tooFast: false };
  // from the last four weeks, and only once two of them have passed: a few days say nothing about a pace
  const from = points.find((p) => p.at >= last.at - 28 * DAY)!;
  const weeks = (last.at - from.at) / (7 * DAY);
  return {
    points,
    last,
    since: last.at - first.at >= 7 * DAY ? { at: first.at, change: last.steady - first.steady } : null,
    toGoal: b.goal === null ? null : last.steady - b.goal,
    tooFast: weeks >= 2 && (last.steady - from.steady) / weeks < -1000,
  };
}

const total = (foods: Food[]) => foods.reduce((sum, f) => sum + f.kcal, 0);

export function foodSummary(b: Body, now: Date) {
  const days = new Map<string, Food[]>();
  for (const f of [...b.foods].sort((a, z) => z.at.localeCompare(a.at))) {
    const key = dayKey(new Date(f.at));
    days.set(key, [...(days.get(key) ?? []), f]);
  }
  const today = days.get(dayKey(now)) ?? [];
  days.delete(dayKey(now));

  // what is written down often can be added again in one press, with the calories it had last time
  const often = new Map<string, { note: string; kcal: number; times: number }>();
  for (const f of [...b.foods].sort((a, z) => a.at.localeCompare(z.at))) {
    if (!f.note) continue;
    const key = f.note.toLowerCase();
    often.set(key, { note: f.note, kcal: f.kcal, times: (often.get(key)?.times ?? 0) + 1 });
  }
  return {
    today,
    eaten: total(today),
    earlier: [...days.values()].slice(0, 14).map((foods) => ({ foods, at: foods[0]!.at, eaten: total(foods) })),
    again: [...often.values()]
      .filter((f) => f.times > 1)
      .sort((a, z) => z.times - a.times)
      .slice(0, 3),
  };
}
