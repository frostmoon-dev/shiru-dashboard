import { useEffect, useState } from 'react';
import { bookChime, cancelChime } from '../lib/chime';
import { timeOfDay } from '../lib/dates';
import { book, type Timer } from '../lib/store';

const MIN = 60_000;

/** The time now, re-read four times a second while a countdown runs and once a second otherwise. */
function useNow(quick: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const read = () => setNow(Date.now());
    read();
    const every = setInterval(read, quick ? 250 : 1000);
    return () => clearInterval(every);
  }, [quick]);
  return now;
}

const remaining = (timer: Timer | null, now: number) => (timer ? (timer.left ?? Math.max(0, (timer.endsAt ?? 0) - now)) : 0);

const countdown = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The time left, small, in the bar: it stays in sight wherever the page is scrolled. */
export function TimeLeft({ timer, title }: { timer: Timer | null; title: string }) {
  const left = remaining(timer, useNow(timer?.endsAt != null));
  const over = timer !== null && left === 0;
  useEffect(() => {
    document.title = !timer ? title : over ? 'Time is up' : `${countdown(left)} left`;
  }, [timer, over, left, title]);
  return (
    timer && (
      <p className="bar__time">{over ? 'Time is up' : timer.left !== null ? `${countdown(left)}, paused` : `${countdown(left)} left`}</p>
    )
  );
}

export function Clock({ timer, chime }: { timer: Timer | null; chime: boolean }) {
  const now = useNow(timer?.endsAt != null);
  const left = remaining(timer, now);
  const over = timer !== null && left === 0;
  const paused = timer !== null && timer.left !== null;
  const running = timer !== null && !over && !paused;
  const time = timeOfDay(new Date(now));

  const run = (ms: number, total: number) => {
    book.setTimer({ endsAt: Date.now() + ms, left: null, total });
    if (chime) bookChime(ms);
  };
  const pause = () => {
    book.setTimer({ endsAt: null, left, total: timer?.total ?? 0 });
    cancelChime();
  };
  const addFive = () => {
    const total = (timer?.total ?? 0) + 5 * MIN;
    if (paused) book.setTimer({ endsAt: null, left: left + 5 * MIN, total });
    else run(left + 5 * MIN, over ? 5 * MIN : total);
  };
  const stop = () => {
    book.setTimer(null);
    cancelChime();
  };
  const setChime = (on: boolean) => {
    book.setChime(on);
    if (!on) cancelChime();
    else if (running) bookChime(left);
  };

  return (
    <section className="panel clock" aria-labelledby="clock-title">
      <h2 className="label" id="clock-title">
        {!timer ? 'The time now' : over ? 'Time is up' : paused ? 'Paused' : 'Time left'}
      </h2>
      <p className={paused ? 'clock__digits is-paused' : 'clock__digits'}>
        {timer ? (
          countdown(left)
        ) : (
          <>
            {time.digits}
            {time.half && <span className="clock__half"> {time.half}</span>}
          </>
        )}
      </p>
      {/* the same news as the digits, for eyes that would rather not read a number */}
      {timer && timer.total > 0 && (
        <div className="clock__track" aria-hidden="true">
          <div className="clock__left" style={{ transform: `scaleX(${Math.min(1, left / timer.total)})` }} />
        </div>
      )}
      <p className="clock__note">
        {!timer && 'Focus for how many minutes?'}
        {running && `Ends at ${timeOfDay(new Date(now + left)).whole}`}
        {paused && 'Carry on whenever you are ready.'}
        {over && 'Stop here, or take a little longer.'}
      </p>
      <p className="visually-hidden" role="status">
        {over ? 'Time is up.' : ''}
      </p>
      <div className="clock__buttons">
        {!timer &&
          [5, 15, 25, 45].map((m) => (
            <button className="btn" type="button" key={m} aria-label={`${m} minutes`} onClick={() => run(m * MIN, m * MIN)}>
              {m}
            </button>
          ))}
        {running && (
          <button className="btn" type="button" onClick={pause}>
            Pause
          </button>
        )}
        {paused && (
          <button className="btn btn--solid" type="button" onClick={() => run(left, timer.total)}>
            Carry on
          </button>
        )}
        {timer && (
          <>
            <button className="btn" type="button" aria-label="+5 minutes" onClick={addFive}>
              +5
            </button>
            <button className="btn" type="button" onClick={stop}>
              Stop
            </button>
          </>
        )}
      </div>
      <label className="tick tick--small">
        <input type="checkbox" checked={chime} onChange={(e) => setChime(e.target.checked)} />
        <span>Soft bell at the end</span>
      </label>
    </section>
  );
}
