// What can be picked, and how the year is laid out, no browser: node --test scripts/year-sums.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthsOf, offers, pickOne } from '../src/lib/year.ts';

const task = (title, where, done = null) => ({ id: title, title, step: '', where, done });
const project = (name, status, step) => ({ id: name, name, status, step, link: '', repo: null, pushed: null });
const book = {
  tasks: [task('Open', 'today'), task('Waiting', 'later'), task('Over', 'later', '2027-01-01T00:00:00Z'), task('Lamp: Fix it', 'later')],
  projects: [project('Lamp', 'working', 'Fix it'), project('Boat', 'working', 'Paint it'), project('Tree', 'resting', 'Water it'), project('Bare', 'working', '')],
  year: { intentions: [{ id: 'a', words: 'Walk more', step: 'Put shoes by the door' }, { id: 'b', words: 'Rest', step: '' }], days: [] },
};

test('what can be offered', () => {
  assert.deepEqual(
    offers(book).map((o) => `${o.words} / ${o.from}`),
    ['Open / Today', 'Waiting / Later', 'Lamp: Fix it / Later', 'Boat: Paint it / Projects', 'Put shoes by the door / your intentions'],
    'finished tasks, resting projects and empty steps are left out, and nothing comes twice',
  );
});

test('picking', () => {
  const all = offers(book);
  assert.equal(pickOne([], null), null);
  assert.equal(pickOne(all, null, () => 0).words, 'Open');
  assert.equal(pickOne(all, null, () => 0.999).words, 'Put shoes by the door');
  for (let i = 0; i < 200; i++) assert.notEqual(pickOne(all, all[1]).words, 'Waiting', 'not the one just turned down');
  assert.equal(pickOne([all[0]], all[0]).words, 'Open', 'unless it is the only one');
});

test('the year', () => {
  assert.equal(monthsOf(2027).flat().length, 365);
  assert.equal(monthsOf(2028).flat().length, 366);
  assert.equal(monthsOf(2027)[1].at(-1), '2027-02-28');
  assert.equal(monthsOf(2027)[8][0], '2027-09-01');
});
