import { useEffect, useMemo, useRef, useState } from 'react';
import { Field, useEditing, useForm } from '../app/form';
import { dayAndMonth, longDate, shortDate, timeOfDay } from '../lib/dates';
import { adviceOf, HOUSE, meaningOf, nameOf, placementMeaning, planetName, partOf, titleOf } from '../lib/lore';
import { findPlaces, loadPlaces } from '../lib/places';
import {
  chartOf,
  comingUp,
  degreeOf,
  forwardAgain,
  isRetrograde,
  longitude,
  moonNow,
  PLANETS,
  signOf,
  touches,
  type Birth,
  type Event,
  type Place,
  type Placement,
} from '../lib/sky';
import { book, useBook } from '../lib/store';

const list = new Intl.ListFormat('en-GB');
const clock = (at: number) => timeOfDay(new Date(at)).whole;

/** Offers places as the name is typed. The words stay here: the whole list is already on the device. */
function PlaceField({ start, error, onPick }: { start: Place | undefined; error: string | undefined; onPick: (p: Place | null) => void }) {
  const [typed, setTyped] = useState(start?.name ?? '');
  const [found, setFound] = useState<Place[] | null>(null);
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef('');

  const type = async (words: string) => {
    setTyped(words);
    onPick(null);
    latest.current = words;
    if (words.trim().length < 2) return setFound(null);
    try {
      const all = await loadPlaces();
      setFailed(false);
      // the first search waits for the list, and more may have been typed by then
      if (latest.current === words) setFound(findPlaces(all, words));
    } catch {
      setFailed(true);
      setFound(null);
    }
  };
  const pick = (p: Place) => {
    setTyped(p.name);
    setFound(null);
    onPick(p);
    input.current?.focus();
  };
  const problem = failed ? 'The list of places did not load. Check your connection, then type again.' : error;

  return (
    <div className="field">
      <label htmlFor="birth-place">Town or city of birth</label>
      <input
        id="birth-place"
        name="place"
        ref={input}
        value={typed}
        autoComplete="off"
        aria-invalid={problem !== undefined}
        aria-describedby={problem ? 'birth-place-error' : 'birth-place-hint'}
        onChange={(e) => void type(e.target.value)}
      />
      <p className="field__hint" id="birth-place-hint">
        A nearby larger town is close enough.
      </p>
      {problem && (
        <p className="error" id="birth-place-error">
          {problem}
        </p>
      )}
      <p className="visually-hidden" role="status">
        {found && (found.length ? `${found.length} places to choose from.` : 'No place by that name.')}
      </p>
      {found &&
        (found.length > 0 ? (
          <ul className="places">
            {found.map((p) => (
              <li key={`${p.name}${p.lat}`}>
                <button className="link" type="button" onClick={() => pick(p)}>
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No place by that name. Try a larger town nearby.</p>
        ))}
    </div>
  );
}

function BirthForm({ birth, close }: { birth: Birth | null; close?: () => void }) {
  const [place, setPlace] = useState<Place | null>(birth?.place ?? null);
  const { errors, submit } = useForm(
    ({ date = '' }) => ({
      date:
        !date || Number.isNaN(Date.parse(date))
          ? 'Choose the day you were born.'
          : Date.parse(date) > Date.now() || date < '1900'
            ? 'Choose a day from 1900 until today.'
            : undefined,
      place: place ? undefined : 'Type the name, then choose it from the list.',
    }),
    ({ date = '', time = '' }) => {
      book.setBirth({ date, time, place: place! });
      close?.();
    },
  );
  return (
    <form className="form" noValidate onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && close?.()}>
      <div className="form--pair form">
        <Field
          id="birth-date"
          name="date"
          type="date"
          label="Date of birth"
          errors={errors}
          start={birth?.date}
          focus={close !== undefined}
        />
        <Field
          id="birth-time"
          name="time"
          type="time"
          label="Time, on the clock there"
          errors={errors}
          start={birth?.time}
          hint="Empty if you do not know. Rising sign and houses need it."
        />
      </div>
      <PlaceField start={birth?.place} error={errors.place} onPick={setPlace} />
      <div className="form__actions">
        <button className="btn btn--solid" type="submit">
          {birth ? 'Save the change' : 'Draw my chart'}
        </button>
        {close && (
          <>
            <button className="btn" type="button" onClick={close}>
              Leave it as it was
            </button>
            <button
              className="link"
              type="button"
              onClick={() => {
                book.setBirth(null);
                close();
              }}
            >
              Forget my birth details
            </button>
          </>
        )}
      </div>
    </form>
  );
}

/** The moon as it is lit now. */
function MoonDisc({ angle }: { angle: number }) {
  const waxing = angle <= 180;
  const phase = waxing ? angle : 360 - angle;
  const across = Math.abs(Math.cos((phase * Math.PI) / 180)) * 40;
  return (
    <svg className="moon" width="84" height="84" viewBox="-42 -42 84 84" aria-hidden="true">
      <circle className="moon__dark" r="40" />
      <path
        className="moon__lit"
        transform={waxing ? undefined : 'scale(-1 1)'}
        d={`M0-40A40 40 0 0 1 0 40A${across} 40 0 0 ${phase < 90 ? 0 : 1} 0-40Z`}
      />
    </svg>
  );
}

function eventTitle(e: Event) {
  switch (e.kind) {
    case 'new moon':
      return `New moon in ${e.sign}`;
    case 'full moon':
      return `Full moon in ${e.sign}`;
    case 'enters':
      return `${planetName(e.planet)} enters ${e.sign}`;
    case 'turns back':
      return `${planetName(e.planet)} turns retrograde in ${e.sign}`;
    case 'turns forward':
      return `${planetName(e.planet)} goes forward again in ${e.sign}`;
  }
}

const placed = (lon: number) => `${signOf(lon)} ${degreeOf(lon)}°`;

export default function SkyPage({ now }: { now: Date }) {
  const { birth } = useBook().book;
  const { editing, open, close, button } = useEditing();
  const [minute, setMinute] = useState(() => Date.now());
  useEffect(() => {
    const every = setInterval(() => setMinute(Date.now()), 60_000);
    return () => clearInterval(every);
  }, []);

  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const chart = useMemo(() => birth && chartOf(birth), [birth]);
  const today = useMemo(() => chart && touches(chart, day, nextDay), [chart, day, nextDay]);
  const coming = useMemo(() => comingUp(day, 45), [day]);
  const backwards = useMemo(
    () => PLANETS.filter((p) => isRetrograde(p, day)).map((p) => ({ planet: p, until: forwardAgain(p, day) })),
    [day],
  );
  const moon = moonNow(minute);
  const nextMoon = coming.find((e) => (e.kind === 'full moon' || e.kind === 'new moon') && e.at > minute);
  const others = today ? today.exact.filter((t) => t !== today.headline) : [];
  /** Which of the person's own points sit in a sign, so an event there can say so. */
  const mine = (sign: string) => {
    const here = (chart ?? []).filter((p) => signOf(p.lon) === sign).map((p) => nameOf(p.point));
    return here.length ? `, where your ${list.format(here)} ${here.length > 1 ? 'are' : 'is'}` : '';
  };

  return (
    <>
      <div className="desk">
        <div className="desk__date">
          <h1>Sky</h1>
          <p className="quiet">The moon is in {signOf(moon.lon)}</p>
        </div>

        <section className="one" data-tone="paper" aria-labelledby="touch-title">
          <h2 className="label" id="touch-title">
            {today ? 'How today touches your chart' : 'Before anything else'}
          </h2>
          {!today ? (
            <div className="one__sheet">
              <p className="one__task one__task--none">When and where you began.</p>
              <p>Your chart is worked out here, on this device. These details are saved in this browser and sent to nobody.</p>
              <BirthForm birth={null} />
            </div>
          ) : (
            <div className="one__sheet">
              {today.headline ? (
                <>
                  <p className="one__task one__task--none">{titleOf(today.headline)}.</p>
                  <p>
                    {meaningOf(today.headline)} {adviceOf(today.headline)}
                  </p>
                  <p className="quiet">Exact at {clock(today.headline.at!)}.</p>
                </>
              ) : (
                <>
                  <p className="one__task one__task--none">A quiet sky.</p>
                  <p>Nothing meets your chart exactly today. An ordinary day is a good day to finish things.</p>
                </>
              )}
              {others.length > 0 && (
                <div>
                  <h3 className="label">Also today</h3>
                  <ul className="lines">
                    {others.map((t) => (
                      <li className="line" key={`${t.planet}${t.aspect}${t.point}`}>
                        <p className="line__words">
                          {clock(t.at!)}, {titleOf(t).replace(/^The/, 'the')}
                          <span className="line__step">{partOf(t)}</span>
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {today.near.length > 0 && (
                <div>
                  <h3 className="label">Slowly, over these weeks</h3>
                  <ul className="lines">
                    {today.near.map((t) => (
                      <li className="line" key={`${t.planet}${t.aspect}${t.point}`}>
                        <p className="line__words">
                          {titleOf(t)}
                          <span className="line__step">{meaningOf(t)}</span>
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="moon-title">
          <h2 className="label" id="moon-title">
            The moon now
          </h2>
          <div className="moon__row">
            <MoonDisc angle={moon.angle} />
            <p>
              <strong>{moon.phase}</strong>
              <span className="line__step">
                {Math.round(moon.lit * 100)}% lit, {placed(moon.lon)}
              </span>
            </p>
          </div>
          {nextMoon && (
            <p className="quiet">
              {eventTitle(nextMoon)} on {dayAndMonth(new Date(nextMoon.at))}.
            </p>
          )}
          <h2 className="label panel__next">Retrograde now</h2>
          {backwards.length === 0 ? (
            <p className="quiet">Nothing is moving backwards.</p>
          ) : (
            <ul className="lines">
              {backwards.map(({ planet, until }) => (
                <li className="line" key={planet}>
                  <p className="line__words">
                    {planet} in {signOf(longitude(planet, minute))}
                    {until && <span className="line__step">Until {longDate(new Date(until))}</span>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="wall">
        <div className="wall__stack">
          <section aria-labelledby="coming-title">
            <h2 id="coming-title">Coming up</h2>
            <ul className="lines">
              {coming
                .filter((e) => e.at > minute)
                .slice(0, 8)
                .map((e) => (
                  <li className="line" key={`${e.kind}${e.at}`}>
                    <p className="line__words">
                      {eventTitle(e)}
                      <span className="line__step">
                        {shortDate(new Date(e.at))}
                        {mine(e.sign)}
                      </span>
                    </p>
                  </li>
                ))}
            </ul>
          </section>
          <section aria-labelledby="now-title">
            <h2 id="now-title">Where everything is</h2>
            <dl className="places-now">
              {PLANETS.map((p) => (
                <div key={p}>
                  <dt>{p}</dt>
                  <dd>{placed(longitude(p, minute))}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
        {chart && birth && (
          <section aria-labelledby="chart-title">
            <h2 id="chart-title">Your chart</h2>
            {editing ? (
              <BirthForm birth={birth} close={close} />
            ) : (
              <>
                <ChartLines chart={chart} />
                <button className="btn" type="button" ref={button} onClick={open}>
                  Change my birth details
                </button>
              </>
            )}
          </section>
        )}
        <p className="wall__note quiet">
          Positions are worked out here, to a small part of a degree. The meanings are tradition, not science: take what helps. Place names
          come from <a href="https://www.geonames.org/">GeoNames</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
        </p>
      </div>
    </>
  );
}

function ChartLines({ chart }: { chart: Placement[] }) {
  return (
    <ul className="lines">
      {chart.map((p) => (
        <li className="line" key={p.point}>
          <p className="line__words">
            {p.point === 'Rising' ? 'Rising sign' : p.point} in {placed(p.lon)}
            <span className="line__step">
              {placementMeaning(p, signOf(p.lon))}
              {p.house && p.point !== 'Rising' && ` House ${p.house}, ${HOUSE[p.house - 1]}.`}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}
