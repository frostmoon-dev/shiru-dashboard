import file from '../assets/places.txt?url';
import type { Place } from './sky';

interface Entry {
  place: Place;
  /** What is searched: the name, and the same name in plain letters. */
  keys: string[];
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

let list: Promise<Entry[]> | null = null;
/** The whole list comes over once, so what is typed never leaves the device. Made by scripts/make-places.py. */
export function loadPlaces(): Promise<Entry[]> {
  list ??= fetch(file)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((text) => {
      const [areas = '', zones = '', ...lines] = text.split('\n');
      const area = areas.split('\t');
      const zone = zones.split('\t');
      return lines.map((line) => {
        const [name = '', known = '', a, lat, lng, z] = line.split('\t');
        return {
          place: { name: `${name}, ${area[Number(a)]}`, lat: Number(lat), lng: Number(lng), zone: zone[Number(z)]! },
          keys: known ? [plain(name), plain(known)] : [plain(name)],
        };
      });
    });
  // a failed download may be tried again
  list.catch(() => (list = null));
  return list;
}

/** Up to six places. Names that begin with the words come before names that only hold them; bigger places come first. */
export function findPlaces(entries: Entry[], typed: string): Place[] {
  const words = plain(typed.trim());
  if (words.length < 2) return [];
  const begins: Place[] = [];
  const holds: Place[] = [];
  for (const { place, keys } of entries) {
    if (keys.some((k) => k.startsWith(words))) begins.push(place);
    else if (holds.length < 6 && (keys.some((k) => k.includes(` ${words}`)) || plain(place.name).startsWith(words))) holds.push(place);
    if (begins.length === 6) break;
  }
  return [...begins, ...holds].slice(0, 6);
}
