# Delivery gate: the Money page

29 December 2026. Dials: ENERGY 2 / RHYTHM 2 / MOTION 2. Evidence is `npm test`: the sums on their own, and every control clicked at 1280, 768 and 390, with screenshots.

**Not tested:** real phones, Safari, Firefox, screen readers by ear. Performance: not measured. Rules not listed here are unchanged since `gate-today.md`, whose parts this page is built from, and were checked again: PASS.

| Rule | | Evidence |
| --- | --- | --- |
| R-02 copy | PASS | No em dashes in source or docs |
| R-03 mobile | PASS | No sideways scroll, every target 44px or more, a finger's width of every control clear of the quail at the top of the page |
| R-05 layout | PASS | Built from the order of use: can I spend, write it down, what is already spoken for, what went, what comes in |
| R-14 cards | PASS | One paper for the one number, one panel for the bills |
| R-15 buttons | PASS | "Write it down", "Set it aside", "Set it up" |
| R-17 numbers | PASS | Every amount comes from what was typed in; it opens with none |
| R-19 animation | PASS | The number settles when it changes, and nothing else moves |
| R-24 navigation | PASS | Today and Money, both real pages with addresses of their own |
| R-25 contrast | PASS | Axe clean; same colours and surfaces as Today |
| R-26 controls | PASS | Every button, tick box and field is used by the test and its result checked |
| R-27 states | PASS | Not set up, empty, full, over, unclear amounts, books from before the page |
| R-32 keyboard | PASS | Opening a form moves into it, closing returns to its button, Escape closes |
| R-35 verified | PASS | Built, run, clicked through; no console errors |
| R-36 claims | PASS | "They stay in this browser" is true: the page sends nothing |
| R-38 real content | PASS | No sample bills or amounts |
| R-39 semantics | PASS | Axe clean; native fields, each with a visible label and its error beside it |
