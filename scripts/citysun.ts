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

/** The same number for the smaller US places, then a summary of each state for src/lib/states.json. Prices come from scripts/prices.json. */
const t = JSON.parse(readFileSync('public/towns.json', 'utf8'));
for (const r of t.rows) r[8] = Math.round(everyAngle(r[2], recordAt(r[2], r[3], r[7] / 10)!).best.value);
writeFileSync('public/towns.json', JSON.stringify(t));
const prices = JSON.parse(readFileSync('scripts/prices.json', 'utf8')), name = (code: string) => (code === 'DC' ? 'Washington, D.C.' : t.states[code]);
const states = Object.keys(t.states).map((code) => {
  const all: { name: string; people: number; v: number }[] = [
    ...d.rows.filter((r: any) => r[1] === 'US' && r[6] === t.states[code]).map((r: any) => ({ name: r[0], people: r[4], v: r[9] })),
    ...t.rows.filter((r: any) => r[1] === code).map((r: any) => ({ name: r[0], people: r[4], v: r[8] }))];
  const by = [...all].sort((a, b) => a.v - b.v || b.people - a.people), people = all.reduce((s, x) => s + x.people, 0), top = by.filter((x) => x.v === by.at(-1)!.v)[0];
  return { code, name: name(code), places: all.length, perKw: Math.round(all.reduce((s, x) => s + x.v * x.people, 0) / people), least: by[0].v, leastNear: by[0].name, most: top.v, mostNear: top.name, cents: prices.cents[name(code)] };
}).sort((a, b) => a.name.localeCompare(b.name));
if (states.length !== 51 || states.some((s) => !s.cents || !s.places)) throw new Error('A state is missing');
writeFileSync('src/lib/states.json', JSON.stringify({ month: prices.month, rows: states }));
console.log(t.rows.length, 'smaller US places', states.reduce((s, x) => s + x.places, 0), 'in all', [...states].sort((a, b) => b.perKw * b.cents - a.perKw * a.cents).slice(0, 8).map((s) => [s.name, s.perKw, Math.round((s.perKw * s.cents) / 100)]));
