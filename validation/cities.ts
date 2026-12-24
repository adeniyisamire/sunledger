/** Compares Sunledger with PVWatts, the US government's calculator, in cities around the world.
 *  Runs on GitHub, because it calls public services: npx tsx validation/cities.ts
 *  PVWatts limits its free key, so its answers are kept in pvwatts.json and only missing cities are asked for.
 *  A run asks for at most eight, stops at the first refusal, and prints what it learned for adding to that file. */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fetchWeather } from '../src/lib/climate';
import { produce } from '../src/lib/solar';

/** The first group prompted a change to the model on 23 December 2026. The second and third were not looked at until afterwards. */
export const GROUPS: [string, [string, number, number][]][] = [
  ['Used to find the problem', [['Skyline HS, Sammamish', 47.6, -122.03], ['Portland, Oregon', 45.52, -122.68], ['San Francisco', 37.77, -122.42], ['Phoenix', 33.45, -112.07], ['Denver', 39.74, -104.99], ['Minneapolis', 44.98, -93.27], ['Miami', 25.76, -80.19], ['New York', 40.71, -74.01]]],
  ['New: North America', [['Vancouver', 49.25, -123.12], ['Spokane', 47.66, -117.43], ['Boston', 42.36, -71.06], ['Chicago', 41.88, -87.63], ['Houston', 29.76, -95.37], ['Atlanta', 33.75, -84.39], ['Salt Lake City', 40.76, -111.89], ['Los Angeles', 34.05, -118.24]]],
  ['New: rest of the world', [['London', 51.51, -0.13], ['Madrid', 40.42, -3.7], ['Berlin', 52.52, 13.4], ['Ile-Ife, Nigeria', 7.48, 4.56], ['Nairobi', -1.29, 36.82], ['Cape Town', -33.92, 18.42], ['Delhi', 28.61, 77.21], ['Tokyo', 35.68, 139.69], ['Sydney', -33.87, 151.21], ['Sao Paulo', -23.55, -46.63]]],
];
const json = async (url: string) => { for (let i = 0; ; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(40000) }); if (r.ok) return await r.json(); if (r.status === 429) { i = 9; throw new Error('limit reached'); } if (i > 1) throw new Error(`${r.status} ${(await r.text()).slice(0, 120)}`); } catch (e) { if (i > 1) throw e; } await new Promise((k) => setTimeout(k, 4000)); } };
const TILT = 30;
const known: Record<string, { made: number; lightGap: number }> = JSON.parse(readFileSync(new URL('pvwatts.json', import.meta.url), 'utf8'));
let left = 8; const learned: typeof known = {};
const rows: any[] = [];
for (const [group, cities] of GROUPS) for (const [name, lat, lon] of cities) {
  const row: any = { group, name, lat, lon };
  try {
    const w = await fetchWeather({ lat, lon }), o = produce(lat, w, { kw: 1, tilt: TILT, facing: lat >= 0 ? 180 : 0, losses: 0.14 });
    Object.assign(row, { sun: w.sun, temp: w.temp, ours: o.annual, light: o.onPanel, monthly: o.monthly });
  } catch (e) { row.error = `NASA: ${(e as Error).message}`; }
  if (known[name]) row.pvwatts = known[name];
  else if (left > 0 && row.ours) try {
    left--;
    const p = await json(`https://developer.nlr.gov/api/pvwatts/v8.json?api_key=DEMO_KEY&system_capacity=1&module_type=0&losses=14&array_type=1&tilt=${TILT}&azimuth=${lat >= 0 ? 180 : 0}&lat=${lat}&lon=${lon}`);
    row.pvwatts = learned[name] = { made: Math.round(p.outputs.ac_annual), lightGap: Math.round((row.light / (p.outputs.solrad_annual * 365) - 1) * 100) };
  } catch (e) { row.why = (e as Error).message; if (row.why === 'limit reached') left = 0; }
  rows.push(row);
  await new Promise((k) => setTimeout(k, 600));
}
const pct = (a?: number, b?: number) => (a && b ? `${a >= b ? '+' : ''}${((a / b - 1) * 100).toFixed(0)}%` : '');
const n = (v?: number) => (v ? Math.round(v).toLocaleString('en') : '');
const typical = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] : NaN);
const lines = GROUPS.flatMap(([g]) => {
  const mine = rows.filter((r) => r.group === g), gaps = mine.filter((r) => r.ours && r.pvwatts).map((r) => r.ours / r.pvwatts.made - 1);
  return ['', `### ${g}`, '', '| City | Sunledger, kWh per kW | PVWatts | Gap | Gap in light alone |', '|---|---|---|---|---|',
    ...mine.map((r) => `| ${r.name} | ${n(r.ours)} | ${n(r.pvwatts?.made)} | ${pct(r.ours, r.pvwatts?.made)} | ${r.pvwatts ? `${r.pvwatts.lightGap > 0 ? '+' : ''}${r.pvwatts.lightGap}%` : (r.error ?? r.why ?? 'not asked yet')} |`),
    '', !gaps.length ? 'No answers yet.' : `Typical size of gap ${(100 * typical(gaps.map(Math.abs))).toFixed(1)}%, largest ${(100 * Math.max(...gaps.map(Math.abs))).toFixed(1)}%, average ${(100 * (gaps.reduce((a, b) => a + b, 0) / gaps.length)).toFixed(1)}%, ${gaps.length} cities.`];
}).join('\n');
console.log(lines);
// Does the middle of a one-degree square give the same sunlight as the place itself?
const same: string[] = [];
for (const r of rows.slice(0, 6)) { const w = await fetchWeather({ lat: Math.floor(r.lat) + 0.5, lon: Math.floor(r.lon) + 0.5 }); same.push(`${r.name} ${w.sun.every((v, i) => Math.abs(v - r.sun[i]) < 0.0001)}`); }
console.log('LEARNED ' + JSON.stringify(learned));
console.log('SQUARE ' + same.join('; '));
writeFileSync('cities.json', JSON.stringify(rows));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines + '\n');
