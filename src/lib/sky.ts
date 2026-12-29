import * as A from 'astronomy-engine';

/** Tropical zodiac, seen from the centre of the Earth, as in most Western charts. Longitudes are degrees, 0 to 360. */
export const SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
] as const;
export const PLANETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'] as const;
export type Planet = (typeof PLANETS)[number];
export type ChartPoint = Planet | 'North node' | 'Rising';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const RAD = Math.PI / 180;
const turn = (deg: number) => ((deg % 360) + 360) % 360;
/** The shorter way from b to a, -180 to 180. */
export const apart = (a: number, b: number) => turn(a - b + 180) - 180;

export const signOf = (lon: number) => SIGNS[Math.floor(turn(lon) / 30)]!;
export const degreeOf = (lon: number) => Math.floor(turn(lon) % 30);

export function longitude(planet: Planet, at: number): number {
  const time = new Date(at);
  if (planet === 'Sun') return A.SunPosition(time).elon;
  if (planet === 'Moon') return A.EclipticGeoMoon(time).lon;
  return A.Ecliptic(A.GeoVector(A.Body[planet], time, true)).elon;
}

/** The true node: where the moon's path, as it is moving at that moment, crosses the ecliptic going north. */
export function northNode(at: number): number {
  const time = A.MakeTime(new Date(at));
  const s = A.GeoMoonState(time);
  const rot = A.Rotation_EQJ_ECT(time);
  const r = A.RotateVector(rot, new A.Vector(s.x, s.y, s.z, time));
  const v = A.RotateVector(rot, new A.Vector(s.vx, s.vy, s.vz, time));
  return turn(Math.atan2(r.y * v.z - r.z * v.y, -(r.z * v.x - r.x * v.z)) / RAD);
}

/** The degree of the zodiac rising in the east at a place. */
export function rising(at: number, lat: number, lng: number): number {
  const time = A.MakeTime(new Date(at));
  // the tilt of the Earth, read off the matrix that turns equator into ecliptic
  const tilt = Math.acos(A.Rotation_EQD_ECT(time).rot[1]![1]!);
  const sky = (A.SiderealTime(time) * 15 + lng) * RAD;
  return turn(Math.atan2(Math.cos(sky), -(Math.sin(sky) * Math.cos(tilt) + Math.tan(lat * RAD) * Math.sin(tilt))) / RAD);
}

export const isRetrograde = (planet: Planet, at: number) =>
  planet !== 'Sun' && planet !== 'Moon' && apart(longitude(planet, at + DAY / 4), longitude(planet, at - DAY / 4)) < 0;

/* ---------- Birth ---------- */
export interface Place {
  name: string;
  lat: number;
  lng: number;
  /** IANA name, which knows the clocks of that place in any year. */
  zone: string;
}
export interface Birth {
  /** As on the clock and calendar there: YYYY-MM-DD, and HH:MM or empty when not known. */
  date: string;
  time: string;
  place: Place;
}

