// The sky sums on their own, no browser: node --test scripts/sky-sums.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/lib/sky.ts';

// Worked out with the Swiss Ephemeris 2, tropical, true node. The moments and places are made up.
const REFERENCE = [
  ["1975-03-08T16:42:00Z",3.14,101.69,{"Sun":347.486,"Moon":300.766,"Mercury":320.374,"Venus":16.334,"Mars":304.117,"Jupiter":357.583,"Saturn":101.973,"Uranus":212.059,"Neptune":251.787,"Pluto":188.45,"North node":244.601,"Rising":248.442}],
  ["2010-11-23T05:15:00Z",-33.87,151.21,{"Sun":240.8,"Moon":78.87,"Mercury":260.448,"Venus":208.03,"Mars":258.928,"Jupiter":353.53,"Saturn":193.842,"Uranus":356.743,"Neptune":325.987,"Pluto":273.987,"North node":272.942,"Rising":18.562}],
  ["2027-01-10T13:00:00Z",51.51,-0.13,{"Sun":290.048,"Moon":319.211,"Mercury":295.473,"Venus":243.333,"Mars":160.429,"Jupiter":145.73,"Saturn":8.77,"Uranus":62.042,"Neptune":1.849,"Pluto":304.641,"North node":320.682,"Rising":65.947}],
];

test('positions agree with the Swiss Ephemeris to a hundredth of a degree', () => {
  for (const [iso, lat, lng, expected] of REFERENCE) {
    const at = Date.parse(iso);
    for (const [point, lon] of Object.entries(expected)) {
      const mine = point === 'Rising' ? S.rising(at, lat, lng) : point === 'North node' ? S.northNode(at) : S.longitude(point, at);
      assert.ok(Math.abs(S.apart(mine, lon)) < 0.01, `${iso} ${point}: ${mine} and ${lon}`);
    }
  }
});

test('birth clocks', () => {
  const at = (date, time, zone) => new Date(S.birthMoment({ date, time, place: { name: '', lat: 0, lng: 0, zone } })).toISOString();
  assert.equal(at('2001-02-03', '04:05', 'Asia/Kuala_Lumpur'), '2001-02-02T20:05:00.000Z');
  assert.equal(at('1978-06-01', '12:00', 'Asia/Kuala_Lumpur'), '1978-06-01T04:30:00.000Z', 'half an hour different then');
  assert.equal(at('1999-07-01', '12:00', 'Europe/London'), '1999-07-01T11:00:00.000Z', 'summer time');
  assert.equal(at('1999-07-01', '', 'UTC'), '1999-07-01T12:00:00.000Z', 'noon stands in for an unknown time');
});

const born = { date: '2001-02-03', time: '04:05', place: { name: '', lat: 3.14, lng: 101.69, zone: 'Asia/Kuala_Lumpur' } };
test('a chart', () => {
  const chart = S.chartOf(born);
  assert.equal(chart.length, 12);
  assert.equal(chart.find((p) => p.point === 'Rising').house, 1);
  assert.ok(chart.every((p) => p.house >= 1 && p.house <= 12));
  const untimed = S.chartOf({ ...born, time: '' });
  assert.equal(untimed.length, 11);
  assert.ok(untimed.every((p) => p.house === null));
  assert.deepEqual([S.houseOf(5, 355), S.houseOf(355, 5), S.houseOf(200, 200)], [2, 12, 1]);
});

test('touches are exact when they say so', () => {
  const chart = S.chartOf(born);
  let seen = 0;
  for (let d = 0; d < 60; d++) {
    const day = Date.UTC(2027, 0, 1 + d);
    for (const t of S.touches(chart, day, day + 86_400_000).exact) {
      seen++;
      assert.ok(t.at >= day && t.at <= day + 86_400_000);
      const gap = Math.abs(S.apart(S.longitude(t.planet, t.at), chart.find((p) => p.point === t.point).lon));
      assert.ok(Math.abs(gap - S.ASPECTS[t.aspect]) < 0.01, `${t.planet} ${t.aspect} ${t.point}: ${gap}`);
    }
  }
  // twelve points, eight angles each, once round for the moon in 27.3 days
  assert.ok(seen > (60 / 27.4) * 12 * 7 && seen < 400, String(seen));
});

test('the moon', () => {
  const phase = (iso) => S.moonNow(Date.parse(iso)).phase;
  assert.equal(phase('2027-01-07T20:25:00Z'), 'New moon');
  assert.equal(phase('2027-01-12T00:00:00Z'), 'Waxing crescent');
  assert.equal(phase('2027-01-22T12:18:00Z'), 'Full moon');
  assert.equal(phase('2027-01-22T03:00:00Z'), 'Full moon');
  const last = S.moonNow(Date.parse('2026-12-29T16:30:00Z'));
  assert.equal(last.phase, 'Waning gibbous', 'more than half lit is not a quarter');
  assert.ok(last.lit > 0.55 && last.lit < 0.7);
});

test('what is coming', () => {
  const events = S.comingUp(Date.UTC(2027, 0, 1), 45).map((e) => `${new Date(e.at).toISOString().slice(0, 10)} ${e.kind} ${e.planet ?? ''} ${e.sign}`);
  assert.ok(events.includes('2027-01-10 turns back Mars Virgo'), events.join('\n'));
  assert.ok(events.includes('2027-01-20 enters Sun Aquarius'));
  assert.ok(events.some((e) => e.startsWith('2027-01-22 full moon')));
  const forward = S.forwardAgain('Mars', Date.UTC(2027, 0, 20));
  assert.ok(!S.isRetrograde('Mars', forward + 86_400_000) && S.isRetrograde('Mars', forward - 86_400_000));
});
