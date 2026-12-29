import { useEffect, useState } from 'react';
import { bookChime, cancelChime } from '../lib/chime';
import { book, type Timer } from '../lib/store';
import watch from '../assets/pocket-watch.webp';

const MIN = 60_000;
/** Where the painted dial sits in pocket-watch.webp, and how far its XII leans, in degrees from upright. */
const DIAL = { x: 155, y: 502, r: 117, lean: 26 };

function useRemaining(timer: Timer | null) {
  const [now, setNow] = useState(() => Date.now());
  const endsAt = timer?.endsAt ?? null;
  useEffect(() => {
    if (endsAt === null) return;
    const read = () => setNow(Date.now());
    read();
    const every = setInterval(read, 250);
    return () => clearInterval(every);
  }, [endsAt]);
  if (!timer) return 0;
  return timer.left ?? Math.max(0, (endsAt ?? 0) - now);
}

const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** A slice of the dial as wide as the time left. The dial is an hour, so each numeral is five minutes. */
function slice(ms: number) {
  const turn = Math.min(ms / (60 * MIN), 0.9999);
  const at = (t: number) => {
    const a = ((DIAL.lean - 90) * Math.PI) / 180 + t * 2 * Math.PI;
    return `${DIAL.x + DIAL.r * Math.cos(a)} ${DIAL.y + DIAL.r * Math.sin(a)}`;
  };
  return `M${DIAL.x} ${DIAL.y}L${at(0)}A${DIAL.r} ${DIAL.r} 0 ${turn > 0.5 ? 1 : 0} 1 ${at(turn)}Z`;
}

/** The time left, small, in the bar: it stays in sight wherever the page is scrolled. */
export function WatchReading({ timer }: { timer: Timer | null }) {
  const left = useRemaining(timer);
  const over = timer !== null && left === 0;
  useEffect(() => {
    document.title = !timer ? 'Today, in the day book' : over ? 'Time is up' : `${clock(left)} left`;
  }, [timer, over, left]);
  return (
    timer && <p className="bar__time">{over ? 'Time is up' : timer.left !== null ? `${clock(left)}, paused` : `${clock(left)} left`}</p>
  );
}

export function Watch({ timer, chime }: { timer: Timer | null; chime: boolean }) {
  const left = useRemaining(timer);
  const over = timer !== null && left === 0;
  const paused = timer !== null && timer.left !== null;

  const run = (ms: number) => {
    book.setTimer({ endsAt: Date.now() + ms, left: null });
    if (chime) bookChime(ms);
  };
  const pause = () => {
    book.setTimer({ endsAt: null, left });
    cancelChime();
  };
  const stop = () => {
    book.setTimer(null);
    cancelChime();
  };
  const setChime = (on: boolean) => {
    book.setChime(on);
    if (!on) cancelChime();
    else if (timer && !paused && !over) bookChime(left);
  };

  return (
    <section className="watch" aria-labelledby="watch-title">
      <div className="watch__face">
        <img src={watch.src} width={watch.width} height={watch.height} alt="" />
        <svg viewBox={`0 0 ${watch.width} ${watch.height}`} aria-hidden="true">
          {timer && !over && <path className="watch__slice" d={slice(left)} />}
          {timer && (
            <>
              <circle className="watch__middle" cx={DIAL.x} cy={DIAL.y} r="70" />
              <text className="watch__digits" x={DIAL.x} y={DIAL.y}>
                {clock(left)}
              </text>
            </>
          )}
        </svg>
      </div>
      <div className="watch__side">
        <h2 className="label" id="watch-title">
          {!timer ? 'Sit with it for' : over ? 'Time is up' : paused ? 'Paused' : 'Only this, for now'}
        </h2>
        <p className="visually-hidden" role="status">
          {over ? 'Time is up.' : ''}
        </p>
        <div className="watch__buttons">
          {!timer &&
            [5, 15, 25].map((m) => (
              <button className="btn" type="button" key={m} onClick={() => run(m * MIN)}>
                {m} minutes
              </button>
            ))}
          {timer && !over && (
            <button className="btn" type="button" onClick={() => (paused ? run(left) : pause())}>
              {paused ? 'Carry on' : 'Pause'}
            </button>
          )}
          {over && (
            <button className="btn" type="button" onClick={() => run(5 * MIN)}>
              5 more minutes
            </button>
          )}
          {timer && (
            <button className="btn" type="button" onClick={stop}>
              Put it away
            </button>
          )}
        </div>
        <label className="tick tick--small">
          <input type="checkbox" checked={chime} onChange={(e) => setChime(e.target.checked)} />
          <span>Soft bell at the end</span>
        </label>
      </div>
    </section>
  );
}
