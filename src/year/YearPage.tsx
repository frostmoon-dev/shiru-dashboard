import { useState } from 'react';
import { Field, useEditing, useForm } from '../app/form';
import { useWidth } from '../app/useWidth';
import { dayKey, planYear } from '../lib/dates';
import { book, useBook } from '../lib/store';
import { INTENTION_LIMIT, monthsOf, offers, pickOne, type Intention, type Offer } from '../lib/year';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function IntentionForm({ intention, close }: { intention?: Intention; close?: () => void }) {
  const { errors, submit } = useForm(
    ({ words = '' }) => ({ words: words ? undefined : 'Write a few words first.' }),
    ({ words = '', step = '' }, form) => {
      if (intention) book.changeIntention(intention.id, words, step);
      else book.addIntention(words, step);
      if (close) return close();
      form.reset();
      (form.elements.namedItem('words') as HTMLInputElement).focus();
    },
  );
  const id = intention?.id ?? 'new';
  return (
    <form className="form" noValidate onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && close?.()}>
      <Field
        id={`i-words-${id}`}
        name="words"
        label="What do you want more of?"
        errors={errors}
        start={intention?.words}
        focus={intention !== undefined}
      />
      <Field id={`i-step-${id}`} name="step" label="One tiny step towards it" errors={errors} start={intention?.step} />
      <div className="form__actions">
        <button className={intention ? 'btn btn--solid' : 'btn'} type="submit">
          {intention ? 'Save the change' : 'Keep it for the year'}
        </button>
        {intention && (
          <>
            <button className="btn" type="button" onClick={close}>
              Leave it as it was
            </button>
            <button className="link" type="button" onClick={() => book.removeIntention(intention.id)}>
              Remove
            </button>
          </>
        )}
      </div>
    </form>
  );
}

function IntentionLine({ intention: i }: { intention: Intention }) {
  const { editing, open, close, button } = useEditing();
  if (editing)
    return (
      <li className="line">
        <IntentionForm intention={i} close={close} />
      </li>
    );
  return (
    <li className="line">
      <p className="line__words">
        <strong>{i.words}</strong>
        {i.step && <span className="line__step">Tiny step: {i.step}</span>}
      </p>
      <div className="line__actions">
        {i.step && (
          <button className="link" type="button" aria-label={`Send the step to Today: ${i.step}`} onClick={() => book.add(i.step, '')}>
            Send the step to Today
          </button>
        )}
        <button className="link" type="button" aria-label={`Change: ${i.words}`} ref={button} onClick={open}>
          Change
        </button>
      </div>
    </li>
  );
}

/** For when everything asks at once: it chooses, so the person does not have to. */
function CalmCorner({ goToToday }: { goToToday: () => void }) {
  const b = useBook().book;
  const [offer, setOffer] = useState<Offer | null>(null);
  const [asked, setAsked] = useState(false);
  const ask = () => {
    setAsked(true);
    setOffer(pickOne(offers(b), offer));
  };
  const stop = () => {
    setAsked(false);
    setOffer(null);
  };
  return (
    <section className="panel" aria-labelledby="calm-title">
      <h2 className="label" id="calm-title">
        When it is all too much
      </h2>
      <div aria-live="polite">
        {!asked && <p>You do not have to choose. I can pick one small thing from your lists.</p>}
        {asked && !offer && <p>Nothing is waiting for you anywhere. Rest.</p>}
        {offer && (
          <div className="one__sheet" key={offer.words}>
            <p>Only this:</p>
            <p className="one__task">{offer.words}</p>
            {offer.step && <p>First, {offer.step}</p>}
            <p className="quiet">From {offer.from}. Everything else can wait.</p>
          </div>
        )}
      </div>
      <div className="form__actions calm__actions">
        {!asked && (
          <button className="btn btn--solid" type="button" onClick={ask}>
            Pick one thing for me
          </button>
        )}
        {offer && (
          <>
            <button
              className="btn btn--solid"
              type="button"
              onClick={() => {
                book.takeUp(offer);
                stop();
                goToToday();
              }}
            >
              I will do this one
            </button>
            {offers(b).length > 1 && (
              <button className="btn" type="button" onClick={ask}>
                Something else
              </button>
            )}
          </>
        )}
        {asked && (
          <button className="link" type="button" onClick={stop}>
            Not now
          </button>
        )}
      </div>
    </section>
  );
}

