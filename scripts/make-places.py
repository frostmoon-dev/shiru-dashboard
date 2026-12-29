"""Makes src/assets/places.txt, the birthplaces the Sky page can look up without asking anyone.

Data: GeoNames (geonames.org), CC BY 4.0. Download cities15000.zip, admin1CodesASCII.txt and countryInfo.txt
from download.geonames.org/export/dump/ into one folder, then: python3 scripts/make-places.py <folder>
"""
import pathlib, sys, zipfile

src = pathlib.Path(sys.argv[1])
countries = {r[0]: r[4] for r in (l.split('\t') for l in (src / 'countryInfo.txt').read_text('utf8').splitlines() if l[0] != '#')}
states = {r[0]: r[1] for r in (l.split('\t') for l in (src / 'admin1CodesASCII.txt').read_text('utf8').splitlines())}
rows = [l.split('\t') for l in zipfile.ZipFile(src / 'cities15000.zip').read('cities15000.txt').decode('utf8').splitlines()]
rows.sort(key=lambda r: -int(r[14]))  # biggest first, so the likeliest place is offered first

areas, zones, lines, seen = {}, {}, [], set()
for r in rows:
    name, plain, country, state = r[1], r[2], countries[r[8]], states.get(f'{r[8]}.{r[10]}', '')
    area = country if state in ('', name, plain) else f'{state}, {country}'
    if (name, area) in seen:
        continue
    seen.add((name, area))
    known_as = plain if plain != name else ''
    lines.append('\t'.join([name, known_as, str(areas.setdefault(area, len(areas))), f'{float(r[4]):.2f}', f'{float(r[5]):.2f}',
                            str(zones.setdefault(r[17], len(zones)))]))
out = pathlib.Path(__file__).parent.parent / 'src/assets/places.txt'
out.write_text('\t'.join(areas) + '\n' + '\t'.join(zones) + '\n' + '\n'.join(lines), 'utf8')
print(len(lines), 'places,', out.stat().st_size // 1024, 'KB')
