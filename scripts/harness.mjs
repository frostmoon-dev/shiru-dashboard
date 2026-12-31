// What the page tests share: a browser, one context per width, and a scan of whatever is on screen.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
// Uses the machine's Playwright; add it as a devDependency to run this elsewhere.
const { chromium } = require('playwright');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

export const base = process.argv[2] ?? 'http://localhost:4321';
mkdirSync('tmp-shots', { recursive: true });
const browser = await chromium.launch();
const results = [];
const sizes = [[1280, 800], [768, 1024], [390, 844]];

async function open(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 600, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], timezoneId: 'Asia/Kuala_Lumpur', locale: width < 600 ? 'en-US' : 'en-GB' });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  await page.clock.install({ time: new Date('2026-12-29T10:00:00+08:00') });
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  const ok = (name, pass, detail = '') => results.push({ width, name, pass: Boolean(pass), detail });
  const button = (name, scope = page) => scope.getByRole('button', { name });
  const says = async (words) => (await page.locator('.status p').innerText()) === words;
  const scan = async (name) => {
    // measured standing still: words that are still fading in have no fair contrast
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    // and from the top: further down, the page slides under the bar
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(axe);
    const found = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
    ok(`axe: ${name}`, found.violations.length === 0, found.violations.map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`).join(' | '));
    const layout = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      small: [...document.querySelectorAll('button, summary, label:has([type=checkbox]), .field input, .bar a')]
        .filter((e) => e.checkVisibility() && !e.closest('.visually-hidden'))
        .map((e) => [e.textContent, e.getBoundingClientRect()])
        .filter(([, r]) => r.height < 43.9 || r.width < 43.9)
        .map(([t, r]) => `${t} ${r.width}x${r.height}`),
    }));
    // at the top of the page, everything pressable keeps a finger's width clear of the quail
    const covered = await page.evaluate(() => {
      window.scrollTo(0, 0);
      const q = document.querySelector('.quail').getBoundingClientRect();
      return [...document.querySelectorAll('.one button, .one input, .panel button, .panel label, .panel input:not([type=checkbox])')]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.right > q.left && r.top < q.bottom && r.bottom > q.top && q.left - r.left < 44;
        })
        .map((e) => e.textContent || e.name);
    });
    ok(`the quail covers no button: ${name}`, covered.length === 0, covered.join(', '));
    ok(`no sideways scroll: ${name}`, layout.over <= 0, String(layout.over));
    ok(`targets are 44px: ${name}`, layout.small.length === 0, layout.small.join(', '));
    await page.screenshot({ path: `tmp-shots/${name}-${width}.png`, fullPage: true });
  };
  return { width, context, page, ok, button, says, scan, problems };
}

/** Runs one page's test at every width at once, prints what failed, and sets the exit code. */
export async function runAll(test) {
  const runs = await Promise.allSettled(sizes.map(async (s) => test(await open(...s))));
  runs.forEach((r, i) => r.status === 'rejected' && results.push({ width: sizes[i][0], name: 'run stopped', pass: false, detail: r.reason.message }));
  await browser.close();
  const failed = results.filter((r) => !r.pass);
  failed.forEach((r) => console.log(`FAIL [${r.width}] ${r.name}  ${r.detail}`));
  console.log(`${results.length - failed.length} of ${results.length} passed`);
  process.exitCode = failed.length ? 1 : 0;
}
