# DESIGN.md: Day book

The shared source for how the day book looks, moves and speaks. Its parent is shiru-site's `DESIGN.md`; this file records only what a planner needs on top.

**Design Read:** a private planner for one person, opened many times a day, in shiru-site's greenhouse archive language, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

## Direction

- **Concept:** the archivist's desk at night. One sheet of paper is lit; the rest waits in the dark.
- **Qualities:** quiet, exact, kind. **Avoid:** scores, streaks, red overdue marks, counts of what is left undone.
- **Signature:** the butterfly that flies only when something is finished, and the quail that takes a stray thought.
- **Theme:** fixed dark, like shiru-site, where it was asked for by name.

## Decisions and their reasons

| Choice | Reason |
| --- | --- |
| One task on paper, everything else on the wall | The only bright area on the page is the thing to do next |
| Three tasks a day at most | A short list gets finished; the rest is safe in Later |
| The weekday is the title | It is the first thing a planner should answer |
| A digital clock, not the pocket watch | Teha asked for it. One look gives the time; while counting down, the bar says the same without numbers |
| "Ends at 4:05 PM" beside the countdown | An end time is easier to plan around than a number of minutes |
| The clock and the bills sit on plain panels | Numbers are read at a glance, so no wallpaper runs behind them |
| The quail stands in the corner | On shiru-site it is the menu; here it takes a thought, so nothing in front has to be left |
| Money shows one number first | "Can I spend this?" is the question; bills and savings are already taken off |
| Over is said in words, never in red | "Over by" and what can be done, without a telling-off |
| The weight chart shows dots and a trend | One heavy day is mostly water; the line keeps it in proportion |
| Nothing works out a calorie number | The person sets one or goes without. A very low number, or a very quick loss, gets one calm sentence about a doctor |
| No streaks and no missed days | Weigh-ins come whenever the person likes, so there is nothing to miss |
| The sky is worked out on the device | Birth details are never sent anywhere, and there is no service to stop working |
| Positions and meanings are kept apart | Positions are astronomy, to a hundredth of a degree; meanings are tradition, and the page says so |
| The moon is drawn | It shows how much is lit now. It is a reading, not a picture |
| One project in front | Coming back is easier when one is already chosen and has left a note |
| Resting, never abandoned | A paused project is not a failure |
| GitHub projects are picked, not poured in | A list of everything is clutter; the rest can wait on GitHub |
| Intentions, not goals | There is nothing to fail at; each has one tiny step that can be sent to Today |
| Empty squares look like the paper they are on | A day without a mark is only a day: no gaps to feel, no streak to break |
| The calm corner offers one thing | Choosing is the hard part, so the page does it |
| The timesheet remembers what rarely changes | Region, category, requester and system stay from the last entry, so most entries are two fields |
| Words choose the category and the requester chooses the region | Those are the rules the work goes by, so nobody has to remember them. It says when it has chosen, and never changes what was chosen by hand |
| The form, the table and the copied rows follow the sheet, column by column | What is typed, what is shown and what is pasted are then the same thing. All thirteen are copied; the number stays a formula, because it depends on the row it lands on |
| Hours opens on the form, with plain lists | Nobody should have to find a file before writing one line. A workplace's own wording comes later, by a private link or its Excel file, and stays in the browser |
| Clearing asks first, unlike everything else | It takes out a whole month of work; the first answer offered also saves it as a file |
| On phones the pages stay and the year scrolls away | Seven names need two lines, and the content needs the room |
| Pages change without a reload | A reload would silence the bell of a running countdown |
| Undo on everything, no "are you sure?" | A question interrupts; an undo does not |
| Messages stay until closed or replaced | Nobody has to be quick |
| Unfinished tasks simply stay | A new day starts without a telling-off |
| Only pictures that do a job: butterfly, quail | Teha found the rose cut-out cluttering; decoration competes with the task |
| Newsprint under the lists | shiru-site's rule: things hang on wallpaper, words sit on newsprint |
| Clock buttons start from the left | The quail stands on the right and may not cover one |

## Values

- **Colour:** olive-black page, bone words, blush paper, sage as the one accent. All in `src/styles/tokens.css`.
- **Type:** Alice in Wonderland for page and section titles and the first words on an empty page, 32px or larger (Teha's own choice; non-commercial use only, read-me included). Atkinson Hyperlegible Next for everything read, and for anything typed in, because the display face lacks many characters.
- **Shape:** square corners. Shadows only under paper and cut-outs. No gradients, glows, chips or progress rings.
- **Targets:** 44px at least. Focus is one 2px line; on an outlined button it thickens the edge.

## Motion

Nothing moves by itself. Each movement answers something that was done.

| Movement | What it says |
| --- | --- |
| The paper settles, 320ms | This is a new sheet |
| The butterfly flies once, 1.9s | Something is finished |
| The quail hops when pointed at | It is listening |
| The clock's bar shortens | Time is passing |

With `prefers-reduced-motion` only the clock still changes.

## Voice

- Plain and warm. Buttons say what happens: "Put it on the desk", "Let it go".
- Never blame, never cheer. "Done, and put away."
- Errors say what to do next and what was not lost.
- No em dashes. No invented numbers.
