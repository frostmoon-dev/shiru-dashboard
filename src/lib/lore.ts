import type { Aspect, ChartPoint, Placement, Planet, Touch } from './sky';

/** What astrologers traditionally say, in plain words. The positions are astronomy; everything in this file is custom. */

const BRINGS: Record<Planet, string> = {
  Sun: 'attention',
  Moon: 'a passing mood',
  Mercury: 'words and plans',
  Venus: 'ease and affection',
  Mars: 'drive, and some heat',
  Jupiter: 'room to grow',
  Saturn: 'limits and patience',
  Uranus: 'surprise',
  Neptune: 'dreams and haze',
  Pluto: 'slow, deep change',
};

const PART: Record<ChartPoint, string> = {
  Sun: 'how you shine',
  Moon: 'how you feel safe',
  Mercury: 'how you think and speak',
  Venus: 'how you love',
  Mars: 'how you act',
  Jupiter: 'how you grow',
  Saturn: 'how you take things seriously',
  Uranus: 'how you break the pattern',
  Neptune: 'how you dream',
  Pluto: 'how you begin again',
  'North node': 'the way forward',
  Rising: 'how you meet the world',
};

const MANNER: Record<string, string> = {
  Aries: 'directly, and first',
  Taurus: 'slowly, and with the senses',
  Gemini: 'with curiosity, in many directions',
  Cancer: 'with care for what is close',
  Leo: 'warmly, and in the open',
  Virgo: 'with precision, and by being useful',
  Libra: 'in balance, with others in mind',
  Scorpio: 'deeply, or not at all',
  Sagittarius: 'freely, looking far ahead',
  Capricorn: 'steadily, for the long run',
  Aquarius: 'in your own way',
  Pisces: 'by feeling, more than by plan',
};

export const HOUSE = [
  'self',
  'money and worth',
  'talk and learning',
  'home',
  'play and making',
  'work and health',
  'partners',
  'what is shared',
  'far places and beliefs',
  'calling',
  'friends',
  'rest and solitude',
];

const VERB: Record<Aspect, string> = {
  conjunction: 'meets',
  sextile: 'helps',
  square: 'pushes against',
  trine: 'flows with',
  opposition: 'stands across from',
};

const gentle = (a: Aspect) => a === 'sextile' || a === 'trine' || a === 'conjunction';

const ADVICE: Record<Planet, [easy: string, hard: string]> = {
  Sun: ['A good day to be seen doing it.', 'Tiring if you try to please everyone. Pick one.'],
  Moon: ['Small, kind things go well in these hours.', 'The feeling is real, and it passes by tomorrow.'],
  Mercury: ['Write it down, send it, ask.', 'Read it twice before you send it.'],
  Venus: ['Make something pretty. Let somebody be nice to you.', 'Sleep on it before you buy it.'],
  Mars: ['Start the thing you have been putting off.', 'Quick to start, quick to snap. Move your body first.'],
  Jupiter: ['Say yes to the bigger version.', 'It is easy to promise too much today.'],
  Saturn: ['Quiet, steady work holds.', 'Slow is not the same as failing.'],
  Uranus: ['Try it the other way round.', 'Leave room in the plan for a change.'],
  Neptune: ['Listen to music, and let it be vague.', 'Check the facts again when your head is clear.'],
  Pluto: ['Let one old thing go.', 'You do not have to win this one.'],
};

const the = (p: Planet) => (p === 'Sun' || p === 'Moon' ? `the ${p.toLowerCase()}` : p);
export const nameOf = (p: ChartPoint) =>
  p === 'Sun' || p === 'Moon' ? p.toLowerCase() : p === 'North node' ? 'north node' : p === 'Rising' ? 'rising sign' : p;
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export const titleOf = (t: Touch) => `${capital(the(t.planet))} ${VERB[t.aspect]} your ${nameOf(t.point)}`;
export const meaningOf = (t: Touch) => `${capital(BRINGS[t.planet])}, touching ${PART[t.point]}.`;
export const partOf = (t: Touch) => `About ${PART[t.point]}.`;
export const adviceOf = (t: Touch) => ADVICE[t.planet][gentle(t.aspect) ? 0 : 1];
export const planetName = (p: Planet) => capital(the(p));
export const placementMeaning = (p: Placement, sign: string) => `${capital(PART[p.point])}: ${MANNER[sign]}.`;
