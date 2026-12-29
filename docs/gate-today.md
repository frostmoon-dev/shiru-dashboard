# Delivery gate: the Today page

29 December 2026, run again the same day after the roses went and the digital clock replaced the watch. Dials: ENERGY 2 / RHYTHM 2 / MOTION 2. Evidence is `npm test` (255 checks at 1280, 768 and 390) and screenshots at those widths and 1920, unless said otherwise.

**Not tested:** real phones, Safari, Firefox, whether the bell can be heard, screen readers by ear. Performance: not measured.

## Hard gate

| Rule | | Evidence |
| --- | --- | --- |
| R-02 copy | PASS | Search for em dashes in source and docs: none |
| R-03 mobile | PASS | No sideways scroll, every target 44px or more, nothing pressable under the quail at the top of the page |
| R-17 numbers | PASS | Only the date, the time, the days to 2027 and the time left, all calculated |
| R-18 testimonials | PASS | None |
| R-23 assets | PASS | Nothing new drawn; every picture is one shiru-site already publishes |
| R-24 navigation | PASS | One page, so no navigation; nothing points at a page that does not exist |
| R-25 contrast | PASS | Axe clean. Measured on the lightest pixel of the wallpaper: words 6.32, quiet words 4.52, sage 4.62, errors 4.79. Paper: 5.59 at least |
| R-26 controls | PASS | Every button, tick box and field is used by the test and its result checked |
| R-27 states | PASS | Empty, opening, unreadable and blocked storage, wrong file, empty form |
| R-28 FAQ | PASS | None |
| R-32 keyboard | PASS | Tab, Enter and Escape walked through; focus always visible and never lost after an action |
| R-33 patching | PASS | Features live in source |
| R-34 themes | PASS | One theme, dark |
| R-35 verified | PASS | Built, run, clicked through; no console errors |
| R-36 claims | PASS | "In this browser, on this device, and nowhere else" is true: the page sends nothing |
| R-37 direction | PASS | `DESIGN.md`, inherited from shiru-site |
| R-38 real content | PASS | It opens empty; no sample tasks |
| R-39 semantics | PASS | Axe clean; native buttons, tick boxes and dialog; one h1; reduced motion honoured |
| R-40 performance | PASS | Every picture has its size; no hero image (the focal point is text); no third-party script |

## Purpose gate

| Rule | | Evidence |
| --- | --- | --- |
| R-01 gradients | PASS | None |
| R-04 icons | PASS | No icon set; the only mark is the tick |
| R-06 type | PASS | Both faces come from shiru-site, reasons in `DESIGN.md` |
| R-07 background | PASS | Wallpaper and newsprint are shiru-site's identity |
| R-08 arrows | PASS | None |
| R-09 badges | PASS | None |
| R-10 glass | PASS | None |
| R-12 shadow | PASS | Under the paper and the butterfly, which lie on top of something |
| R-13 glow | PASS | None |
| R-14 cards | PASS | One card, for the one thing; the clock has a panel so no wallpaper runs behind its digits |
| R-19 animation | PASS | Four movements, each with its meaning in `DESIGN.md`; none runs by itself |
| R-22 illustration | PASS | Butterfly and quail each do a job; nothing is there only to decorate |

## Quality locks

| Rule | | Evidence |
| --- | --- | --- |
| R-05 layout | PASS | Built from the order of use: do, time, add, look back |
| R-11 radius | PASS | Square throughout |
| R-15 buttons | PASS | "Put it on the desk", "Leave it with the quail" |
| R-16 buzzwords | PASS | None |
| R-20 identity | PASS | Not mistakable for another planner with the name taken off |
| R-21 dark mode | PASS | Asked for by the owner on shiru-site |
| R-29 palette | PASS | Olive, bone and blush, with sage as the accent |
| R-30 clones | PASS | Resembles shiru-site only |
| R-31 reasons | PASS | Table in `DESIGN.md` |

Liveliness: one focal point (the paper), one accent (sage), one motif (specimens that react). Craftsmanship C-1 to C-5: covered by the rows above.
