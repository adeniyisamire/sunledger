/** Recomputes the city comparison from the record the site ships with, and saves it for the website.
 *  PVWatts figures are the saved ones in pvwatts.json. Run: npx tsx validation/bundled.ts */
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { cities } from '../src/lib/geo';
import { DAYS, produce } from '../src/lib/solar';
import { recordAt, setRecord } from '../src/lib/world';
import { GROUPS } from './places';

setRecord(new Uint8ClampedArray(PNG.sync.read(readFileSync('public/nasa.png')).data));
const known = JSON.parse(readFileSync('validation/pvwatts.json', 'utf8')), ground = JSON.parse(readFileSync('validation/ground.json', 'utf8'));
const rows = GROUPS.flatMap(([group, list]) => list.filter(([name]) => known[name]).map(([name, lat, lon]) => {
  const c = cities.find((x) => Math.hypot(x.lat - lat, x.lon - lon) < 0.12), w = recordAt(lat, lon, c?.warmer ?? 0)!;
  const ours = Math.round(produce(lat, w, { tilt: 30, facing: lat >= 0 ? 180 : 0, kw: 1, losses: 0.14 }).annual);
  // Sunlight on flat ground, before any panel is involved. kWh per square metre a day, averaged over the year.
  const sun = w.sun.reduce((a, v, i) => a + v * DAYS[i], 0) / 365;
  return { name, new: !group.startsWith('Used'), ours, pvwatts: known[name].made, gap: +((ours / known[name].made - 1) * 100).toFixed(1), sun: +sun.toFixed(2), sunPvwatts: +ground[name].flat.toFixed(2), sunGap: +((sun / ground[name].flat - 1) * 100).toFixed(1) };
}));
writeFileSync('src/lib/checked.json', JSON.stringify(rows, null, 1) + '\n');
for (const r of rows) console.log(r.name.padEnd(24), r.ours, r.pvwatts, `${r.gap}%`, 'sunlight', r.sun, r.sunPvwatts, `${r.sunGap}%`);
