/** Amounts are whole sen everywhere, so nothing is ever lost to rounding. */
export interface Bill {
  id: string;
  name: string;
  amount: number;
  /** ISO time it was last paid or moved. It counts as paid only within the month it was ticked in. */
  paid: string | null;
}
export interface Spend {
  id: string;
  amount: number;
  /** What it was for. Empty when not given. */
  note: string;
  at: string;
}
export interface Money {
  income: number;
  /** Day of the month, 1 to 31. In a shorter month, a late payday falls on its last day. */
  payday: number;
  bills: Bill[];
  spends: Spend[];
}

export const RM = (sen: number) =>
  `RM\u00a0${(Math.abs(sen) / 100).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Reads "12", "12.5", "1,250.00" or "RM 12". Null for anything else, "12,50" included, because it could mean two things. */
export function parseAmount(typed: string): number | null {
  const text = typed.trim().replace(/^rm\s*/i, '');
  if (!/^(\d{1,7}|\d{1,3}(,\d{3}){1,2})(\.\d{1,2})?$/.test(text)) return null;
  const [ringgit = '0', sen = ''] = text.replaceAll(',', '').split('.');
  const amount = Number(ringgit) * 100 + Number(sen.padEnd(2, '0'));
  return amount > 0 ? amount : null;
}

/** The budget month around `now`: from the last payday up to, and not including, the next one. */
export function budgetMonth(payday: number, now: Date) {
  const payOn = (year: number, month: number) => new Date(year, month, Math.min(payday, new Date(year, month + 1, 0).getDate()));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start = payOn(today.getFullYear(), today.getMonth());
  if (start > today) start = payOn(today.getFullYear(), today.getMonth() - 1);
  const next = payOn(start.getFullYear(), start.getMonth() + 1);
  // rounded, because a clock change makes one day an hour long or short
  return { start, next, daysLeft: Math.round((next.getTime() - today.getTime()) / 86_400_000) };
}

const total = (xs: { amount: number }[]) => xs.reduce((sum, x) => sum + x.amount, 0);

export function summary(m: Money, now: Date) {
  const month = budgetMonth(m.payday, now);
  const inMonth = (iso: string) => new Date(iso) >= month.start && new Date(iso) < month.next;
  const newestFirst = [...m.spends].sort((a, z) => z.at.localeCompare(a.at));
  const spends = newestFirst.filter((s) => inMonth(s.at));
  const setAside = total(m.bills);
  const safe = m.income - setAside - total(spends);
  return {
    ...month,
    spends,
    earlier: newestFirst.filter((s) => !inMonth(s.at)),
    isPaid: (b: Bill) => b.paid !== null && inMonth(b.paid),
    setAside,
    unpaid: total(m.bills.filter((b) => b.paid === null || !inMonth(b.paid))),
    spent: total(spends),
    safe,
    perDay: Math.floor(safe / month.daysLeft),
  };
}
