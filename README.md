# Day book

A personal planner for 2027, in the look of shiru-site: one thing at a time, on paper, in a greenhouse at night.

**This repository is public. Nothing personal belongs in it:** no tasks, amounts, weights, birth details or keys. All of that stays in the browser that wrote it.

## What is here

- **Today:** one work task in front, two waiting at most, everything else in Later.
- **The clock:** the time of day, or a countdown of 5, 15, 25 or 45 minutes with a bar and the time it ends.
- **The quail:** catches a stray thought from anywhere on the page.
- **Show only one thing:** hides all but the paper and the clock.
- **Hours:** the work timesheet, with one-press entries, rows to copy straight into the original, an Excel file laid out like it, and a way to clear it. It starts with plain lists. A workplace's own come from a private link (`/hours/#lists=`, never sent to a server) or its Excel file, because none of them may be in this repository.
- **Money:** one number that is safe to spend, from payday to payday in RM, after bills and savings.
- **Weight:** weigh-ins whenever, a chart with a trend line and a goal, and calories eaten today.
- **Sky:** how today touches a birth chart, the moon, what is retrograde and what is coming, all worked out on the device.
- **Projects:** the ones that matter now, picked from the public GitHub list, with one in front and its next small step.
- **2027:** up to five intentions with one tiny step each, a square for every good day, and a calm corner that picks one thing when there is too much.
- **Undo** for every change to the lists, and a copy of the whole book to download and bring back.

## Run it

```bash
npm install
npm run dev
```

`npm run build` checks the types and builds to `dist/`. With `npm run preview` running, `npm test` checks the sums, clicks every control at three widths and scans each page with axe. It needs Playwright on the machine.

## Where things are

- `src/lib/store.ts`: everything that is saved, and every change that can be made to it.
- `src/lib/money.ts`, `src/lib/body.ts`, `src/lib/sky.ts`: the sums, on their own so they can be tested.
- `src/app/`: what every page shares: the bar, the quail, the messages and the copies.
- `src/today/`, `src/hours/`, `src/money/`, `src/weight/`, `src/sky/`, `src/projects/`, `src/year/`: one folder for each page.
- `src/lib/projects.ts`: what is asked of GitHub, and whose list it is (`OWNER`).
- `src/lib/year.ts`: the days of the year, and what the calm corner can pick from.
- `src/lib/hours.ts`, `src/lib/excel.ts`: the timesheet, and the reading and writing of Excel. Tests use the made-up workbook in `scripts/workbook.mjs`.
- `src/lib/lore.ts`: what the positions traditionally mean, in words.
- `src/assets/places.txt`: birthplaces from [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), made by `scripts/make-places.py`.
- `src/styles/tokens.css`: colours, sizes and timings.
- `DESIGN.md`: how it looks, moves and speaks, and why.
