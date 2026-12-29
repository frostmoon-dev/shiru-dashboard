# Delivery gate: the Sky page

30 December 2026. Dials: ENERGY 2 / RHYTHM 2 / MOTION 2. Evidence is `npm test`: the sums on their own, and every control clicked at 1280, 768 and 390, with screenshots.

**Not tested:** real phones, Safari, Firefox, screen readers by ear. Performance: not measured. Rules not listed here are unchanged since the earlier gates in this folder, whose parts this page is built from, and were checked again: PASS.

| Rule | | Evidence |
| --- | --- | --- |
| R-02 copy | PASS | No em dashes in source or docs |
| R-03 mobile | PASS | No sideways scroll, every target 44px or more, a finger's width of every control clear of the quail at the top of the page |
| R-04 icons | PASS | None; the moon is drawn from how much of it is lit |
| R-05 layout | PASS | How today touches the chart, then the moon, then what is coming, then the chart itself |
| R-17 numbers | PASS | Every position is calculated. Checked against the Swiss Ephemeris at 400 moments from 1950 to 2040: the largest difference was a third of an arcminute |
| R-19 animation | PASS | Nothing moves but the paper settling |
| R-24 navigation | PASS | Four pages, each real, each with an address of its own |
| R-25 contrast | PASS | Axe clean; same colours and surfaces as the other pages |
| R-26 controls | PASS | Every button and field is used by the test and its result checked |
| R-27 states | PASS | No chart, loading, a list of places that fails, an unknown place, no birth time, a day with nothing exact |
| R-32 keyboard | PASS | Places are buttons under their field; choosing one returns to it; Escape closes the form |
| R-35 verified | PASS | Built, run, clicked through; no console errors |
| R-36 claims | PASS | "Sent to nobody" is tested: no request carries anything typed, and only this site is asked. Meanings are called tradition on the page |
| R-38 real content | PASS | No sample chart |
| R-39 semantics | PASS | Axe clean; the moon's phase is also in words |
