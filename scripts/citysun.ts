/** Adds the last number to each row of src/lib/cities.json: kWh a year from one kilowatt at the city's best fixed angle,
 *  with 14% losses, from the site's own model. Run after scripts/nasa.py: npx tsx scripts/citysun.ts */
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { everyAngle } from '../src/lib/solar';
import { recordAt, setRecord } from '../src/lib/world';

setRecord(new Uint8ClampedArray(PNG.sync.read(readFileSync('public/nasa.png')).data));
const file = 'src/lib/cities.json', d = JSON.parse(readFileSync(file, 'utf8'));
for (const r of d.rows) r[9] = Math.round(everyAngle(r[2], recordAt(r[2], r[3], r[8] / 10)!).best.value);
writeFileSync(file, JSON.stringify(d));
const s = [...d.rows].sort((a: any, b: any) => b[9] - a[9]);
console.log(d.rows.length, 'best', s.slice(0, 6).map((r: any) => [r[0], r[1], r[9]]), 'least', s.slice(-6).map((r: any) => [r[0], r[1], r[9]]));
