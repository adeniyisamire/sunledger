import { geoContains } from 'd3-geo';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import cities from './cities.json';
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
const list = (cities as [string, string, number, number][]).map(([name, iso, lat, lon]) => ({ name, iso, lat, lon, key: `${flat(name)}, ${flat(countryName(iso))}` }));

/** Best matches first: names that start with the text, larger places before smaller. Also reads "47.6, -122.3". */
export function findPlaces(text: string): Place[] {
  const q = flat(text.trim());
  const point = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (point && Math.abs(+point[1]) <= 90 && Math.abs(+point[2]) <= 180) return [at(+point[1], +point[2])];
  if (q.length < 2) return [];
  const starts = [], inside = [];
  for (const c of list) { if (c.key.startsWith(q)) starts.push(c); else if (c.key.includes(q)) inside.push(c); }
  return [...starts, ...inside].slice(0, 8);
}

/** A spot on the map. The country comes from its outline, or from the nearest listed city for small islands and coasts. */
export function at(lat: number, lon: number): Place {
  let best = list[0], gap = Infinity;
  for (const c of list) {
    const dx = (((c.lon - lon + 540) % 360) - 180) * Math.cos((lat * Math.PI) / 180), d = (c.lat - lat) ** 2 + dx * dx;
    if (d < gap) { gap = d; best = c; }
  }
  const inside = byId.get(shapes.find((f) => geoContains(f, [lon, lat]))?.id ?? '');
  const near = Math.sqrt(gap) < 0.15;
  return { name: near ? best.name : `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`, iso: inside?.iso ?? best.iso, lat, lon };
}
