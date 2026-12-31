// Runs every test at once and fails if any does. An address can be given: npm test -- http://localhost:4321
import { spawn } from 'node:child_process';

const base = process.argv.slice(2);
const runs = [['--test', '--test-reporter=dot', 'scripts/money-sums.test.mjs', 'scripts/body-sums.test.mjs', 'scripts/sky-sums.test.mjs', 'scripts/projects-sums.test.mjs', 'scripts/year-sums.test.mjs', 'scripts/hours-sums.test.mjs'], ['scripts/today.mjs', ...base], ['scripts/money.mjs', ...base], ['scripts/weight.mjs', ...base], ['scripts/sky.mjs', ...base], ['scripts/projects.mjs', ...base], ['scripts/year.mjs', ...base], ['scripts/hours.mjs', ...base]];
const codes = await Promise.all(
  runs.map(
    (args) =>
      new Promise((done) => {
        const child = spawn(process.execPath, args);
        let said = '';
        for (const out of [child.stdout, child.stderr]) out.on('data', (d) => (said += d));
        child.on('close', (code) => {
          console.log(`${args.find((a) => a.endsWith('.mjs'))}\n${said.trim()}\n`);
          done(code);
        });
      }),
  ),
);
process.exitCode = codes.some(Boolean) ? 1 : 0;
