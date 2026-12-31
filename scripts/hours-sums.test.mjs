// How the workbook is read and the timesheet added up, no browser: node --test scripts/hours-sums.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import read from 'read-excel-file/node';
import * as H from '../src/lib/hours.ts';
import { book } from './workbook.mjs';

const { lists, names } = H.readLists(await read(await book()));
const entry = (id, date, hours, detail = id) => ({ id, date, hours, detail, category: lists.categories[0], system: '2:Kite', requester: '', devops: '', result: 'Done', region: 'North' });

test('the lists', async () => {
  assert.equal(lists.categories.length, 5, 'stops at the first gap');
  assert.deepEqual(lists.systems, [{ name: '1:Lamp', shown: 'Lamp' }, { name: '2:Kite', shown: 'KT' }]);
  assert.deepEqual(lists.regions, [{ name: 'North', code: 'X100' }, { name: 'Asia', code: 'X200' }, { name: 'South', code: 'X300' }]);
  assert.equal(lists.headings.length, 13);
  assert.deepEqual(names, ['Moth Example', 'Quail Example']);
  assert.equal(H.otherCategory(lists), '(5) Other (anything else)', 'not the other meetings');
  assert.match(H.readLists(await read(await book({ list: undefined }))), /no sheets called/);
  assert.match(H.readLists(await read(await book({ list: [['Category'], [null], ['late']] }))), /could not find the categories/);
});

test('hours typed', () => {
  const good = { 1: 1, '1.5': 1.5, '0.25': 0.25, '.5': 0.5, '1,5': 1.5, '2h': 2, '3 hours': 3 };
  for (const [typed, hours] of Object.entries(good)) assert.equal(H.parseHours(typed), hours, typed);
  for (const typed of ['', '0', '25', '-1', 'one', '1.555', '1:30']) assert.equal(H.parseHours(typed), null, typed);
});

test('sums and days', () => {
  assert.equal(H.total([entry('a', '2027-01-04', 0.1), entry('b', '2027-01-04', 0.2)]), 0.3);
  const hours = { lists, worker: 'Moth Example', fullDay: 8, entries: [entry('a', '2026-12-30', 8), entry('b', '2026-12-31', 6.5), entry('c', '2027-01-04', 9)] };
  assert.deepEqual(H.openDays(hours, '2026-12', '2027-01-06'), [{ date: '2026-12-31', hours: 6.5 }], 'nothing before the first day written');
  assert.deepEqual(H.openDays(hours, '2027-01', '2027-01-06').map((d) => d.date), ['2027-01-01', '2027-01-05', '2027-01-06'], 'no weekends, no full days, nothing to come');
});

test('what comes back often', () => {
  const list = [entry('a', '2027-01-04', 0.5, 'Morning check'), entry('b', '2027-01-05', 1, 'morning check'), entry('c', '2027-01-05', 1, 'Once')];
  assert.deepEqual(H.often(list, 4).map((e) => e.id), ['b'], 'as it was last time');
});

test('what the words say', () => {
  const says = (detail, devops = '') => H.suggestCategory(lists, { detail, devops });
  for (const words of ['Morning check', 'Weekly meeting', 'daily stand-up', 'Team meetings']) assert.equal(says(words), '(3) Regular meetings', words);
  assert.equal(says('Weekly meeting', '123'), '(3) Regular meetings', 'a meeting about a ticket is a meeting');
  assert.match(says('Fix the lamp', '123'), /^\(2\)/);
  assert.equal(says('Fix the lamp'), null);
  assert.equal(says('Async import'), null, 'whole words only');
  assert.equal(H.suggestCategory({ ...lists, categories: ['One'] }, { detail: 'meeting', devops: '' }), null);
});

test('regions', () => {
  assert.equal(H.homeRegion({ home: '' }, lists), 'Asia');
  assert.equal(H.homeRegion({ home: 'South' }, lists), 'South');
  assert.equal(H.homeRegion({ home: 'Gone' }, { ...lists, regions: [{ name: 'North', code: '' }] }), 'North');
  const list = [{ ...entry('a', '2027-01-04', 1), requester: 'ABC' }, { ...entry('b', '2027-01-05', 1), requester: 'abc', region: 'South' }];
  assert.equal(H.regionOf(list, ' Abc '), 'South', 'the last time');
  assert.equal(H.regionOf(list, 'XYZ'), null);
  assert.equal(H.regionOf([entry('c', '2027-01-04', 1)], ''), null);
});

test('the rows to paste', () => {
  const hours = { lists, worker: 'Moth Example', fullDay: 8, entries: [] };
  const text = H.textFor(hours, [
    { ...entry('a', '2027-01-04', 0.5, 'Two\nlines and a "quote"'), devops: '123', requester: 'ABC' },
    entry('b', '2027-01-05', 8, '=SUM(1)'),
  ]);
  const [first, second] = text.split('\r\n');
  assert.equal(first, `=ROW()-1\t${lists.categories[0]}\t2:Kite\tKT\tMoth Example\tABC\t2027/01/04\t123\t"Two\nlines and a ""quote"""\tDone\t0.5\tNorth\t${lists.regions.find((r) => r.name === 'North').code}`);
  assert.equal(second.split('\t').length, 13, 'every column of the sheet');
  assert.equal(second.split('\t')[8], ' =SUM(1)', 'words never become a sum');
});

test('the rows', () => {
  const hours = { lists, worker: 'Moth Example', fullDay: 8, entries: [] };
  const rows = H.rowsFor(hours, [entry('later', '2027-01-05', 1), { ...entry('first', '2027-01-04', 2), devops: '123', region: 'Asia' }]);
  assert.deepEqual(rows[0], [1, lists.categories[0], '2:Kite', 'KT', 'Moth Example', '', new Date('2027-01-04T00:00:00Z'), 123, 'first', 'Done', 2, 'Asia', 'X200']);
  assert.equal(rows[1][0], 2);
});
