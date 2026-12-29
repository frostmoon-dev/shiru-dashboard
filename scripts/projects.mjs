// Clicks through every control on the Projects page at three widths, then scans it with axe.
// GitHub is played by the test: its answers, its silence, and what it is asked.
import { readFileSync } from 'node:fs';
import { base, runAll } from './harness.mjs';

const repo = (name, day, more = {}) => ({
  name,
  full_name: `someone/${name}`,
  pushed_at: `${day}T10:00:00Z`,
  homepage: '',
  description: null,
  archived: false,
  ...more,
});

await runAll(async ({ width, context, page, ok, button, says, scan, problems }) => {
  let answer = [
    repo('lantern', '2026-12-28', { homepage: 'https://lantern.example.com', description: 'A made-up project about lamps.' }),
    repo('moth-diary', '2026-12-20'),
    repo('old-garden', '2025-03-02', { description: 'Made up, and resting' }),
    repo('paper-boat', '2024-01-05', { archived: true }),
  ];
  const asked = [];
  await page.route('https://api.github.com/**', (r) => {
    asked.push(r.request().url());
    return answer ? r.fulfill({ json: answer, headers: { 'access-control-allow-origin': '*' } }) : r.abort();
  });
  const paper = page.locator('.one');
  const panel = page.locator('.panel');
  const section = (name) => page.locator('section', { has: page.getByRole('heading', { name, exact: true }) });
  const opened = () => page.locator('h1').waitFor();

  await page.goto(base, { waitUntil: 'load' });
  await opened();
  await page.getByRole('link', { name: 'Projects' }).click();
  ok('the link turns to Projects', (await page.locator('h1').innerText()) === 'Projects' && new URL(page.url()).pathname === '/projects/');
  ok('GitHub is not asked before it is wanted', asked.length === 0);
  await page.goto(`${base}/projects/`);
  await opened();
  ok('it opens at its own address', (await page.title()) === 'Projects, in the day book');
  await scan('projects-empty');

  // GitHub silent, then answering
  answer = null;
  const real = [
    repo('lantern', '2026-12-28', { homepage: 'https://lantern.example.com', description: 'A made-up project about lamps.' }),
    repo('moth-diary', '2026-12-20'),
    repo('old-garden', '2025-03-02', { description: 'Made up, and resting' }),
    repo('paper-boat', '2024-01-05', { archived: true }),
  ];
  await button('Choose from my GitHub').click();
  await page.getByText('GitHub did not answer. Check').waitFor();
  ok('silence is said, with what to do', await button('Ask again').isVisible());
  answer = real;
  await button('Ask again').click();
  await page.getByRole('checkbox', { name: /lantern/ }).waitFor();
  ok('the list shows, newest first', /^lantern/.test(await paper.locator('.tick .line__words').first().innerText()) && (await paper.getByRole('checkbox').count()) === 4);
  ok('nothing ticked, nothing to add', await button('Add the one I ticked').isDisabled());
  await scan('projects-picker');
  for (const name of [/lantern/, /moth-diary/, /old-garden/]) await page.getByRole('checkbox', { name }).click();
  await page.getByRole('checkbox', { name: /old-garden/ }).click();
  await page.getByRole('checkbox', { name: /old-garden/ }).click();
  await button('Add these 3').click();
  ok('ticked ones arrive', await says('3 projects are here now.'));
  ok('the newest is in front', (await paper.locator('.one__task').innerText()) === 'lantern' && (await paper.innerText()).includes('Last touched yesterday.'));
  ok('the others find their places', (await panel.getByText('moth-diary').isVisible()) && (await section('Resting').getByText('old-garden').isVisible()));
  const site = paper.getByRole('link', { name: 'Open it: lantern' });
  const code = paper.getByRole('link', { name: 'See the code: lantern' });
  ok('links go where they say', (await site.getAttribute('href')) === 'https://lantern.example.com/' && (await code.getAttribute('href')) === 'https://github.com/someone/lantern');
  ok('and open beside the book', (await site.getAttribute('target')) === '_blank' && (await site.getAttribute('rel')) === 'noreferrer');

  // the next small step
  await button('Leave it here for me').click();
  ok('an empty step is refused', await paper.getByText('Write a few words first.').isVisible());
  await page.getByLabel('What is the next small step?').fill('API menu on phones');
  await button('Leave it here for me').click();
  ok('the step is kept as written', await paper.getByText('Next: API menu on phones').isVisible());
  await scan('projects-full');
  await button('Send the step to Today').click();
  ok('it is sent to Today', await says('On the desk.'));
  await page.getByRole('link', { name: 'Today' }).click();
  ok('and is there', (await page.locator('.one__task').innerText()) === 'lantern: API menu on phones');
  await page.goBack();

  // moving
  await button('Put it in front: moth-diary').click();
  ok('another can be put in front', (await paper.locator('.one__task').innerText()) === 'moth-diary');
  await button('Let it rest: moth-diary').click();
  ok('one can rest', (await section('Resting').locator('.line').count()) === 2 && (await paper.locator('.one__task').innerText()) === 'lantern');
  await button('Let it rest: lantern').click();
  ok('all may rest', await page.getByText('All of them are resting.').isVisible());
  await button('Undo').click();
  await button('Pick it up again: old-garden').click();
  ok('one can be picked up again', (await paper.locator('.one__task').innerText()) === 'old-garden');

  // changing
  await button('Change: old-garden').click();
  await paper.getByLabel('Project', { exact: true }).fill('');
  await paper.getByLabel('Link, if it has one').fill('javascript:alert(1)');
  await button('Save the change').click();
  ok('an empty name and an unsafe link are refused', (await paper.locator('.error').count()) === 2);
  await page.keyboard.press('Escape');
  ok('Escape leaves it alone', (await paper.locator('.one__task').innerText()) === 'old-garden');
  await button('Change: old-garden').click();
  await paper.getByLabel('Link, if it has one').fill('garden.example.com');
  await paper.getByRole('radio', { name: 'Finished' }).click();
  await button('Save the change').click();
  ok('it can be finished', (await section('Finished').getByText('old-garden').isVisible()) && (await section('Finished').getByRole('link', { name: 'Open it: old-garden' }).getAttribute('href')) === 'https://garden.example.com/');
  await button('Change: old-garden').click();
  await button('Remove').click();
  ok('and removed from here', (await section('Finished').locator('.line').count()) === 0);
  await button('Undo').click();
  ok('Undo brings it back', (await section('Finished').locator('.line').count()) === 1);

  // adding more
  const add = section('Add a project');
  await button('Choose from my GitHub').click();
  await add.getByRole('checkbox').first().waitFor();
  ok('only what is not here is offered', (await add.getByRole('checkbox').count()) === 1);
  await button('Never mind').click();
  await button('Add one by hand').click();
  await button('Add it').click();
  ok('one by hand needs a name', await add.getByText('Give it a name first.').isVisible());
  await add.getByLabel('Project', { exact: true }).fill('A quiet one');
  await button('Add it').click();
  ok('one by hand arrives, with no code link', (await panel.getByText('A quiet one').isVisible()) && (await page.getByRole('link', { name: 'See the code: A quiet one' }).count()) === 0);

  // dates follow GitHub, and survive its silence
  answer = [repo('lantern', '2026-12-29'), ...real.slice(1)];
  await page.reload();
  await opened();
  await paper.getByText('Last touched today.').waitFor();
  ok('dates come up to date by themselves', true);
  ok('without a word', (await page.locator('.status p').innerText()) === '');
  answer = null;
  await page.reload();
  await page.getByText('GitHub did not answer, so the dates may be old').waitFor();
  ok('silence leaves the old dates', await paper.getByText('Last touched today.').isVisible());
  ok('GitHub is only ever asked for the public list', asked.every((u) => /^https:\/\/api\.github\.com\/users\/[\w-]+\/repos\?type=owner&sort=pushed&per_page=100$/.test(u)), asked.join(' '));

  const [file] = await Promise.all([page.waitForEvent('download'), button('Download a copy').click()]);
  const copy = JSON.parse(readFileSync(await file.path(), 'utf8'));
  ok('a copy holds the projects', copy.projects.length === 4);
  copy.projects[0].link = 'javascript:alert(1)';
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('Bring a copy back').click()]);
  await chooser.setFiles({ name: 'day-book.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copy)) });
  await page.getByText('not a copy of this book').waitFor();
  ok('a copy with an unsafe link is refused', true);
  await page.evaluate(() => {
    const { projects, ...old } = JSON.parse(localStorage.getItem('daybook:v1'));
    localStorage.setItem('daybook:v1', JSON.stringify(old));
  });
  await page.reload();
  await opened();
  ok('an older book still opens', await page.getByText('Which ones matter now?').isVisible());
  // the browser itself reports each of the three silences made above
  const own = problems.filter((p) => !/Failed to load resource/.test(p));
  ok('no console errors', own.length === 0, own.join(' | '));
  await context.close();
});
