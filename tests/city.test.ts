import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { beats, daylight, near, twin } from '../src/lib/city';
import { cities, findPlaces } from '../src/lib/geo';
import { around, LIGHTS, picture } from '../src/lib/imagery';
import { everyAngle } from '../src/lib/solar';
import { recordAt, setRecord } from '../src/lib/world';

setRecord(new Uint8ClampedArray(PNG.sync.read(readFileSync('public/nasa.png')).data));
const find = (name: string, iso: string) => cities.find((c) => c.name === name && c.iso === iso)!;
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

describe('the bundled NASA record', () => {
  // scripts/nasa.py checks the values against NASA's own service. This checks that they are read from the right squares.
  it('covers the world and puts sun, cold and cloud where they belong', () => {
    const cairo = recordAt(30.04, 31.24)!, oslo = recordAt(59.91, 10.75)!, sydney = recordAt(-33.87, 151.21)!;
    expect(mean(cairo.sun)).toBeGreaterThan(5.2); expect(mean(cairo.sun)).toBeLessThan(6.2);
    expect(oslo.sun[11]).toBeLessThan(0.5); expect(mean(oslo.temp)).toBeLessThan(9);
    expect(sydney.sun[0]).toBeGreaterThan(sydney.sun[6] * 1.8);
    expect(mean(cairo.cloud)).toBeLessThan(mean(oslo.cloud));
  });
  it('gives a full record at the poles and the date line', () => { for (const [a, o] of [[90, 180], [-90, -180], [0, 180], [52, 179.99]]) expect(recordAt(a, o)!.sun.every(Number.isFinite)).toBe(true); });
});
describe('cities', () => {
  it('lists thousands, with a known time zone, region and place', () => {
    expect(cities.length).toBeGreaterThan(11000);
    for (const c of cities) { expect(Math.abs(c.lat)).toBeLessThan(90); expect(c.people).toBeGreaterThanOrEqual(50000); expect(c.perKw).toBeGreaterThan(400); }
    for (const z of new Set(cities.map((c) => c.zone))) expect(() => new Intl.DateTimeFormat('en', { timeZone: z })).not.toThrow();
  });
  it('stores the same yearly figure the calculator gives', () => { for (const c of [find('Seattle', 'US'), find('Lagos', 'NG'), find('Quito', 'EC'), find('Sydney', 'AU')]) expect(Math.abs(everyAngle(c.lat, recordAt(c.lat, c.lon, c.warmer)!).best.value - c.perKw)).toBeLessThan(1); });
  it('finds a city by name, region or country', () => { expect(findPlaces('ile-ife')[0].iso).toBe('NG'); expect(findPlaces('portland, oregon')[0].lat).toBeCloseTo(45.5, 0); expect(findPlaces('portland, maine')[0].lat).toBeCloseTo(43.7, 0); });
  it('ranks, names neighbours, and finds a city abroad with similar sun', () => {
    const s = find('Seattle', 'US'), p = find('Phoenix', 'US');
    expect(beats(p.perKw)).toBeGreaterThan(beats(s.perKw)); expect(beats(99999)).toBe(1); expect(beats(0)).toBe(0);
    expect(near(s).every((x) => x.km > 15 && x.km < 600)).toBe(true);
    const t = twin(s, recordAt(s.lat, s.lon)!.sun)!; expect(t.city.iso).not.toBe('US'); expect(t.gap).toBeLessThan(0.5);
  });
});
describe('daylight', () => {
  const at = (d: Date | null, h: number, m: number, off: number) => Math.abs((d!.getTime() / 6e4 + off * 60) % 1440 - (h * 60 + m));
  // Seattle's published midsummer times: about 5:11 and 21:10, Pacific Daylight Time.
  it('gives sunrise and sunset to within three minutes', () => { const d = daylight(47.61, -122.33, new Date('2026-06-21T20:00:00Z')); expect(at(d.rise, 5, 11, -7)).toBeLessThan(3); expect(at(d.set, 21, 10, -7)).toBeLessThan(3); expect(d.up).toBe(true); });
  it('handles polar day and night', () => { expect(daylight(78.2, 15.6, new Date('2026-06-21T12:00:00Z')).hours).toBe(24); const n = daylight(78.2, 15.6, new Date('2026-12-21T12:00:00Z')); expect(n.hours).toBe(0); expect(n.rise).toBeNull(); expect(n.up).toBe(false); });
});
describe('close-up pictures', () => {
  it('asks for a square on the ground, inside the map', () => {
    for (const [a, o] of [[47.6, -122.3], [0, 179.9], [89, 0], [-89.9, -179.9]]) { const [w, s, e, n] = around(a, o, 4); expect(w).toBeGreaterThanOrEqual(-180); expect(e).toBeLessThanOrEqual(180.001); expect(s).toBeGreaterThanOrEqual(-90); expect(n).toBeLessThanOrEqual(90.001); }
    expect(new URL(picture(LIGHTS, around(47.6, -122.3, 1), 512)).searchParams.get('BBOX')!.split(',')).toHaveLength(4);
  });
});
