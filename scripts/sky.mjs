// Clicks through every control on the Sky page at three widths, then scans it with axe. The birth is made up.
import { readFileSync } from 'node:fs';
import { base, runAll } from './harness.mjs';

await runAll(async ({ width, context, page, ok, button, says, scan, problems }) => {
  const asked = [];
  page.on('request', (r) => asked.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`));
  const paper = page.locator('.one');
  const wall = page.locator('.wall');
  const mine = wall.locator('section', { hasText: 'Your chart' });
  const opened = () => page.locator('.panel').waitFor();
  const place = page.getByLabel('Town or city of birth');

  await page.goto(base, { waitUntil: 'load' });
  await page.locator('h1').waitFor();
  await page.getByRole('link', { name: 'Sky' }).click();
  await opened();
  ok('the link turns to Sky', (await page.locator('h1').innerText()) === 'Sky' && new URL(page.url()).pathname === '/sky/');
  await page.goto(`${base}/sky/`);
  await opened();
  ok('it opens at its own address', (await page.title()) === 'Sky, in the day book');
  ok('the moon shows without a chart', /% lit/.test(await page.locator('.panel').innerText()) && (await wall.getByText('Your chart').count()) === 0);
  await scan('sky-empty');

  // the form
  await button('Draw my chart').click();
  ok('an empty form is refused', (await paper.locator('.error').count()) === 2);
  await page.getByLabel('Date of birth').fill('2099-01-01');
  await button('Draw my chart').click();
  ok('a day to come is refused', await page.getByText('Choose a day from 1900 until today.').isVisible());
  await page.getByLabel('Date of birth').fill('2001-02-03');
  await page.getByLabel('Time, on the clock there').fill('04:05');
  await place.fill('zzzz');
  ok('an unknown place is said', await page.locator('.field').getByText('No place by that name. Try').isVisible().catch(() => false) || (await page.getByText('Try a larger town nearby.').waitFor().then(() => true, () => false)));
  await place.fill('sao pau');
  await page.locator('.places li').first().waitFor();
  ok('accents can be left out', /^São Paulo/.test(await page.locator('.places li').first().innerText()));
  await place.fill('kuala l');
  await page.getByRole('button', { name: 'Kuala Lumpur, Malaysia' }).waitFor();
  await scan('sky-form');
  await button('Draw my chart').click();
  ok('a place must be chosen, not only typed', await page.getByText('Type the name, then choose it from the list.').isVisible());
  await page.getByRole('button', { name: 'Kuala Lumpur, Malaysia' }).click();
  ok('choosing fills it in', (await place.inputValue()) === 'Kuala Lumpur, Malaysia' && (await page.locator('.places').count()) === 0);
  await button('Draw my chart').click();
  ok('the chart is drawn', (await says('Your chart is drawn.')) && (await wall.getByText('Your chart').isVisible()));

  // reading it
  ok('today comes first', (await paper.locator('.one__task').innerText()).length > 5 && /Exact at \d/.test(await paper.innerText()), await paper.innerText());
  ok('all placements are there', (await mine.locator('.line').count()) === 12);
  ok('the sun is in Aquarius on that day', await wall.getByText(/^Sun in Aquarius 14°/).isVisible());
  ok('houses are given', (await wall.getByText(/House \d+, /).count()) === 11);
  ok('what is coming is listed', (await wall.getByText(/^Mars turns retrograde in Virgo/).count()) === 1);
  ok('ten planets now', (await page.locator('.places-now div').count()) === 10);
  await scan('sky-full');
  await page.reload();
  await opened();
  ok('it is kept', await wall.getByText('Your chart').isVisible());

  // without a time
  await button('Change my birth details').click();
  ok('the form opens with what is known', (await page.getByLabel('Date of birth').inputValue()) === '2001-02-03');
  await page.keyboard.press('Escape');
  await button('Change my birth details').click();
  await button('Leave it as it was').click();
  await button('Change my birth details').click();
  await page.getByLabel('Time, on the clock there').fill('');
  await button('Save the change').click();
  ok('no time, no rising sign or houses', (await mine.locator('.line').count()) === 11 && (await wall.getByText(/House \d/).count()) === 0);
  await button('Undo').click();
  ok('Undo brings the time back', (await mine.locator('.line').count()) === 12);

  const [file] = await Promise.all([page.waitForEvent('download'), button('Download a copy').click()]);
  ok('a copy holds the birth', JSON.parse(readFileSync(await file.path(), 'utf8')).birth.date === '2001-02-03');

  // nothing about the birth may leave: only this site is asked, only for files, and never with a word typed
  const out = asked.filter((a) => !a.startsWith(`GET ${base}/`) && !/^GET (data|blob):/.test(a));
  ok('only this site is asked, only for files', out.length === 0, out.join(' | '));
  ok('nothing typed is in any request', !asked.some((a) => /2001|04:05|04%3A05|kuala|paulo/i.test(a)));

  await button('Change my birth details').click();
  await button('Forget my birth details').click();
  ok('it can be forgotten', (await button('Draw my chart').isVisible()) && (await page.evaluate(() => JSON.parse(localStorage.getItem('daybook:v1')).birth === null)));
  ok('no console errors', problems.length === 0, problems.join(' | '));

  // no connection for the list of places
  await page.route('**/places.*', (r) => r.abort());
  await page.reload();
  await opened();
  await place.fill('kuala');
  ok('a list that fails says what to do', await page.getByText('did not load. Check your connection').waitFor().then(() => true, () => false));
  await context.close();
});
