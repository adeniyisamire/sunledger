/** What makes one city different from another: its light, its days, and how it ranks. */
import { cities, towns, type City } from './geo';
import { overhead } from './globe';
import { recordAt } from './world';

const RAD = Math.PI / 180, HOUR = 36e5;
export interface Day { rise: Date | null; set: Date | null; noon: Date; hours: number; up: boolean; height: number }
/** Sunrise, sunset and the sun's height now. Good to a couple of minutes at sea level with a flat horizon. */
export function daylight(lat: number, lon: number, now: Date): Day {
  const o = overhead(now), toNoon = ((((o.lon - lon) % 360) + 540) % 360 - 180) / 15, noon = new Date(now.getTime() + toNoon * HOUR);
  const dec = overhead(noon).lat * RAD, f = lat * RAD, c = (Math.sin(-0.833 * RAD) - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec));
  const hours = c >= 1 ? 0 : c <= -1 ? 24 : (2 * Math.acos(c)) / RAD / 15, half = (hours / 2) * HOUR;
  const height = Math.asin(Math.sin(f) * Math.sin(o.lat * RAD) + Math.cos(f) * Math.cos(o.lat * RAD) * Math.cos((lon - o.lon) * RAD)) / RAD, round = hours > 0 && hours < 24;
  return { rise: round ? new Date(noon.getTime() - half) : null, set: round ? new Date(noon.getTime() + half) : null, noon, hours, up: height > -0.833, height };
}
export const clock = (d: Date, zone: string): string => new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit', timeZone: zone }).format(d);

const order = [...cities].sort((a, b) => a.perKw - b.perKw).map((c) => c.perKw);
/** The share of listed cities where the same panels would make less, 0 to 1. */
export function beats(perKw: number): number {
  let lo = 0, hi = order.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (order[m] < perKw) lo = m + 1; else hi = m; }
  return lo / order.length;
}
const apart = (a: { lat: number; lon: number }, b: { lat: number; lon: number }): number => 6371 * Math.acos(Math.min(1, Math.sin(a.lat * RAD) * Math.sin(b.lat * RAD) + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((a.lon - b.lon) * RAD)));
/** Other cities close by, larger ones preferred. */
export function near(p: { lat: number; lon: number }, count = 4): { city: City; km: number }[] {
  return [...cities, ...towns].map((city) => ({ city, km: apart(p, city) })).filter((x) => x.km > 15 && x.km < 600).sort((a, b) => a.km / Math.log10(a.city.people) ** 3 - b.km / Math.log10(b.city.people) ** 3).slice(0, count).sort((a, b) => a.km - b.km);
}
/** The large city in another country whose twelve months of sunlight are most alike. */
export function twin(p: { iso: string }, sun: number[]): { city: City; gap: number } | null {
  let best: { city: City; gap: number } | null = null;
  for (const city of cities) {
    if (city.people < 500000) break; // The list runs from largest to smallest.
    if (city.iso === p.iso) continue;
    const s = recordAt(city.lat, city.lon)?.sun; if (!s) return null;
    const gap = s.reduce((t, v, m) => t + Math.abs(v - sun[m]), 0) / 12;
    if (!best || gap < best.gap) best = { city, gap };
  }
  return best;
}
