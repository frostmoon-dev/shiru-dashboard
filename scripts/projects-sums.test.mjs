// How addresses and GitHub's answers are read, no browser: node --test scripts/projects-sums.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLink, projectFrom, readRepos } from '../src/lib/projects.ts';

test('web addresses', () => {
  assert.equal(parseLink(''), '');
  assert.equal(parseLink('example.com'), 'https://example.com/');
  assert.equal(parseLink(' http://example.com/a?b=1 '), 'http://example.com/a?b=1');
  for (const typed of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,x', 'mailto:a@example.com', 'nonsense', 'https://', 'a b.com'])
    assert.equal(parseLink(typed), null, typed);
});

test('what GitHub answers', () => {
  const whole = { name: 'one', full_name: 'me/one', pushed_at: '2026-12-20T00:00:00Z', homepage: 'one.example.com', description: null, archived: false };
  const repos = readRepos([
    { ...whole, name: 'old', full_name: 'me/old', pushed_at: '2025-01-01T00:00:00Z', homepage: 'javascript:alert(1)' },
    whole,
    { name: 'broken' },
    null,
    { ...whole, pushed_at: 'soon' },
  ]);
  assert.deepEqual(repos.map((r) => [r.name, r.link, r.about]), [['one', 'https://one.example.com/', ''], ['old', '', '']]);
  assert.deepEqual(readRepos({ message: 'rate limit' }), []);
  const now = Date.parse('2026-12-29T00:00:00Z');
  assert.equal(projectFrom(repos[0], now).status, 'working');
  assert.equal(projectFrom(repos[1], now).status, 'resting');
  assert.equal(projectFrom({ ...repos[0], archived: true }, now).status, 'finished');
});
