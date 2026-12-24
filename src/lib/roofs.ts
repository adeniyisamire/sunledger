/** Real yearly output from people's own solar panels, and how it compares with the estimate.
 *
 *  Readings are public, given by choice, and hold no name or address. A place is given
 *  only as the middle of its one-degree square, up to about 80 km away. NASA has one sunlight value per square.
 */
export interface Roof { id: number; lat: number; lon: number; country: string; kw: number; tilt: number; facing: number; year: number; kwh: number; shaded: boolean; /** estimate for the same array, kWh */ estimate: number }
export type Reading = Omit<Roof, 'id' | 'estimate'>;

export const REPO = 'https://github.com/adeniyisamire/sunledger';
/** Real roofs needed before Sunledger says anything about typical accuracy. */
export const ENOUGH = 20;
/** The loss figure every reading is judged against, so that roofs can be compared with each other. */
export const LOSSES = 0.14;

/** The middle of the one-degree square a place sits in, which is the square NASA averages sunlight over.
 *  Rounding to a whole or half degree would land on an edge, and could pick up the square next door. */
export const coarse = (v: number): number => Math.floor(v) + 0.5;

/** Says what is wrong with a reading, or returns an empty list. */
export function problems(r: Reading, thisYear = new Date().getFullYear()): string[] {
  const out: string[] = [], bad = (v: number, lo: number, hi: number) => !Number.isFinite(v) || v < lo || v > hi;
  if (bad(r.lat, -90, 90) || bad(r.lon, -180, 180)) out.push('The place needs a latitude and longitude.');
  if (bad(r.kw, 0.1, 2000)) out.push('The size should be between 0.1 and 2,000 kW.');
  if (bad(r.tilt, 0, 90)) out.push('The slope should be between 0 and 90 degrees.');
  if (bad(r.facing, 0, 359.99)) out.push('The compass bearing should be between 0 and 359.');
  if (bad(r.year, 2000, thisYear - 1) || r.year % 1) out.push(`The year should be a finished one, from 2000 to ${thisYear - 1}.`);
  if (bad(r.kwh, 1, 1e7)) out.push('Enter the kWh your panels made that year.');
  else if (r.kw > 0 && bad(r.kwh / r.kw, 150, 2700)) out.push(`${Math.round(r.kwh / r.kw).toLocaleString('en')} kWh for each kW is outside anything a fixed array makes in a year. Check that the output covers a full year and is in kWh.`);
  return out;
}
/** Output so far from the estimate that a person should look before it is accepted. */
export const surprising = (r: Pick<Roof, 'kwh' | 'estimate'>): boolean => r.kwh / r.estimate < 0.4 || r.kwh / r.estimate > 1.45;

export function verdict(kwh: number, estimate: number, shaded: boolean): { gap: number; text: string; why: string } {
  const gap = estimate > 0 ? kwh / estimate - 1 : 0, p = Math.round(Math.abs(gap) * 100);
  const text = p < 3 ? 'Your roof made almost exactly what Sunledger estimated.' : `Your roof made ${p}% ${gap < 0 ? 'less' : 'more'} than Sunledger estimated.`;
  const why = p < 10 ? 'Weather alone can move a year by this much.'
    : gap < 0 ? (shaded ? 'Shade is the likely reason, since the estimate assumes none.' : 'Common reasons are shade, dirt, snow, a fault, or a cloudy year. If it’s new this year, have the system checked.')
    : 'Common reasons are a sunny year, cool roofs, or panels that beat their label. Check that the size and direction are right.';
  return { gap, text, why };
}

const at = (sorted: number[], q: number) => { const i = (sorted.length - 1) * q, lo = Math.floor(i); return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo); };
export interface Summary { count: number; open: number; countries: number; ready: boolean; /** real output divided by estimate, unshaded roofs only */ middle: number | null; low: number | null; high: number | null }
export function summary(list: Roof[]): Summary {
  const clear = list.filter((r) => !r.shaded && r.estimate > 0).map((r) => r.kwh / r.estimate).sort((a, b) => a - b), ready = clear.length >= ENOUGH;
  return { count: list.length, open: clear.length, countries: new Set(list.map((r) => r.country)).size, ready, middle: ready ? at(clear, 0.5) : null, low: ready ? at(clear, 0.25) : null, high: ready ? at(clear, 0.75) : null };
}

const FIELDS = [['place', 'Place, rounded'], ['country', 'Country'], ['kw', 'Size in kW'], ['tilt', 'Slope in degrees'], ['facing', 'Compass bearing'], ['year', 'Year'], ['kwh', 'Output that year in kWh'], ['shaded', 'Shaded for part of the day']] as const;
const values = (r: Reading): Record<string, string> => ({ place: `${coarse(r.lat)}, ${coarse(r.lon)}`, country: r.country, kw: String(r.kw), tilt: String(r.tilt), facing: String(r.facing), year: String(r.year), kwh: String(Math.round(r.kwh)), shaded: r.shaded ? 'Yes' : 'No' });

/** A public GitHub form, already filled in. The person reads it and presses Submit themselves. */
export const formLink = (r: Reading): string => `${REPO}/issues/new?${new URLSearchParams({ template: 'roof.yml', title: 'Real roof', ...values(r) })}`;
export const asText = (r: Reading): string => FIELDS.map(([k, label]) => `### ${label}\n\n${values(r)[k]}`).join('\n\n');

/** Reads the form back. Everything in it was typed by a stranger, so only plain numbers and a short country name get through. */
export function readForm(body: string): Reading {
  const get = (label: string) => body.replace(/\r/g, '').split(/^### /m).find((p) => p.startsWith(label + '\n'))?.slice(label.length).trim().split('\n')[0].trim() ?? '';
  const num = (s: string) => (/^-?\d{1,8}(?:[.,]\d+)?$/.test(s.replace(/(?<=\d),(?=\d{3}\b)/g, '')) ? Number(s.replace(/(?<=\d),(?=\d{3}\b)/g, '').replace(',', '.')) : NaN);
  const f = Object.fromEntries(FIELDS.map(([k, label]) => [k, get(label)])), [lat, lon] = f.place.split(/\s*,\s*/).map(num);
  return { lat: coarse(lat), lon: coarse(lon ?? NaN), country: f.country.replace(/[^\p{L} .'’()-]/gu, '').slice(0, 60).trim(), kw: num(f.kw), tilt: num(f.tilt), facing: num(f.facing), year: num(f.year), kwh: num(f.kwh), shaded: /^yes$/i.test(f.shaded) };
}
