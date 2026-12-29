import { geoArea, geoCentroid, geoContains } from 'd3-geo';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import places from './cities.json';
import middles from './middles.json';
import rows from './countries.json';
import stateRows from './states.json';
import type { Place } from './climate';

export interface Country { id: string; iso: string; name: string; year: number; share: number; solarPerPerson: number | null; usePerPerson: number | null; solarTwh: number | null; carbon: number | null; carbonYear: number | null; history: (number | null)[] }
export const countries = rows as Country[];
export const shapes = (feature(world as any, (world as any).objects.countries) as any).features as { id?: string; properties: { name: string }; geometry: any; type: 'Feature' }[];
export const byId = new Map(countries.map((c) => [c.id, c]));
export const byIso = new Map(countries.map((c) => [c.iso, c]));

const regions = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (iso: string): string => { try { return byIso.get(iso)?.name ?? regions.of(iso) ?? iso; } catch { return iso; } };
const flat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** A listed city. `warmer` corrects NASA's wide average in mountains; `perKw` is a year's output for one kilowatt at its best angle. */
export interface City extends Place { id: number; people: number; height: number; region: string; zone: string; warmer: number; perKw: number }
export const cities: City[] = (places.rows as unknown as [string, string, number, number, number, number, string, number, number, number][]).map(([name, iso, lat, lon, people, height, region, zone, warm, perKw], id) => ({ id, name, iso, lat, lon, people, height: Math.max(-430, height), region, zone: places.zones[zone], warmer: warm / 10, perKw }));

/** US places of 500 to 50,000 people. Empty until loadTowns finishes, so the first page stays light. */
export const towns: City[] = [];
const words = (t: string) => flat(t).replace(/[.’'‘]/g, '').replace(/[,\s]+/g, ' ').trim().replace(/\bst\b/g, 'saint').replace(/^ft /, 'fort ').replace(/^mt /, 'mount ');
interface Entry { c: City; name: string; ways: string[] }
const entry = (c: City, short = ''): Entry => {
  const name = words(c.name), region = words(c.region), country = words(countryName(c.iso));
  return { c, name, ways: [`${name} ${country}`, `${name} ${region} ${country}`, ...(short ? [`${name} ${short} us`] : [])] };
};
const codes = new Map<string, string>(stateRows.rows.map((r) => [r.code === 'DC' ? 'District of Columbia' : r.name, r.code.toLowerCase()]));
const list: Entry[] = cities.map((c) => entry(c, c.iso === 'US' ? codes.get(c.region) : ''));
type TownFile = { zones: string[]; states: Record<string, string>; rows: [string, string, number, number, number, number, number, number, number][] };
export function addTowns(d: TownFile): void {
  if (towns.length) return;
  for (const [i, [name, code, lat, lon, people, height, zone, warm, perKw]] of d.rows.entries()) {
    const c: City = { id: 100000 + i, name, iso: 'US', lat, lon, people, height, region: d.states[code], zone: d.zones[zone], warmer: warm / 10, perKw };
    towns.push(c); list.push(entry(c, code.toLowerCase()));
  }
}
let coming: Promise<boolean> | null = null;
/** Fetches the smaller places once. Without them the main list still works, and a later call tries again. */
export const loadTowns = (url: string): Promise<boolean> => (coming ??= fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((d) => { addTowns(d); return true; }).catch(() => { coming = null; return false; }));

/** The city shown when the globe first opens. */
export const START: Place = cities.find((c) => c.name === 'Seattle' && c.iso === 'US')!;

/** Best matches first: the exact name, then names that start with the text, larger places before smaller. State codes work too: "Paris, TX". Also reads "47.6, -122.3". */
export function findPlaces(text: string): Place[] {
  const q = flat(text.trim());
  const point = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (point && Math.abs(+point[1]) <= 90 && Math.abs(+point[2]) <= 180) return [at(+point[1], +point[2])];
  const w = words(text);
  if (w.length < 2) return [];
  const exact: Place[] = [], starts: Place[] = [], inside: Place[] = [];
  for (const { c, name, ways } of list) {
    if (name === w || ways.some((k) => k === w || k.startsWith(`${w} `) && w.length > name.length)) exact.push(c);
    else if (ways.some((k) => k.startsWith(w))) starts.push(c);
    else if (ways[1].includes(w)) inside.push(c);
  }
  return [...exact, ...starts, ...inside].slice(0, 8);
}

/** A spot on the map. The country comes from its outline, or from the nearest listed city for small islands and coasts. */
export function at(lat: number, lon: number): Place {
  let best = cities[0], gap = Infinity;
  for (const c of [...cities, ...towns]) {
    const dx = (((c.lon - lon + 540) % 360) - 180) * Math.cos((lat * Math.PI) / 180), d = (c.lat - lat) ** 2 + dx * dx;
    if (d < gap) { gap = d; best = c; }
  }
  const inside = byId.get(shapes.find((f) => geoContains(f, [lon, lat]))?.id ?? '');
  const near = Math.sqrt(gap) < 0.15;
  return { name: near ? best.name : `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`, iso: inside?.iso ?? best.iso, lat, lon, ...(near ? { region: best.region, zone: best.zone } : {}) };
}

/** The country under a point, or null at sea. */
export const countryAt = (lat: number, lon: number): { name: string; c?: Country } | null => {
  const f = shapes.find((x) => geoContains(x, [lon, lat]));
  return f ? { name: byId.get(f.id ?? '')?.name ?? f.properties.name, c: byId.get(f.id ?? '') } : null;
};
/** The middle of a country's largest piece of land, for labels. */
export function middle(iso: string): { lat: number; lon: number } | null {
  const f = shapes.find((x) => byId.get(x.id ?? '')?.iso === iso);
  if (!f) { const m = (middles as unknown as Record<string, [number, number]>)[iso]; if (m) return { lat: m[0], lon: m[1] }; const c = cities.find((x) => x.iso === iso); return c ? { lat: c.lat, lon: c.lon } : null; }
  const parts = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((c: any) => ({ type: 'Polygon', coordinates: c })) : [f.geometry];
  const [lon, lat] = geoCentroid(parts.reduce((a: any, b: any) => (geoArea(b) > geoArea(a) ? b : a)));
  return { lat, lon };
}
/** Solar share in a year. After a country's last record, its last record is used. */
export const shareIn = (c: Country, year: number): { value: number; year: number } | null => {
  if (year > c.year) return { value: c.share, year: c.year };
  const v = c.history[year - 2000];
  return v == null ? null : { value: v, year };
};
