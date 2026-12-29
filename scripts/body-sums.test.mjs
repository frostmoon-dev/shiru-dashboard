// The weight and food sums on their own, no browser: node --test scripts/body-sums.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foodSummary, parseKcal, parseWeight, steadyLine, weightSummary } from '../src/lib/body.ts';

const at = (d, h = 9) => new Date(2027, 0, d, h).toISOString();
const weights = (...list) => list.map(([d, grams], i) => ({ id: String(i), grams, at: at(d) }));
const body = (more) => ({ goal: null, limit: null, weights: [], foods: [], ...more });

test('what can be typed', () => {
  const read = { 64: 64000, 64.5: 64500, '64,5 kg': 64500, '64.55': 64550, 25: 25000, 350: 350000 };
  for (const [typed, grams] of Object.entries(read)) assert.equal(parseWeight(typed), grams, typed);
  for (const typed of ['', '6', '645', '24.9', 'abc', '-64', '64.5.1', '64 lb']) assert.equal(parseWeight(typed), null, typed);
  assert.deepEqual(['450', '1,200', '450 kcal', '450cal'].map(parseKcal), [450, 1200, 450, 450]);
  assert.deepEqual(['', '0', '12.5', '10000', '45,0', '-1'].map(parseKcal), [null, null, null, null, null, null]);
});

test('the steady line', () => {
  assert.deepEqual(steadyLine([]), []);
  const flat = steadyLine(weights([1, 70000], [4, 70000], [20, 70000]));
  assert.ok(flat.every((p) => p.steady === 70000));
  const spike = steadyLine(weights([1, 70000], [2, 72000]));
  assert.ok(spike[1].steady > 70000 && spike[1].steady < 70400, 'one heavy day moves it little');
  const gap = steadyLine(weights([1, 70000], [31, 66000]));
  assert.ok(gap[1].steady < 66100, 'after a long gap it trusts the new weigh-in');
  assert.deepEqual(steadyLine(weights([9, 1], [3, 2])).map((p) => p.grams), [2, 1], 'put in order');
});

test('what is said about it', () => {
  const daily = (days, perDay) => body({ goal: 65000, weights: weights(...Array.from({ length: days }, (_, i) => [i + 1, 70000 - i * perDay])) });
  assert.equal(weightSummary(body({})).last, null);
  assert.equal(weightSummary(daily(5, 100)).since, null, 'too soon to say');
  assert.ok(weightSummary(daily(10, 100)).since.change < 0);
  assert.equal(weightSummary(daily(28, 100)).tooFast, false);
  assert.equal(weightSummary(daily(28, 300)).tooFast, true);
  assert.equal(weightSummary(daily(8, 300)).tooFast, false, 'a week says nothing about a pace');
  assert.equal(weightSummary(daily(28, -300)).tooFast, false);
});

test('food', () => {
  const food = (d, kcal, note = '', h = 9) => ({ id: `${d}${h}${kcal}`, kcal, note, at: at(d, h) });
  const s = foodSummary(body({ foods: [food(9, 400, 'Toast'), food(9, 300, 'Soup'), food(10, 420, 'toast'), food(10, 100, '', 0)] }), new Date(2027, 0, 10, 23));
  assert.equal(s.eaten, 520);
  assert.deepEqual(s.earlier.map((d) => d.eaten), [700]);
  assert.deepEqual(s.again, [{ note: 'toast', kcal: 420, times: 2 }], 'the latest calories are the ones offered');
});
