# Working on the day book

- **This repository is public.** Never commit personal content: tasks, money, weight, birth details, health, or keys. Test data is made up and plainly so. The same goes for work: no names, codes, lists or files from an employer.
- Read `DESIGN.md` before any UI or copy work. The look comes from shiru-site; take values from `src/styles/tokens.css` by name.
- UI and copy pass the 40-rule antislop gate from shiru-site (`antislop.md`, `during` mode) before they ship.
- Saved data is one versioned object in `src/lib/store.ts`. If its shape changes, read the old shape too: people have real books saved.
- A page joins the bar only once it exists.
- Before pushing: `npm run build`, then `npm run preview` and `npm test`.
