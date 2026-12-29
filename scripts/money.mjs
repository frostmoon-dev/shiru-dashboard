// Clicks through every control on the Money page at three widths, then scans it with axe.
import { readFileSync } from 'node:fs';
import { base, runAll } from './harness.mjs';

await runAll(async ({ width, context, page, ok, button, says, scan, problems }) => {
  const sum = async () => (await page.locator('.sum').innerText()).replace(/\u00a0/g, ' ');
  const label = () => page.locator('#safe-title').innerText();
  const bills = page.locator('.panel');
  const spent = page.locator('.wall section').first();
  const opened = () => page.locator('h1').waitFor();
  const spend = async (amount, note = '') => {
    await page.getByLabel('I just spent, in RM').fill(amount);
    await page.getByLabel('On what, if you like').fill(note);
    await button('Write it down').click();
  };
  const setAside = async (name, amount) => {
    await bills.locator('#bill-name-new').fill(name);
    await bills.locator('#bill-amount-new').fill(amount);
    await button('Set it aside').click();
  };

  // getting here and back, without losing a countdown
  await page.goto(base, { waitUntil: 'load' });
  await opened();
  await button('15 minutes').click();
  await page.evaluate(() => (window.sameVisit = true));
  await page.getByRole('link', { name: 'Money' }).click();
  ok('the link turns to Money', (await page.locator('h1').innerText()) === 'Money' && new URL(page.url()).pathname === '/money/');
  ok('without a reload, and the countdown goes on', (await page.evaluate(() => window.sameVisit)) && /left$/.test(await page.locator('.bar__time').innerText()));
  await page.goBack();
  ok('Back returns to Today', (await page.locator('h1').innerText()) === 'Tuesday');
  await button('Stop').click();
  ok('the tab has its name again', (await page.title()) === 'Today, in the day book');
  await page.goto(`${base}/money/`);
  await opened();
  ok('Money opens at its own address', (await page.title()) === 'Money, in the day book' && (await page.locator('[aria-current=page]').innerText()) === 'Money');

  // setting it up
  await scan('money-setup');
  await button('Set it up').click();
  ok('empty numbers are refused', (await page.locator('.error').count()) === 2 && (await page.evaluate(() => document.activeElement.id === 'income')));
  await page.getByLabel('What comes in each payday').fill('3000');
  await page.getByLabel('Payday, as a day').fill('32');
  await button('Set it up').click();
  ok('a day that does not exist is refused', await page.getByText('Write a day from 1 to 31.').isVisible());
  await page.getByLabel('Payday, as a day').fill('25');
  await button('Set it up').click();
  ok('it opens with everything safe', (await sum()) === 'RM 3,000.00' && (await page.locator('.desk__date .quiet').innerText()) === 'Payday is Monday 25 January, in 27 days', await page.locator('.desk__date .quiet').innerText());
  await scan('money-empty');

  // bills
  await button('Set it aside').click();
  ok('a bill needs a name and an amount', (await bills.locator('.error').count()) === 2);
  await setAside('Rent (made up)', '900');
  await setAside('Rainy days (made up)', '300.50');
  ok('bills come off first', (await sum()) === 'RM 1,799.50');
  await bills.getByRole('checkbox', { name: 'Rent' }).click();
  ok('a tick marks it paid and changes no sum', (await sum()) === 'RM 1,799.50' && (await bills.innerText()).includes('300.50 still to pay'));
  await bills.getByRole('checkbox', { name: 'Rent' }).click();
  ok('and can be unticked', (await bills.innerText()).includes('1,200.50 still to pay'));
  await bills.getByRole('checkbox', { name: 'Rent' }).click();
  await button('Change: Rainy days').click();
  await bills.locator('.lines').getByLabel('Each month, in RM').fill('300,50');
  await button('Save the change').click();
  ok('an unclear amount is refused', await bills.getByText('Write an amount like').isVisible());
  await bills.locator('.lines').getByLabel('Each month, in RM').fill('300');
  await button('Save the change').click();
  ok('a bill can be changed', (await sum()) === 'RM 1,800.00');
  await button('Change: Rainy days').click();
  await button('Leave it as it was').click();
  await button('Change: Rainy days').click();
  await page.keyboard.press('Escape');
  ok('or left alone', await button('Change: Rainy days').isVisible());

  // spending
  await spend('twelve');
  ok('words are refused as an amount', await page.locator('.one .error').isVisible());
  await spend('12.50', 'Lunch (made up)');
  ok('spending comes off', (await sum()) === 'RM 1,787.50' && (await says('RM\u00a012.50 written down. RM\u00a01,787.50 left.')), await page.locator('.status p').innerText());
  ok('the form is ready for the next', await page.evaluate(() => document.activeElement.id === 'spend-amount' && document.activeElement.value === ''));
  await spend('RM 187.50');
  ok('a day is worked out', (await page.locator('.one').innerText()).replace(/\u00a0/g, ' ').includes('About RM 59.25 a day until then.'), await page.locator('.one').innerText());
  await scan('money-full');
  await button('Remove: RM 187.50').click();
  ok('Remove gives it back', (await sum()) === 'RM 1,787.50');
  await button('Undo').click();
  ok('Undo takes it off again', (await sum()) === 'RM 1,600.00' && (await spent.locator('.line').count()) === 2);

  // going over is said plainly
  await spend('1700');
  ok('over is said without a minus', (await label()) === 'Over by' && (await sum()) === 'RM 100.00' && (await page.getByText('A new month begins on Monday 25 January').isVisible()));
  await scan('money-over');
  await button('Undo').click();

  // what comes in
  await button('Change what comes in').click();
  await button('Leave it as it was').click();
  await button('Change what comes in').click();
  ok('Change puts the cursor in the form', await page.evaluate(() => document.activeElement.id === 'income'));
  await page.locator('.wall #income').fill('1,000');
  await button('Save the change').click();
  ok('too many bills are named as the reason', (await label()) === 'Over by' && (await page.getByText('Your bills and savings come to more').isVisible()));
  await button('Undo').click();
  ok('income can be taken back', (await sum()) === 'RM 1,600.00');
  await button('Change: Rainy days').click();
  await button('Remove', bills).click();
  ok('a bill can be removed', (await sum()) === 'RM 1,900.00');
  await button('Undo').click();

  // the quail and the copies work here too
  await button('Tell the quail').click();
  await page.keyboard.type('From the money page');
  await page.keyboard.press('Enter');
  ok('the quail listens here', await says('The quail has it.'));
  const [file] = await Promise.all([page.waitForEvent('download'), button('Download a copy').click()]);
  ok('a copy holds the money', JSON.parse(readFileSync(await file.path(), 'utf8')).money.spends.length === 2);

  // payday: ticks and spending start again, bills stay
  await page.clock.setFixedTime(new Date('2027-01-25T00:01:00+08:00'));
  await page.reload();
  await opened();
  ok('payday starts a new month', (await sum()) === 'RM 1,800.00' && !(await bills.getByRole('checkbox', { name: 'Rent' }).isChecked()));
  await page.getByText('Before this payday').click();
  ok('older spending is kept', await spent.getByText('Lunch (made up), Tue 29 Dec').isVisible());
  await scan('money-payday');
  ok('no console errors', problems.length === 0, problems.join(' | '));

  // books from before this page, and from after it
  await page.evaluate(() => {
    const { money, ...old } = JSON.parse(localStorage.getItem('daybook:v1'));
    localStorage.setItem('daybook:v1', JSON.stringify({ ...old, laterPage: { kept: true } }));
  });
  await page.reload();
  await opened();
  ok('an older book opens and asks to be set up', await button('Set it up').isVisible());
  await page.getByLabel('What comes in each payday').fill('10');
  await page.getByLabel('Payday, as a day').fill('31');
  await button('Set it up').click();
  ok('what this version does not know is passed on', await page.evaluate(() => JSON.parse(localStorage.getItem('daybook:v1')).laterPage.kept));
  await context.close();
});
