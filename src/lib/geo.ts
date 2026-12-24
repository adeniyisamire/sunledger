import { geoArea, geoCentroid, geoContains } from 'd3-geo';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import places from './cities.json';
import middles from './middles.json';
import rows from './countries.json';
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
const list = cities.map((c) => ({ c, key: `${flat(c.name)}, ${flat(countryName(c.iso))}`, long: `${flat(c.name)}, ${flat(c.region)}, ${flat(countryName(c.iso))}` }));

export const SKYLINE: Place = { name: 'Skyline High School, Sammamish', iso: 'US', lat: 47.6, lon: -122.03, region: 'Washington', zone: 'America/Los_Angeles' };

/** Best matches first: names that start with the text, larger places before smaller. Also reads "47.6, -122.3". */
export function findPlaces(text: string): Place[] {
  const q = flat(text.trim());
  const point = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (point && Math.abs(+point[1]) <= 90 && Math.abs(+point[2]) <= 180) return [at(+point[1], +point[2])];
  if (q.length < 2) return [];
  const starts: Place[] = 'skyline high school'.startsWith(q) || 'sammamish'.startsWith(q) ? [SKYLINE] : [], inside: Place[] = [];
  for (const { c, key, long } of list) { if (key.startsWith(q) || long.startsWith(q)) starts.push(c); else if (long.includes(q)) inside.push(c); if (starts.length > 8) break; }
  return [...starts, ...inside].slice(0, 8);
}

/** A spot on the map. The country comes from its outline, or from the nearest listed city for small islands and coasts. */
export function at(lat: number, lon: number): Place {
  let best = cities[0], gap = Infinity;
  for (const c of cities) {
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
