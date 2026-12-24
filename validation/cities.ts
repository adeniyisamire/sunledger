/** Compares Sunledger with PVWatts (US government) and PVGIS (European Commission) in cities around the world.
 *  Runs on GitHub, because it calls three public services: npx tsx validation/cities.ts */
import { appendFileSync, writeFileSync } from 'node:fs';
import { fetchWeather } from '../src/lib/climate';
import { produce } from '../src/lib/solar';

export const CITIES: [string, number, number][] = [
  ['Skyline HS, Sammamish', 47.6, -122.03], ['Portland, Oregon', 45.52, -122.68], ['San Francisco', 37.77, -122.42], ['Phoenix', 33.45, -112.07], ['Denver', 39.74, -104.99], ['Minneapolis', 44.98, -93.27], ['Miami', 25.76, -80.19], ['New York', 40.71, -74.01],
  ['Vancouver', 49.25, -123.12], ['London', 51.51, -0.13], ['Berlin', 52.52, 13.4], ['Madrid', 40.42, -3.7], ['Rome', 41.9, 12.5], ['Oslo', 59.91, 10.75], ['Cairo', 30.04, 31.24], ['Lagos', 6.45, 3.4], ['Ile-Ife', 7.48, 4.56], ['Nairobi', -1.29, 36.82],
  ['Cape Town', -33.92, 18.42], ['Delhi', 28.61, 77.21], ['Mumbai', 19.08, 72.88], ['Singapore', 1.35, 103.82], ['Tokyo', 35.68, 139.69], ['Sydney', -33.87, 151.21], ['Sao Paulo', -23.55, -46.63], ['Lima', -12.05, -77.04], ['Santiago', -33.45, -70.67], ['Quito', -0.18, -78.47],
];
const json = async (url: string) => { for (let i = 0; ; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(40000) }); if (r.ok) return await r.json(); if (i > 1) throw new Error(`${r.status} ${(await r.text()).slice(0, 120)}`); } catch (e) { if (i > 1) throw e; } await new Promise((k) => setTimeout(k, 4000)); } };
const TILT = 30;
const rows: any[] = [];
for (const [name, lat, lon] of CITIES) {
  const row: any = { name, lat, lon };
  try {
    const w = await fetchWeather({ lat, lon }), o = produce(lat, w, { kw: 1, tilt: TILT, facing: lat >= 0 ? 180 : 0, losses: 0.14 });
    Object.assign(row, { sun: w.sun, temp: w.temp, ours: o.annual, light: o.onPanel, monthly: o.monthly });
  } catch (e) { row.error = `NASA: ${(e as Error).message}`; }
  try {
    const p = await json(`https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?lat=${lat}&lon=${lon}&peakpower=1&loss=14&angle=${TILT}&aspect=${lat >= 0 ? 0 : 180}&mountingplace=building&outputformat=json`);
    row.pvgis = { made: p.outputs.totals.fixed.E_y, light: p.outputs.totals.fixed['H(i)_y'], db: p.inputs.meteo_data.radiation_db, monthly: p.outputs.monthly.fixed.map((m: any) => m.E_m) };
  } catch (e) { row.pvgisError = (e as Error).message; }
  if (['Skyline', 'Portland', 'San F', 'Phoenix', 'Denver', 'Minne', 'Miami', 'New Y'].some((k) => name.startsWith(k))) for (const host of ['developer.nrel.gov', 'developer.nlr.gov']) {
    try {
      const p = await json(`https://${host}/api/pvwatts/v8.json?api_key=DEMO_KEY&system_capacity=1&module_type=0&losses=14&array_type=1&tilt=${TILT}&azimuth=180&lat=${lat}&lon=${lon}`);
      row.pvwatts = { made: p.outputs.ac_annual, light: p.outputs.solrad_annual * 365, monthly: p.outputs.ac_monthly }; break;
    } catch (e) { row.pvwattsError = `${host} ${(e as Error).message}`; }
  }
  rows.push(row);
  await new Promise((k) => setTimeout(k, 600));
}
const pct = (a?: number, b?: number) => (a && b ? `${a >= b ? '+' : ''}${((a / b - 1) * 100).toFixed(0)}%` : '');
const n = (v?: number) => (v ? Math.round(v).toLocaleString('en') : '');
const lines = ['| City | Sunledger kWh/kW | PVWatts | Gap | Light gap | PVGIS | Gap | Light gap | PVGIS data |', '|---|---|---|---|---|---|---|---|---|', ...rows.map((r) => `| ${r.name} | ${n(r.ours)} | ${n(r.pvwatts?.made)} | ${pct(r.ours, r.pvwatts?.made)} | ${pct(r.light, r.pvwatts?.light)} | ${n(r.pvgis?.made)} | ${pct(r.ours, r.pvgis?.made)} | ${pct(r.light, r.pvgis?.light)} | ${r.pvgis?.db ?? r.pvgisError ?? ''} ${r.error ?? ''} |`)].join('\n');
console.log(lines);
for (const r of rows.slice(0, 2)) console.log(JSON.stringify(r));
console.log([...new Set(rows.map((r) => r.pvwattsError).filter(Boolean))].join('\n'));
writeFileSync('cities.json', JSON.stringify(rows));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines + '\n');
