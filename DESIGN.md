# DESIGN.md: Day book

The shared source for how the day book looks, moves and speaks. Its parent is shiru-site's `DESIGN.md`; this file records only what a planner needs on top.

**Design Read:** a private planner for one person, opened many times a day, in shiru-site's greenhouse archive language, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

## Direction

- **Concept:** the archivist's desk at night. One sheet of paper is lit; the rest waits in the dark.
- **Qualities:** quiet, exact, kind. **Avoid:** scores, streaks, red overdue marks, counts of what is left undone.
- **Signature:** the pocket watch whose dial shows the real time left, and the butterfly that flies only when something is finished.
- **Theme:** fixed dark, like shiru-site, where it was asked for by name.

## Decisions and their reasons

| Choice | Reason |
| --- | --- |
| One task on paper, everything else on the wall | The only bright area on the page is the thing to do next |
| Three tasks a day at most | A short list gets finished; the rest is safe in Later |
| The weekday is the title | It is the first thing a planner should answer |
| A dial of one hour | Each numeral is five minutes, so the slice is true and can be read without numbers |
| The quail stands in the corner | On shiru-site it is the menu; here it takes a thought, so nothing in front has to be left |
| Undo on everything, no "are you sure?" | A question interrupts; an undo does not |
| Messages stay until closed or replaced | Nobody has to be quick |
| Unfinished tasks simply stay | A new day starts without a telling-off |
| Only pictures that do a job: butterfly, watch, quail | Teha found the rose cut-out cluttering; decoration competes with the task |
| Newsprint under the lists | shiru-site's rule: things hang on wallpaper, words sit on newsprint |
| Buttons left of the watch on narrow screens | The quail stands on the right and may not cover one |

## Values

- **Colour:** olive-black page, bone words, blush paper, sage as the one accent. Gold only on the watch. All in `src/styles/tokens.css`.
- **Type:** Alice in Wonderland for page and section titles, 32px or larger (Teha's own choice; non-commercial use only, read-me included). Atkinson Hyperlegible Next for everything read, and for anything typed in, because the display face lacks many characters.
- **Shape:** square corners. Shadows only under paper and cut-outs. No gradients, glows, chips or progress rings.
- **Targets:** 44px at least. Focus is one 2px line; on an outlined button it thickens the edge.

## Motion

Nothing moves by itself. Each movement answers something that was done.

| Movement | What it says |
| --- | --- |
| The paper settles, 320ms | This is a new sheet |
| The butterfly flies once, 1.9s | Something is finished |
| The quail hops when pointed at | It is listening |
| The slice of the dial shrinks | Time is passing |

With `prefers-reduced-motion` only the dial still changes.

## Voice

- Plain and warm. Buttons say what happens: "Put it on the desk", "Let it go".
- Never blame, never cheer. "Done, and put away."
- Errors say what to do next and what was not lost.
- No em dashes. No invented numbers.
