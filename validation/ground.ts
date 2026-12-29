/** Asks PVWatts how much sunlight its own weather files put on flat ground, so sunlight can be compared with
 *  sunlight before any panel is involved. Answers are kept in ground.json and only missing cities are asked for.
 *  Runs on GitHub: npx tsx validation/ground.ts. It stops at the first refusal and prints what it learned. */
import { appendFileSync, readFileSync } from 'node:fs';
import { GROUPS } from './places';

const known: Record<string, { flat: number; weather: string }> = JSON.parse(readFileSync(new URL('ground.json', import.meta.url), 'utf8'));
const learned: typeof known = {};
for (const [name, lat, lon] of GROUPS.flatMap(([, list]) => list)) {
  if (known[name]) continue;
  const r = await fetch(`https://developer.nlr.gov/api/pvwatts/v8.json?api_key=DEMO_KEY&system_capacity=1&module_type=0&losses=14&array_type=1&tilt=0&azimuth=180&lat=${lat}&lon=${lon}`, { signal: AbortSignal.timeout(40000) });
  if (r.status === 429) { console.log('Limit reached at', name); break; }
  const a: any = await r.json().catch(() => null);
  if (!r.ok || !a?.outputs) { console.log(name, r.status, JSON.stringify(a?.errors ?? '').slice(0, 160)); continue; }
  learned[name] = { flat: +a.outputs.solrad_annual.toFixed(3), weather: a.station_info.weather_data_source };
  await new Promise((k) => setTimeout(k, 800));
}
console.log('LEARNED ' + JSON.stringify(learned));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `Sunlight on flat ground learned for ${Object.keys(learned).length} cities.\n`);