const NAMES = 40;
const ROW = 20;
/** Twelve rows of days. The good ones are filled; the others are only days. */
function Squares({ year, good, today }: { year: number; good: ReadonlySet<string>; today: string }) {
  const { box, width } = useWidth();
  const months = monthsOf(year);
  const count = months.flat().filter((d) => good.has(d)).length;
  const pitch = (width - NAMES) / 31;
  const side = pitch * 0.76;
  // on a narrow screen the squares shrink, but the rows keep room for the names of the months
  const row = Math.max(ROW, pitch);
  return (
    <div className="squares" ref={box}>
      {width > 0 && (
        <svg
          width={width}
          height={12 * row}
          viewBox={`0 0 ${width} ${12 * row}`}
          role="img"
          aria-label={`The days of ${year}, in twelve rows. ${count === 1 ? '1 good day' : `${count} good days`} filled in.`}
        >
          {months.map((days, m) => (
            <g key={m} transform={`translate(0 ${m * row})`}>
              <text x="0" y={row / 2} dominantBaseline="central">
                {MONTHS[m]}
              </text>
              {days.map((d, i) => (
                <rect
                  key={d}
                  className={[good.has(d) && 'is-good', d === today && 'is-today'].filter(Boolean).join(' ') || undefined}
                  x={NAMES + i * pitch + 0.5}
                  y={(row - side) / 2}
                  width={side}
                  height={side}
                />
              ))}
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

export default function YearPage({ now, goToToday }: { now: Date; goToToday: () => void }) {
  const { intentions, days } = useBook().book.year;
  const year = planYear(now);
  const good = new Set(days);
  const begun = now.getFullYear() >= year;
  const today = dayKey(now);
  const before = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterday = dayKey(before);
  const marked = [...good].filter((d) => d.startsWith(`${year}-`)).length;

  return (
    <>
      <div className="desk">
        <div className="desk__date">
          <h1>{year}</h1>
        </div>

        <section className="one" data-tone="paper" aria-labelledby="intentions-title">
          <h2 className="label" id="intentions-title">
            What this year is for
          </h2>
          {intentions.length === 0 ? (
            <div className="one__sheet">
              <p className="one__task one__task--none">A year of what?</p>
              <p>Not goals to fail at, only what you want more of. Five at most, and one is plenty.</p>
            </div>
          ) : (
            <ul className="lines">
              {intentions.map((i) => (
                <IntentionLine key={i.id} intention={i} />
              ))}
            </ul>
          )}
          {intentions.length < INTENTION_LIMIT ? (
            <div className="one__more">
              <IntentionForm />
            </div>
          ) : (
            <p className="quiet one__more">That is five, which is enough for a year.</p>
          )}
        </section>

        <CalmCorner goToToday={goToToday} />
      </div>

      <div className="wall">
        <section className="wall__wide" aria-labelledby="days-title">
          <h2 id="days-title">Good days</h2>
          <p className="quiet">
            {!begun
              ? 'From 1 January, fill in a square on any day you did something you meant to.'
              : marked === 0
                ? 'Did you do something you meant to? Fill in the square. The others are only days.'
                : `${marked === 1 ? 'One good day' : `${marked} good days`} so far. The others are only days.`}
          </p>
          <Squares year={year} good={good} today={today} />
          {begun && (
            <div className="form__actions">
              <button
                className={good.has(today) ? 'btn' : 'btn btn--solid'}
                type="button"
                onClick={() => book.markDay(today, !good.has(today))}
              >
                {good.has(today) ? 'Empty today’s square' : 'Today was a good day'}
              </button>
              {yesterday.startsWith(`${year}-`) && !good.has(yesterday) && (
                <button className="btn" type="button" onClick={() => book.markDay(yesterday, true)}>
                  So was yesterday
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