/** Turns a clock reading somewhere into a moment. Noon stands in for an unknown time: the middle of what it could be. */
export function birthMoment(b: Birth): number {
  const wall = Date.parse(`${b.date}T${b.time || '12:00'}:00Z`);
  const clocks = new Intl.DateTimeFormat('en-GB', {
    timeZone: b.place.zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  const offset = (at: number) => {
    const p = Object.fromEntries(clocks.formatToParts(at).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!) - at;
  };
  // twice, because the first guess may fall on the other side of a clock change
  return wall - offset(wall - offset(wall));
}

export interface Placement {
  point: ChartPoint;
  lon: number;
  /** Whole-sign house, 1 to 12. Null without a birth time. */
  house: number | null;
}
export const houseOf = (lon: number, risingLon: number) => ((Math.floor(turn(lon) / 30) - Math.floor(turn(risingLon) / 30) + 12) % 12) + 1;

export function chartOf(b: Birth): Placement[] {
  const at = birthMoment(b);
  const up = b.time ? rising(at, b.place.lat, b.place.lng) : null;
  const points: [ChartPoint, number][] = PLANETS.map((p) => [p, longitude(p, at)]);
  points.push(['North node', northNode(at)]);
  if (up !== null) points.push(['Rising', up]);
  return points.map(([point, lon]) => ({ point, lon, house: up === null ? null : houseOf(lon, up) }));
}

/* ---------- Today's sky against a chart ---------- */
export const ASPECTS = { conjunction: 0, sextile: 60, square: 90, trine: 120, opposition: 180 } as const;
export type Aspect = keyof typeof ASPECTS;
export interface Touch {
  planet: Planet;
  aspect: Aspect;
  point: ChartPoint;
  /** When it is exact. Null for a slow planet that is only close by today. */
  at: number | null;
}

/** The moment between two times, at most a day apart, when f crosses zero. Null when it does not. */
function crossing(f: (at: number) => number, from: number, to: number): number | null {
  let [a, b] = [from, to];
  const start = f(a);
  const end = f(b);
  // a jump from one end of the circle to the other changes sign too, but is no crossing
  if (start === 0 || start > 0 === end > 0 || Math.abs(start - end) > 90) return start === 0 ? a : null;
  while (b - a > 1000) {
    const mid = (a + b) / 2;
    if (f(mid) > 0 === start > 0) a = mid;
    else b = mid;
  }
  return Math.round(b);
}

const SLOW: readonly Planet[] = ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
/** How much a touch says about one day in particular: rare ones and personal points first. */
const WEIGHT: Record<Planet, number> = {
  Moon: 1,
  Mercury: 3,
  Venus: 3,
  Sun: 4,
  Mars: 5,
  Jupiter: 6,
  Saturn: 7,
  Uranus: 7,
  Neptune: 7,
  Pluto: 7,
};
const PERSONAL: readonly ChartPoint[] = ['Sun', 'Moon', 'Rising', 'Mercury', 'Venus', 'Mars', 'North node'];

export function touches(chart: Placement[], dayStart: number, dayEnd: number) {
  const exact: Touch[] = [];
  const near: (Touch & { orb: number })[] = [];
  const noon = (dayStart + dayEnd) / 2;
  for (const planet of PLANETS) {
    // positions are the slow part, so each is worked out once
    const seen = new Map<number, number>();
    const lon = (at: number) => seen.get(at) ?? seen.set(at, longitude(planet, at)).get(at)!;
    for (const { point, lon: natal } of chart)
      for (const [aspect, angle] of Object.entries(ASPECTS) as [Aspect, number][])
        for (const side of angle === 0 || angle === 180 ? [angle] : [angle, -angle]) {
          const off = (at: number) => apart(lon(at), natal + side);
          const at = crossing(off, dayStart, noon) ?? crossing(off, noon, dayEnd);
          if (at !== null) exact.push({ planet, aspect, point, at });
          else if (SLOW.includes(planet) && Math.abs(off(noon)) < 1)
            near.push({ planet, aspect, point, at: null, orb: Math.abs(off(noon)) });
        }
  }
  // the moon alone gives several a day, so one at an hour when people are up goes before one in the night
  const awake = (at: number) => at > dayStart + 7 * HOUR && at < dayStart + 23 * HOUR;
  const score = (t: Touch) =>
    WEIGHT[t.planet] * 10 + (awake(t.at!) ? 6 : 0) + (PERSONAL.includes(t.point) ? 5 : 0) + (t.aspect === 'conjunction' ? 3 : 0);
  return {
    headline: [...exact].sort((a, z) => score(z) - score(a) || a.at! - z.at!)[0] ?? null,
    exact: exact.sort((a, z) => a.at! - z.at!),
    near: near.sort((a, z) => a.orb - z.orb).map(({ orb: _, ...t }) => t),
  };
}

/* ---------- What is coming ---------- */
export type Event =
  | { kind: 'new moon' | 'full moon'; sign: string; at: number }
  | { kind: 'enters'; planet: Planet; sign: string; at: number }
  | { kind: 'turns back' | 'turns forward'; planet: Planet; sign: string; at: number };

/** Sign changes, turning points, and new and full moons. The moon changes sign too often to list. */
export function comingUp(from: number, days: number): Event[] {
  const events: Event[] = [];
  for (const [kind, phase] of [
    ['new moon', 0],
    ['full moon', 180],
  ] as const) {
    for (let at = from; ;) {
      const found = A.SearchMoonPhase(phase, new Date(at), 40)?.date.getTime();
      if (!found || found > from + days * DAY) break;
      events.push({ kind, sign: signOf(longitude('Moon', found)), at: found });
      at = found + DAY;
    }
  }
  for (const planet of PLANETS) {
    if (planet === 'Moon') continue;
    const speed = (at: number) => apart(longitude(planet, at + DAY / 8), longitude(planet, at - DAY / 8));
    for (let d = 0; d < days; d++) {
      const [a, b] = [from + d * DAY, from + (d + 1) * DAY];
      const [la, lb] = [longitude(planet, a), longitude(planet, b)];
      if (signOf(la) !== signOf(lb)) {
        const forward = apart(lb, la) > 0;
        const edge = Math.floor((forward ? lb : la) / 30) * 30;
        const at = crossing((t) => apart(longitude(planet, t), edge), a, b);
        if (at !== null) events.push({ kind: 'enters', planet, sign: signOf(lb), at });
      }
      if (planet !== 'Sun') {
        const at = crossing(speed, a, b);
        if (at !== null)
          events.push({ kind: speed(b) < 0 ? 'turns back' : 'turns forward', planet, sign: signOf(longitude(planet, at)), at });
      }
    }
  }
  return events.sort((a, z) => a.at - z.at);
}

/** When a planet that is moving backwards goes forward again. */
export function forwardAgain(planet: Planet, from: number): number | null {
  const speed = (at: number) => apart(longitude(planet, at + DAY / 8), longitude(planet, at - DAY / 8));
  for (let d = 0; d < 200; d++) {
    const at = crossing(speed, from + d * DAY, from + (d + 1) * DAY);
    if (at !== null) return at;
  }
  return null;
}

export const PHASES = [
  'New moon',
  'Waxing crescent',
  'First quarter',
  'Waxing gibbous',
  'Full moon',
  'Waning gibbous',
  'Last quarter',
  'Waning crescent',
] as const;
export function moonNow(at: number) {
  const angle = A.MoonPhase(new Date(at));
  // new, full and the quarters are moments; they keep their names for half a day on either side, about six degrees
  const quarter = Math.round(angle / 90);
  const phase = Math.abs(angle - quarter * 90) < 6.1 ? PHASES[(quarter % 4) * 2]! : PHASES[Math.floor(angle / 90) * 2 + 1]!;
  return { angle, lit: (1 - Math.cos(angle * RAD)) / 2, phase, lon: longitude('Moon', at) };
}
