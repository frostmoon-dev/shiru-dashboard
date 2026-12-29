// Clicks through every control on the Today page at three widths, then scans it with axe.
// Usage: npm run build, npm run preview, then: npm test [-- http://localhost:4321]
import { readFileSync } from 'node:fs';
import { base, runAll } from './harness.mjs';

await runAll(async ({ width, context, page, ok, button, says, scan, problems }) => {
  const front = () => page.locator('.one__task').innerText();
  const later = page.locator('.wall__later');
  const thoughts = page.locator('.wall__quail');
  const rest = page.locator('.desk__rest');
  const done = page.locator('.wall__done');
  const digits = async () => (await page.locator('.clock__digits').innerText()).replace(/\s+/g, ' ');
  const add = async (title, step = '') => {
    await page.getByLabel('What needs doing?').fill(title);
    await page.getByLabel('First small step').fill(step);
    await page.locator('.form--add button').click();
  };

  await page.goto(base, { waitUntil: 'load' });
  await page.locator('h1').waitFor();
  ok('date and year line', (await page.locator('h1').innerText()) === 'Tuesday' && (await page.locator('.bar__year').innerText()) === '2027 begins in 3 days');
  await page.keyboard.press('Tab');
  ok('the first Tab is the skip link', await page.evaluate(() => document.activeElement.matches('.skip-link')));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  ok('which leads into today', await page.evaluate(() => document.activeElement.id === 'add-title'));
  await scan('empty');

  // adding
  await page.locator('.form--add button').click();
  ok('empty task is refused with a reason', await page.getByText('Write a few words first.').isVisible());
  await add('Sort the test report', 'open the folder.');
  ok('first task goes in front', (await front()) === 'Sort the test report');
  await add('Second');
  await add('Third');
  ok('form says when today is full', await button('Add it to Later').isVisible());
  await add('Fourth');
  ok('the fourth waits in Later', (await later.getByText('Fourth', { exact: true }).isVisible()) && (await rest.locator('.line').count()) === 2);
  await button('Bring to today', later).click();
  ok('a full desk says so and moves nothing', (await page.locator('.status p').innerText()).startsWith('Today already holds 3') && (await later.locator('.line').count()) === 1);
  await scan('full');
  await page.screenshot({ path: `tmp-shots/fold-${width}.png` });

  // moving
  await button('Not now').click();
  ok('Not now moves it behind', (await front()) === 'Second');
  await button('Undo').click();
  ok('Undo brings it back', (await front()) === 'Sort the test report' && (await says('Taken back.')));
  await button('Do this first: Third').click();
  ok('Do this first', (await front()) === 'Third');
  await button('Later: Second').click();
  ok('Later moves a line', (await later.locator('.line').count()) === 2);
  await button('Bring to today: Second').click();
  ok('Bring to today', (await rest.locator('.line').count()) === 2);

  // changing
  const one = page.locator('.one');
  await button('Change: Third').click();
  await one.getByLabel('Task').fill('');
  await button('Save the change').click();
  ok('a task cannot be saved empty', await one.getByText('It needs a few words').isVisible());
  await one.getByLabel('Task').fill('Third, changed');
  await button('Save the change').click();
  ok('Change saves', (await front()) === 'Third, changed');
  await button('Change: Second').click();
  await page.keyboard.press('Escape');
  ok('Escape leaves the task alone', await button('Change: Second').isVisible());
  await button('Change: Second').click();
  await button('Remove').click();
  ok('Remove, then Undo', (await rest.getByText('Second').count()) === 0);
  await button('Undo').click();
  ok('the removed task is back', await rest.getByText('Second').isVisible());

  // finishing
  await button('Done').click();
  ok('Done puts it away and shows the next', (await done.getByText('Third, changed').isVisible()) && (await front()) !== 'Third, changed');
  ok('the butterfly flies', await page.locator('.one__butterfly.is-flying').isVisible());
  ok('focus is not lost', await page.evaluate(() => document.activeElement !== document.body));
  await rest.locator('input[type=checkbox]').first().click();
  ok('a tick puts a line away', (await done.locator('.line').count()) === 2);
  await button('Take it out again').first().click();
  ok('Take it out again', (await done.locator('.line').count()) === 1);
  await button('Close this message').click();
  ok('the message closes', (await page.locator('.status p').innerText()) === '');

  // the quail
  await button('Tell the quail').click();
  await button('Leave it with the quail').click();
  ok('an empty thought is refused', await page.locator('#note-error').isVisible());
  await page.keyboard.press('Escape');
  ok('Escape closes the note', !(await page.locator('.note').isVisible()));
  for (const words of ['A passing idea', 'Another one']) {
    await button('Tell the quail').click();
    await page.keyboard.type(words);
    await page.keyboard.press('Enter');
  }
  ok('the quail keeps thoughts', (await thoughts.locator('.line').count()) === 2);
  await button('Make it a task: A passing idea').click();
  ok('a thought becomes a task for Later', await later.getByText('A passing idea', { exact: true }).isVisible());
  await button('Let it go: Another one').click();
  ok('Let it go', (await thoughts.locator('.line').count()) === 0);
  await button('Tell the quail').click();
  await scan('note');
  await button('Never mind').click();

  // the clock
  ok('the time of day, as this device writes it', /^10:0\d( AM)?$/.test(await digits()) && (await digits()).endsWith('AM') === width < 600, await digits());
  await button('15 minutes').click();
  await page.clock.runFor(60_000);
  ok('the clock counts down', (await page.locator('.bar__time').innerText()) === '14:00 left' && (await page.title()) === '14:00 left');
  ok('and says when it ends', /^Ends at 10:1\d/.test(await page.locator('.clock__note').innerText()), await page.locator('.clock__note').innerText());
  const bar = await page.locator('.clock__left').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
  ok('the bar is as long as the time left', Math.abs(bar - 14 / 15) < 0.01, String(bar));
  await scan('running');
  await button('Pause').click();
  const paused = await page.locator('.bar__time').innerText();
  await page.clock.runFor(60_000);
  ok('Pause holds the time', paused.endsWith('paused') && paused === (await page.locator('.bar__time').innerText()), paused);
  const before5 = await digits();
  await button('+5 minutes').click();
  ok('+5 works while paused', parseInt(await digits()) === parseInt(before5) + 5, `${before5} to ${await digits()}`);
  await scan('paused');
  await button('Carry on').click();
  await page.reload();
  await page.locator('h1').waitFor();
  ok('a reload keeps the countdown running', /left$/.test(await page.locator('.bar__time').innerText()));
  await page.clock.runFor(20 * 60_000);
  await scan('over');
  ok('the end is announced', (await page.locator('.bar__time').innerText()) === 'Time is up' && (await page.title()) === 'Time is up');
  await button('+5 minutes').click();
  await page.clock.runFor(300);
  ok('five more after the end', ['5:00 left', '4:59 left'].includes(await page.locator('.bar__time').innerText()), await page.locator('.bar__time').innerText());
  await button('Stop').click();
  ok('Stop brings the time of day back', (await page.locator('.bar__time').count()) === 0);
  await page.getByLabel('Soft bell at the end').click();
  await page.reload();
  await page.locator('h1').waitFor();
  ok('the bell choice is kept', !(await page.getByLabel('Soft bell at the end').isChecked()));

  // only one thing
  await button('Show only one thing').click();
  ok('everything else goes', (await page.locator('.wall, .desk__rest, .copies').count()) === 0);
  await scan('only');
  await button('Bring the rest back').click();
  ok('and comes back', await later.isVisible());

  // copies
  const [file] = await Promise.all([page.waitForEvent('download'), button('Download a copy').click()]);
  const path = await file.path();
  const before = JSON.parse(readFileSync(path, 'utf8'));
  ok('Download a copy', file.suggestedFilename() === 'day-book-2026-12-29.json' && before.tasks.length === 5);
  await button('Too much today').click();
  ok('Too much today', (await front()) === 'Nothing on the desk.');
  await scan('rest');
  const chooser = async (files) => {
    const [c] = await Promise.all([page.waitForEvent('filechooser'), button('Bring a copy back').click()]);
    await c.setFiles(files);
  };
  await chooser({ name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{"v":1,"tasks":[{}]}') });
  await page.getByText('not a copy of this book').waitFor();
  ok('a wrong file is refused', (await front()) === 'Nothing on the desk.');
  await chooser(path);
  await page.getByText('The copy is back in place.').waitFor();
  ok('Bring a copy back', (await front()) !== 'Nothing on the desk.' && (await page.getByText('not a copy of this book').count()) === 0);

  // midnight: finished things move to earlier days, open ones stay without a word
  const open = await front();
  await page.clock.setFixedTime(new Date('2027-01-01T00:01:00+08:00'));
  await page.reload();
  await page.locator('h1').waitFor();
  ok('New Year', (await page.locator('h1').innerText()) === 'Friday' && (await page.locator('.bar__year').innerText()) === 'Day 1 of 365' && (await front()) === open);
  await page.getByText('Earlier days').click();
  ok('earlier days open', await done.getByText('Tue 29 Dec').isVisible(), await done.innerText());

  ok('no console errors', problems.length === 0, problems.join(' | '));

  // a countdown saved before the clock kept its whole length
  await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('daybook:v1'));
    localStorage.setItem('daybook:v1', JSON.stringify({ ...b, timer: { endsAt: null, left: 60000 } }));
  });
  await page.reload();
  await page.locator('h1').waitFor();
  ok('an older book still opens', (await digits()) === '1:00' && (await front()) === open);

  // storage that is broken, then storage that is blocked
  await page.evaluate(() => localStorage.setItem('daybook:v1', '{broken'));
  await page.reload();
  const [aside] = await Promise.all([page.waitForEvent('download'), button('Download what was set aside').click()]);
  ok('an unreadable book is set aside whole', readFileSync(await aside.path(), 'utf8') === '{broken');
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  await page.reload();
  ok('blocked storage warns', await page.getByText('not letting me save').isVisible().catch(() => false) || (await page.getByText('not letting me save').waitFor().then(() => true, () => false)));
  await add('Still works');
  ok('and the page still works', (await front()) === 'Still works');
  await context.close();
});
