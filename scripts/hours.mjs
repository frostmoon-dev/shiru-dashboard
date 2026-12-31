// Clicks through every control on the Hours page at three widths, then scans it with axe. The workbook is made up.
import { readFileSync } from 'node:fs';
import read from 'read-excel-file/node';
import { base, runAll } from './harness.mjs';
import { readLists } from '../src/lib/hours.ts';
import { book } from './workbook.mjs';

const xlsx = (buffer, name = 'timesheet.xlsx') => ({ name, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer });
const good = await book();
const noList = await book({ list: undefined });

await runAll(async ({ width, context, page, ok, button, says, scan, problems }) => {
  const asked = [];
  page.on('request', (r) => asked.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`));
  const paper = page.locator('.one');
  const panel = page.locator('.panel');
  const wall = page.locator('.wall');
  const opened = () => page.locator('h1').waitFor();
  const digits = async () => (await page.locator('.digits').innerText()).replace(/\s+/g, ' ');
  const entries = () => page.evaluate(() => JSON.parse(localStorage.getItem('daybook:v1')).hours.entries);
  const field = (label) => paper.getByLabel(label, { exact: true });
  const choose = async (name, file) => {
    const [c] = await Promise.all([page.waitForEvent('filechooser'), button(name).click()]);
    await c.setFiles(file);
  };
  const fetchFile = async (name) => {
    const [d] = await Promise.all([page.waitForEvent('download'), button(name).click()]);
    await d.saveAs(`tmp-shots/export-${width}.xlsx`);
    return { name: d.suggestedFilename(), rows: (await read(readFileSync(await d.path())))[0].data, sheet: (await read(readFileSync(await d.path())))[0].sheet };
  };

  // finishing something on Today first, to find it here
  await page.goto(base, { waitUntil: 'load' });
  await opened();
  await page.getByLabel('What needs doing?').fill('Sort the made-up report');
  await page.locator('.form--add button').click();
  await button('Done').click();
  await page.getByRole('link', { name: 'Hours' }).click();
  ok('the link turns to Hours', (await page.locator('h1').innerText()) === 'Hours' && new URL(page.url()).pathname === '/hours/');
  await page.goto(`${base}/hours/`);
  await opened();
  ok('it opens at its own address', (await page.title()) === 'Hours, in the day book');
  const lines = await page.locator('.bar__pages a').evaluateAll((all) => new Set(all.map((a) => a.getBoundingClientRect().top)).size);
  ok('the pages take one line, or two on a phone', lines <= (width < 600 ? 2 : 1), String(lines));
  await scan('hours-empty');
  const room = await field('Category').evaluate((s) => {
    const c = getComputedStyle(s);
    return { own: c.appearance, left: c.paddingLeft, arrow: c.backgroundPositionX.split(', ').at(-1), right: parseFloat(c.paddingRight) };
  });
  ok('the arrow of a dropdown keeps the same room as its words', room.own === 'none' && room.arrow === `calc(100% - ${room.left})` && room.right >= 40, JSON.stringify(room));

  // no file, no questions: the form is there from the first visit
  ok('it opens on the form', (await field('Task detail').isVisible()) && (await digits()) === '0 of 8 h');
  await field('Task detail').fill('Weekly meeting');
  await button('1 hours').click();
  await field('Region/Area').selectOption('Asia');
  ok('plain lists choose for the person too', (await field('Category').inputValue()) === 'Regular meetings');
  await button('Write it down').click();
  ok('it is written without any set-up', (await digits()) === '1 of 8 h');
  ok('a missing name is said before copying', await wall.getByText('Your name is not in these rows yet.').isVisible());
  const plain = await fetchFile('Download December 2026');
  ok('plain lists make a file as well', plain.sheet === 'Timesheet' && plain.rows.length === 2 && plain.rows[1][1] === 'Regular meetings');
  await panel.getByRole('button', { name: /^Remove/ }).click();

  // a private link
  const link = (set) => `${base}/hours/#lists=${Buffer.from(JSON.stringify(set)).toString('base64url')}`;
  const { lists } = readLists(await read(good));
  await page.goto(link({ lists: { ...lists, regions: [] }, worker: '', department: '', home: '', fullDay: 8 }));
  ok('a broken link changes nothing and says so', await page.getByText('That link was cut short').waitFor().then(() => true, () => false));
  await page.goto(link({ lists: { ...lists, categories: ['Répété', '海'] }, worker: 'Moth Example', department: 'DEPT', home: 'South', fullDay: 7.5 }));
  await wall.getByText('Moth Example, DEPT, South. A full day is 7.5 hours.').waitFor();
  ok('a link brings the lists and details', (await field('Category').locator('option').allInnerTexts()).slice(-2).join() === 'Répété,海');
  ok('and leaves the address bar', new URL(page.url()).hash === '');
  await button('Undo').click();
  ok('and can be taken back', await button('Add my details').isVisible());

  // the file
  await choose('Read lists from an Excel file', { name: 'notes.xlsx', mimeType: 'text/plain', buffer: Buffer.from('not a workbook') });
  await page.getByText('I could not open that.').waitFor();
  await choose('Read lists from an Excel file', xlsx(noList));
  await page.getByText('no sheets called').waitFor();
  ok('a wrong file is refused with a reason', true);
  await choose('Read lists from an Excel file', xlsx(good));
  await wall.getByLabel('Your full name').waitFor();
  await button('Save my details').click();
  ok('a name is needed', await page.getByText('Write your name as the work file spells it.').isVisible());
  await wall.getByLabel('Your full name', { exact: true }).fill('Moth');
  ok('a name the file does not know is said', await page.getByText('This is not in the file’s list of names.').isVisible());
  await wall.getByLabel('Your full name', { exact: true }).fill('Moth Example');
  ok('the region that reads like home is offered', (await wall.getByLabel('Your own region, for days away').inputValue()) === 'Asia');
  await wall.getByLabel('Your department', { exact: true }).fill('DEPT');
  await wall.getByLabel('Hours in a full day', { exact: true }).fill('x');
  await button('Save my details').click();
  ok('hours must be hours', await page.getByText('Write hours like 8 or 8.5.').isVisible());
  await wall.getByLabel('Hours in a full day', { exact: true }).fill('8');
  await button('Save my details').click();
  ok('it begins empty, on today', (await digits()) === '0 of 8 h' && (await field('Date').inputValue()) === '2026-12-29');
  ok('only the lists are kept from the file', !(await page.evaluate(() => localStorage.getItem('daybook:v1'))).includes('Quail Example'));
  await scan('hours-new');

  // writing
  await button('Write it down').click();
  const refused = await paper.locator('.error').count();
  ok('what is missing is marked', refused === 3 && (await page.evaluate(() => document.activeElement.name === 'detail')), String(refused));
  ok('the dropdowns hold the file’s own words', (await field('Category').locator('option').count()) === 6 && (await field('Region/Area').locator('option').allInnerTexts()).join() === 'Choose one,North,Asia,South');
  await button('Fill in: Sort the made-up report').click();
  ok('finished work can be filled in', (await field('Task detail').inputValue()) === 'Sort the made-up report');
  await button('2 hours').click();
  await field('Category').selectOption({ index: 1 });
  await field('Region/Area').selectOption('North');
  await field('Requester, if any').fill('ABC');
  await field('DevOps No, if any').fill('#22300');
  await button('Write it down').click();
  ok('it is written', (await digits()) === '2 of 8 h' && (await says('2 h on Tue 29 Dec: Sort the made-up report.')), await page.locator('.status p').innerText());
  ok('and no longer offered', (await button('Fill in: Sort the made-up report').count()) === 0);
  ok('what rarely changes is kept, the rest is empty', (await field('Region/Area').inputValue()) === 'North' && (await field('Requester, if any').inputValue()) === 'ABC' && (await field('Task detail').inputValue()) === '' && (await field('Work hours').inputValue()) === '' && (await field('Result').inputValue()) === 'Completed');
  ok('ready for the next', await page.evaluate(() => document.activeElement.name === 'detail'));
  for (const date of ['2026-12-28', '2026-12-29']) {
    await field('Date').fill(date);
    await field('Task detail').fill('Morning check');
    await field('Work hours').fill('0.5');
    await button('Write it down').click();
  }
  ok('the day beside it follows', (await digits()) === '2.5 of 8 h');
  await field('Date').fill('2026-12-28');
  ok('another day shows its own', (await digits()) === '0.5 of 8 h' && (await panel.innerText()).includes('Mon 28 Dec'));
  await button('Write again: Morning check').click();
  ok('what comes back often takes one press', (await digits()) === '1 of 8 h');
  await button('Undo').click();
  ok('Undo takes it out', (await digits()) === '0.5 of 8 h');
  await button('Go to Tue 29 Dec').click();
  await page.waitForFunction(() => document.querySelector('.one [name=date]').value === '2026-12-29');
  ok('days with room can be gone to', await page.evaluate(() => document.activeElement.name === 'detail'));

  // choosing for the person, and never over them
  const category = field('Category');
  await field('DevOps No, if any').fill('1');
  ok('a ticket is a change to the system', (await category.inputValue()).startsWith('(2)') && (await paper.getByText('Chosen from your words.').isVisible()));
  await field('Task detail').fill('Weekly meeting');
  ok('a repeating meeting is a regular one', (await category.inputValue()) === '(3) Regular meetings');
  await category.selectOption({ index: 1 });
  await field('Task detail').fill('Weekly meeting again');
  ok('what was chosen by hand stays', (await category.inputValue()) === '(1) Questions');
  await field('Requester, if any').fill('');
  await field('Region/Area').selectOption('South');
  await field('Requester, if any').fill('abc');
  ok('a region chosen by hand stays too', (await field('Region/Area').inputValue()) === 'South');
  await field('Work hours').fill('1');
  await button('Write it down').click();
  await button('Undo').click();
  await field('Region/Area').selectOption('Asia');
  await page.reload();
  await opened();
  await field('Requester, if any').fill('');
  await field('Requester, if any').fill('ABC');
  ok('a requester brings their region', (await field('Region/Area').inputValue()) === 'North' && (await paper.getByText('As last time for ABC.').isVisible()));
  await field('Requester, if any').fill('');

  // away
  await paper.getByText('Away on Tue 29 Dec?').click();
  await button('Half leave').click();
  const half = (await entries()).at(-1);
  ok('half a day away is half a day', half.hours === 4 && half.detail === 'Half leave' && half.category === '(5) Other (anything else)' && half.requester === 'DEPT' && half.region === 'Asia');
  await scan('hours-full');

  // changing
  await panel.getByRole('button', { name: /^Change: Half leave/ }).click();
  await panel.getByLabel('Work hours', { exact: true }).fill('');
  await panel.getByRole('button', { name: 'Save the change' }).click();
  ok('an entry cannot lose its hours', await panel.getByText('Write hours like 1 or 1.5.').isVisible());
  await page.keyboard.press('Escape');
  await panel.getByRole('button', { name: /^Change: Half leave/ }).click();
  await panel.getByLabel('Work hours', { exact: true }).fill('3.5');
  await panel.getByRole('button', { name: 'Save the change' }).click();
  ok('it can be changed', (await digits()) === '6 of 8 h');
  await panel.getByRole('button', { name: /^Remove: Half leave/ }).click();
  ok('and removed', (await digits()) === '2.5 of 8 h');
  await wall.getByText(/^Mon 28 Dec/).click();
  await wall.getByRole('button', { name: 'Same again today: Morning check, Mon 28 Dec' }).click();
  ok('an older one can be written again today', (await digits()) === '3 of 8 h');
  await button('Undo').click();

  // Excel
  const file = await fetchFile('Download December 2026');
  ok('the file is named for its month', file.name === 'timesheet-2026-12.xlsx' && file.sheet === 'Work');
  ok('its headings are the original ones', file.rows[0].length === 13 && file.rows[0][1] === 'Category\n(Option)', JSON.stringify(file.rows[0]));
  const [, first, second] = file.rows;
  ok('its rows go by day', file.rows.length === 4 && first[6].toISOString().startsWith('2026-12-28') && first[8] === 'Morning check');
  ok('with real dates, numbers and codes', second[7] === 22300 && second[10] === 2 && second[3] === 'Lamp' && second[4] === 'Moth Example' && second[12] === 'X100', JSON.stringify(second));

  const raw = await (await import('node:fs')).promises.readFile('tmp-shots/' + `export-${width}.xlsx`);
  const styles = new TextDecoder().decode((await import('fflate')).unzipSync(raw)['xl/styles.xml']);
  ok('hours are plain numbers', !/"h"|&quot;h/.test(styles));

  // straight into the work file
  await button('Copy all 13 columns').click();
  await page.getByText('Copied. In the work file').waitFor();
  const pasted = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/).map((r) => r.split('\t'));
  const shown = await page.locator('.sheet tr').evaluateAll((all) => all.map((r) => [...r.children].map((c) => c.textContent)));
  ok('the table has every column in the order of the sheet', shown[0].join() === 'No,Category,System,System (displayed),Worker full name,Requester,Date,DevOps No,Task detail,Result,Work hours,Region/Area,Task code' && shown.length === 4, shown[0].join());
  const fits = await page.locator('.sheet').evaluate((e) => e.scrollWidth <= e.clientWidth);
  ok('every column fits, or it says to slide', fits || (await page.getByText('Slide the table sideways').isVisible()));
  ok('what is copied is what is shown', shown.slice(1).every((r, i) => r.slice(1).join('|') === pasted[i].slice(1).join('|')), JSON.stringify(shown));
  ok('all thirteen columns are copied', pasted.length === 3 && pasted.every((r) => r.length === 13 && r[0] === '=ROW()-1' && r[4] === 'Moth Example' && r[9] && r[12]) && pasted[1][6] === '2026/12/29' && pasted[1][10] === '2' && pasted[1][11] === 'North', JSON.stringify(pasted));
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }));
  await button('Copy all 13 columns').click();
  ok('a browser that will not copy says so', await page.getByText('This browser would not let me copy.').waitFor().then(() => true, () => false));

  // months, and clearing
  await button('November 2026').click();
  ok('an empty month says so and offers nothing', (await wall.getByText('Nothing is written for this month.').isVisible()) && (await button('Download November 2026').isDisabled()));
  await field('Date').fill('2026-11-30');
  await button('Write again: Morning check').click();
  await page.getByRole('button', { name: 'December 2026', exact: true }).click();
  await button('Clear December 2026').click();
  ok('clearing asks, and says how much', await page.getByText('Clear December 2026? That takes 3 entries out of this book.').isVisible());
  await scan('hours-clear');
  await button('Keep them').click();
  ok('keeping keeps', (await entries()).length === 4);
  await button('Clear December 2026').click();
  const last = await fetchFile('Download, then clear');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('daybook:v1')).hours.entries.length === 1);
  ok('it downloads, then clears only that month', last.rows.length === 4 && (await entries())[0].date === '2026-11-30' && (await says('Cleared.')));
  await button('Undo').click();
  ok('even that can be undone', (await entries()).length === 4);
  await button('Clear every month').click();
  await button('Clear without a file').click();
  ok('every month can be cleared, and the lists stay', (await entries()).length === 0 && (await page.evaluate(() => JSON.parse(localStorage.getItem('daybook:v1')).hours.lists.categories.length)) === 5);

  // name and lists
  await button('Change my details').click();
  await wall.getByLabel('Hours in a full day').fill('8.5');
  await button('Save my details').click();
  ok('a full day can be changed', (await digits()) === '0 of 8.5 h');
  await choose('Read lists from an Excel file', xlsx(good));
  await button('Leave it as it was').click();
  await choose('Read lists from an Excel file', xlsx(good));
  await wall.getByLabel('Your full name').fill('Quail Example');
  await button('Save my details').click();
  ok('the lists can be read again', await wall.getByText('Quail Example, DEPT, Asia. A full day is 8.5 hours.').isVisible());

  const out = asked.filter((a) => !a.startsWith(`GET ${base}/`) && !/^GET (data|blob):/.test(a));
  ok('nothing of it leaves the browser', out.length === 0 && !asked.some((a) => /Moth|Morning|22300/.test(a)), out.join(' | '));
  await page.setViewportSize({ width: 360, height: 740 });
  ok('a small phone fits it as well', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // a timesheet begun before the department and region were asked for
  await page.evaluate(() => {
    const book = JSON.parse(localStorage.getItem('daybook:v1'));
    delete book.hours.department;
    delete book.hours.home;
    localStorage.setItem('daybook:v1', JSON.stringify(book));
  });
  await page.reload();
  await opened();
  ok('a timesheet from the first version still opens', await wall.getByText('Quail Example, Asia. A full day is 8.5 hours.').isVisible());
  await page.evaluate(() => {
    const { hours, ...old } = JSON.parse(localStorage.getItem('daybook:v1'));
    localStorage.setItem('daybook:v1', JSON.stringify(old));
  });
  await page.reload();
  await opened();
  ok('an older book still opens', await field('Task detail').isVisible());
  ok('no console errors', problems.length === 0, problems.join(' | '));
  await context.close();
});
