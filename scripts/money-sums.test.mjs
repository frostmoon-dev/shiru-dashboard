// The money sums on their own, no browser: node --test scripts/money-sums.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetMonth, parseAmount, RM, summary } from '../src/lib/money.ts';

const day = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const month = (payday, ...now) => {
  const m = budgetMonth(payday, new Date(...now));
  return [day(m.start), day(m.next), m.daysLeft];
};

test('the budget month', () => {
  assert.deepEqual(month(25, 2026, 11, 29, 23, 59), ['2026-12-25', '2027-1-25', 27]);
  assert.deepEqual(month(25, 2027, 0, 24), ['2026-12-25', '2027-1-25', 1]);
  assert.deepEqual(month(25, 2027, 0, 25), ['2027-1-25', '2027-2-25', 31], 'payday itself opens the new month');
  assert.deepEqual(month(31, 2027, 1, 10), ['2027-1-31', '2027-2-28', 18]);
  assert.deepEqual(month(31, 2027, 1, 28), ['2027-2-28', '2027-3-31', 31]);
  assert.deepEqual(month(30, 2028, 1, 29), ['2028-2-29', '2028-3-30', 30], 'leap year');
  assert.deepEqual(month(1, 2027, 0, 1), ['2027-1-1', '2027-2-1', 31]);
  for (let payday = 1; payday <= 31; payday++)
    for (let d = 0; d < 730; d++) {
      const now = new Date(2027, 0, 1 + d, 12);
      const m = budgetMonth(payday, now);
      assert.ok(m.start <= now && now < m.next && m.daysLeft >= 1 && m.daysLeft <= 31, `${payday} ${now}`);
    }
});

test('amounts', () => {
  const read = { 12: 1200, 12.5: 1250, '1,250.00': 125000, 'RM 12': 1200, 'rm12.05': 1205, 0.1: 10, '1,234,567': 123456700 };
  for (const [typed, sen] of Object.entries(read)) assert.equal(parseAmount(typed), sen, typed);
  for (const typed of ['', '0', '-5', '12,50', '1.234', '1e3', 'abc', '12.', '1,2,3', '99999999']) assert.equal(parseAmount(typed), null, typed);
  assert.equal(RM(125000), 'RM\u00a01,250.00');
});

test('safe to spend', () => {
  const now = new Date(2026, 11, 29, 12);
  const at = (...d) => new Date(...d).toISOString();
  const money = {
    income: 300000,
    payday: 25,
    bills: [
      { id: 'a', name: 'Rent', amount: 90000, paid: at(2026, 11, 26) },
      { id: 'b', name: 'Savings', amount: 30000, paid: at(2026, 10, 26) },
    ],
    spends: [
      { id: 'c', amount: 1010, note: '', at: at(2026, 11, 25) },
      { id: 'd', amount: 2020, note: '', at: at(2026, 11, 28) },
      { id: 'e', amount: 99999, note: '', at: at(2026, 11, 24, 23, 59) },
    ],
  };
  const s = summary(money, now);
  assert.equal(s.safe, 300000 - 120000 - 3030);
  assert.equal(s.perDay, Math.floor(176970 / 27));
  assert.equal(s.unpaid, 30000, 'a tick from last month does not count');
  assert.deepEqual([s.spends.map((x) => x.id), s.earlier.map((x) => x.id)], [['d', 'c'], ['e']]);
});
