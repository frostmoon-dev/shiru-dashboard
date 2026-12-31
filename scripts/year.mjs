// Clicks through every control on the year page at three widths, then scans it with axe.
import { readFileSync } from 'node:fs';
import { base, runAll } from './harness.mjs';

await runAll(async ({ width, context, page, ok, button, says, scan, problems }) => {
  const paper = page.locator('.one');
  const calm = page.locator('.panel');
  const opened = () => page.locator('h1').waitFor();
  const squares = page.locator('.squares');
  const good = () => squares.locator('.is-good').count();
  const keep = async (words, step = '') => {
    await page.getByLabel('What do you want more of?').fill(words);
    await page.getByLabel('One tiny step towards it').fill(step);
    await button('Keep it for the year').click();
  };

  await page.goto(base, { waitUntil: 'load' });
  await opened();
  await page.getByRole('link', { name: '2027' }).click();
  ok('the link turns to 2027', (await page.locator('h1').innerText()) === '2027' && new URL(page.url()).pathname === '/year/');
  await page.goto(`${base}/year/`);
  await opened();
  ok('it opens at its own address', (await page.title()) === 'The year, in the day book');
  const tops = await page.locator('.bar__pages a').evaluateAll((all) => new Set(all.map((a) => a.getBoundingClientRect().top)).size);
  ok('the pages take one line, or two on a phone', tops <= (width < 600 ? 2 : 1), String(tops));
  ok('the squares wait for January', (await squares.locator('rect').count()) === 365 && (await page.getByText('From 1 January, fill in a square').isVisible()) && (await button('Today was a good day').count()) === 0);
  await scan('year-empty');

  // the calm corner with nothing to offer
  await button('Pick one thing for me').click();
  ok('nothing waiting is said kindly', await calm.getByText('Nothing is waiting for you anywhere. Rest.').isVisible());
  await button('Not now').click();
  ok('Not now puts it away', await button('Pick one thing for me').isVisible());

  // intentions
  await button('Keep it for the year').click();
  ok('an empty intention is refused', await paper.getByText('Write a few words first.').isVisible());
  await keep('Beautiful things (made up)', 'Open the sketchbook');
  ok('an intention is kept', (await says('Kept for the year.')) && (await paper.getByText('Tiny step: Open the sketchbook').isVisible()));
  ok('the form is ready for the next', await page.evaluate(() => document.activeElement.id === 'i-words-new'));
  await button('Send the step to Today: Open the sketchbook').click();
  ok('its step goes to Today', await says('On the desk.'));
  await button('Change: Beautiful things').click();
  await paper.locator('.line').getByLabel('What do you want more of?').fill('');
  await button('Save the change').click();
  ok('it cannot be saved empty', await paper.locator('.line .error').isVisible());
  await page.keyboard.press('Escape');
  await button('Change: Beautiful things').click();
  await button('Leave it as it was').click();
  await button('Change: Beautiful things').click();
  await paper.locator('.line').getByLabel('What do you want more of?').fill('Neat things (made up)');
  await button('Save the change').click();
  ok('it can be changed', await button('Change: Neat things').isVisible());
  for (const n of [2, 3, 4, 5]) await keep(`Number ${n}`, n === 2 ? 'Stand up once' : '');
  ok('five is enough', (await paper.getByText('That is five, which is enough for a year.').isVisible()) && (await button('Keep it for the year').count()) === 0);
  await button('Change: Number 5').click();
  await button('Remove').click();
  ok('one can be removed', (await paper.locator('.line').count()) === 4 && (await button('Keep it for the year').isVisible()));

  // the calm corner, picking
  await button('Pick one thing for me').click();
  const first = await calm.locator('.one__task').innerText();
  ok('it picks one', ['Open the sketchbook', 'Stand up once'].includes(first), first);
  await button('Something else').click();
  const second = await calm.locator('.one__task').innerText();
  ok('something else is something else', second !== first);
  await scan('year-picked');
  await button('I will do this one').click();
  ok('taking it goes to Today, with it in front', (await page.locator('.one__task').innerText()) === second && new URL(page.url()).pathname === '/');

  // a full desk makes room
  const add = async (title) => {
    await page.getByLabel('What needs doing?').fill(title);
    await page.getByLabel('First small step').fill('');
    await page.locator('.form--add button').click();
  };
  const waiting = () => page.locator('.desk__rest .line').count();
  while ((await waiting()) < 2) await add(`Extra ${await waiting()}`);
  await add('From later');
  await page.getByRole('link', { name: '2027' }).click();
  await button('Pick one thing for me').click();
  for (let i = 0; i < 60 && (await calm.locator('.one__task').innerText()) !== 'From later'; i++) await button('Something else').click();
  await button('I will do this one').click();
  ok('three at most, still', (await page.locator('.one__task').innerText()) === 'From later' && (await waiting()) === 2 && /is waiting in Later\.$/.test(await page.locator('.status p').innerText()), await page.locator('.status p').innerText());
  await button('Undo').click();
  ok('and it can be undone', (await page.locator('.one__task').innerText()) !== 'From later');

  // good days
  await page.clock.setFixedTime(new Date('2027-01-01T09:00:00+08:00'));
  await page.goto(`${base}/year/`);
  await opened();
  ok('on the first day there is no yesterday', (await button('So was yesterday').count()) === 0 && (await squares.locator('.is-today').count()) === 1);
  await button('Today was a good day').click();
  ok('a square is filled', (await good()) === 1 && (await page.getByText('One good day so far.').isVisible()));
  await button('Empty today').click();
  ok('and emptied', (await good()) === 0);
  await page.clock.setFixedTime(new Date('2027-03-02T09:00:00+08:00'));
  await page.reload();
  await opened();
  await button('Today was a good day').click();
  await button('So was yesterday').click();
  ok('yesterday can be filled too', (await good()) === 2 && (await button('So was yesterday').count()) === 0 && /2 good days filled in/.test(await squares.locator('svg').getAttribute('aria-label')));
  // the message stays until it is closed, and may lie over a button until then
  await button('Close this message').click();
  await scan('year-full');
  await page.setViewportSize({ width: 360, height: 740 });
  const small = await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, new Set([...document.querySelectorAll('.bar__pages a')].map((a) => a.getBoundingClientRect().top)).size]);
  ok('a small phone fits it as well', small[0] && small[1] <= 2, String(small));

  const [file] = await Promise.all([page.waitForEvent('download'), button('Download a copy').click()]);
  const copy = JSON.parse(readFileSync(await file.path(), 'utf8'));
  ok('a copy holds the year', copy.year.days.join() === '2027-03-01,2027-03-02' && copy.year.intentions.length === 4);
  await page.clock.setFixedTime(new Date('2028-02-29T09:00:00+08:00'));
  await page.reload();
  await opened();
  ok('the next year begins clean, and the old days are kept', (await page.locator('h1').innerText()) === '2028' && (await squares.locator('rect').count()) === 366 && (await good()) === 0 && (await page.evaluate(() => JSON.parse(localStorage.getItem('daybook:v1')).year.days.length)) === 2);
  await page.evaluate(() => {
    const { year, ...old } = JSON.parse(localStorage.getItem('daybook:v1'));
    localStorage.setItem('daybook:v1', JSON.stringify(old));
  });
  await page.reload();
  await opened();
  ok('an older book still opens', await page.getByText('A year of what?').isVisible());
  ok('no console errors', problems.length === 0, problems.join(' | '));
  await context.close();
});
