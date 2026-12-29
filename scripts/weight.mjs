// Clicks through every control on the Weight page at three widths, then scans it with axe.
import { readFileSync } from 'node:fs';
import { base, runAll } from './harness.mjs';

await runAll(async ({ width, context, page, ok, button, says, scan, problems }) => {
  const now = () => page.locator('.sum').innerText();
  const eaten = async () => (await page.locator('.digits').innerText()).replace(/\s+/g, ' ');
  const food = page.locator('.panel');
  const paper = page.locator('.one');
  const list = page.locator('.wall section').first();
  const aims = page.locator('.wall__stack section').first();
  const opened = () => page.locator('h1').waitFor();
  const weigh = async (kg) => {
    await page.getByLabel('Weight today, in kg').fill(kg);
    await paper.getByRole('button', { name: 'Write it down' }).click();
  };
  const eat = async (kcal, note = '') => {
    await page.getByLabel('Calories', { exact: true }).fill(kcal);
    await page.getByLabel('In what, if you like').fill(note);
    await button('Add it').click();
  };

  await page.goto(base, { waitUntil: 'load' });
  await opened();
  await page.getByRole('link', { name: 'Weight' }).click();
  ok('the link turns to Weight', (await page.locator('h1').innerText()) === 'Weight' && new URL(page.url()).pathname === '/weight/');
  await page.reload();
  await opened();
  ok('it opens at its own address', (await page.title()) === 'Weight, in the day book' && (await page.locator('.sum').count()) === 0);
  await scan('weight-empty');

  // weighing in
  await weigh('');
  ok('no weight is refused', await page.getByText('Write a weight in kg').isVisible());
  await weigh('645');
  ok('a slip of the finger is refused', await page.getByText('Write a weight in kg').isVisible());
  await weigh('64.5');
  ok('a weigh-in shows', (await now()) === '64.5 kg' && (await says('64.5 kg written down.')) && (await page.locator('.chart').count()) === 0);
  await page.clock.fastForward(3 * 86_400_000);
  await weigh('64,1');
  ok('the second begins the chart', (await now()) === '64.1 kg' && (await page.locator('.chart__dot').count()) === 2);
  ok('nothing is claimed after three days', !/since/.test(await paper.innerText()));
  await list.getByRole('button', { name: /^Remove: 64.1 kg/ }).click();
  ok('a weigh-in can be removed', (await now()) === '64.5 kg');
  await button('Undo').click();
  ok('and brought back', (await now()) === '64.1 kg');

  // food
  await eat('lots');
  ok('words are refused as calories', await food.getByText('Write a whole number').isVisible());
  await eat('450', 'Rice and egg (made up)');
  await eat('1,200');
  ok('calories add up', (await eaten()) === '1,650 kcal' && (await says('1,200 kcal added. 1,650 today.')));
  ok('nothing is offered again yet', (await food.locator('.again').count()) === 0);
  await eat('460', 'rice and egg (made up)');
  await button('Add again: rice and egg').click();
  ok('what is eaten often can be added in one press', (await eaten()) === '2,570 kcal');
  await button('Undo').click();
  await food.getByRole('button', { name: 'Remove: 1,200 kcal' }).click();
  ok('food can be removed', (await eaten()) === '910 kcal');

  // aims
  await button('Set a goal').click();
  await page.getByLabel('Goal weight, in kg').fill('6');
  await page.getByLabel('Calories a day').fill('x');
  await button('Save the change').click();
  ok('unclear aims are refused', (await aims.locator('.error').count()) === 2);
  await page.keyboard.press('Escape');
  ok('Escape leaves them alone', await button('Set a goal').isVisible());
  await button('Set a goal').click();
  await page.getByLabel('Goal weight, in kg').fill('62');
  await page.getByLabel('Calories a day').fill('1000');
  await button('Save the change').click();
  ok('a very low number is answered with care', await aims.getByText('best done with a doctor or dietitian').isVisible());
  ok('the goal joins the chart', (await page.locator('.chart__goal').count()) === 1 && /from your goal of 62.0 kg/.test(await page.locator('.desk__date').innerText()));
  ok('what is left today', await food.getByText('90 left of 1,000.').isVisible());
  await button('Change what you aim for').click();
  await page.getByLabel('Calories a day').fill('800');
  await button('Save the change').click();
  ok('more than that is said without blame', await food.getByText('110 more than 800. Tomorrow starts from nothing.').isVisible());
  await button('Change what you aim for').click();
  await button('Leave it as it was').click();
  await button('Change what you aim for').click();
  await page.getByLabel('Goal weight, in kg').fill('');
  await page.getByLabel('Calories a day').fill('');
  await button('Save the change').click();
  ok('both can be left out', (await page.locator('.chart__goal').count()) === 0 && (await button('Set a goal').isVisible()));

  // tomorrow
  await page.clock.fastForward(86_400_000);
  ok('a new day starts from nothing', (await eaten()) === '0 kcal');
  await page.getByText(/910 kcal/).click();
  ok('yesterday can be opened', await page.locator('.wall__stack').getByText('Rice and egg (made up)').first().isVisible());

  // six weeks, made up
  await page.evaluate(() => {
    const book = JSON.parse(localStorage.getItem('daybook:v1'));
    const day = (d) => new Date(Date.now() - d * 86_400_000).toISOString();
    const swing = [0, 500, -300, 700, 200, -500, 400];
    book.body = {
      goal: 60000,
      limit: 1800,
      foods: [],
      weights: Array.from({ length: 22 }, (_, i) => ({ id: String(i), grams: 68000 - i * 160 + swing[i % 7], at: day(42 - i * 2) })),
    };
    localStorage.setItem('daybook:v1', JSON.stringify(book));
  });
  await page.reload();
  await opened();
  ok('weeks are summed up', /down \d\.\d since/.test(await paper.innerText()), await paper.innerText());
  ok('an ordinary pace gets no remark', (await page.locator('.chart__aside').count()) === 0);
  const chart = await page.locator('.chart svg').boundingBox();
  await page.mouse.move(chart.x + chart.width / 2, chart.y + 80);
  ok('the chart can be read', /^\w{3} \d+ \w+: 6\d\.\d kg, trend/.test(await page.locator('.chart__note').innerText()), await page.locator('.chart__note').innerText());
  const inside = await page.locator('.chart svg text').evaluateAll((all) => {
    const card = document.querySelector('.one').getBoundingClientRect();
    return all.every((t) => t.getBoundingClientRect().left >= card.left && t.getBoundingClientRect().right <= card.right);
  });
  ok('its lettering stays on the paper', inside);
  await page.mouse.move(0, 0);
  await page.getByText('Earlier weigh-ins').click();
  ok('every weigh-in is listed as text', (await list.locator('.line').count()) === 22);
  await scan('weight-full');
  await page.evaluate(() => {
    const book = JSON.parse(localStorage.getItem('daybook:v1'));
    book.body.weights = book.body.weights.map((w, i) => ({ ...w, grams: 80000 - i * 500 }));
    localStorage.setItem('daybook:v1', JSON.stringify(book));
  });
  await page.reload();
  await opened();
  ok('a very quick loss is answered with care', await page.getByText('a doctor is worth asking').isVisible());

  const [file] = await Promise.all([page.waitForEvent('download'), button('Download a copy').click()]);
  ok('a copy holds the weigh-ins', JSON.parse(readFileSync(await file.path(), 'utf8')).body.weights.length === 22);
  await page.evaluate(() => {
    const { body, ...old } = JSON.parse(localStorage.getItem('daybook:v1'));
    localStorage.setItem('daybook:v1', JSON.stringify(old));
  });
  await page.reload();
  await opened();
  ok('an older book still opens', await page.getByText('Nothing written yet.').isVisible());
  ok('no console errors', problems.length === 0, problems.join(' | '));
  await context.close();
});
