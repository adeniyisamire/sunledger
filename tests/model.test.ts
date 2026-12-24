import { describe, expect, it } from 'vitest';
import { advise } from '../src/lib/advice';
import { EXAMPLE, fetchWeather, fromAverage, readPower } from '../src/lib/climate';
import { at, countries, findPlaces } from '../src/lib/geo';
import { money } from '../src/lib/money';
import { dayOfSun, DAYS, everyAngle, produce } from '../src/lib/solar';
import reference from './reference.json';

const array = { tilt: 30, facing: 180, kw: 5, losses: 0.14 };

describe('against an hourly simulation in pvlib', () => {
  for (const site of reference) for (const r of site.runs) {
    it(`${site.name}, ${r.tilt}° facing ${r.facing}°: year within 4%`, () => {
      const o = produce(site.lat, site, { tilt: r.tilt, facing: r.facing, kw: 1, losses: 0.14 });
      expect(Math.abs(o.annual / r.annual - 1)).toBeLessThan(0.04);
      expect(Math.abs(o.onPanel / r.onPanel - 1)).toBeLessThan(0.03);
    });
  }
});

describe('physics', () => {
  it('keeps the day’s total sunlight', () => {
    for (const lat of [-60, -20, 0, 35, 65]) for (let m = 0; m < 12; m++) {
      const total = dayOfSun(lat, m, 3).reduce((t, s) => t + s.total * s.hours, 0);
      if (total) expect(total).toBeCloseTo(3, 6);
    }
  });
  it('is dark in the polar winter and does not break at the poles', () => {
    expect(dayOfSun(80, 11, 0)).toEqual([]);
    for (const lat of [-90, 90, 0]) expect(Number.isFinite(produce(lat, { sun: DAYS.map(() => 2), temp: DAYS.map(() => 0) }, array).annual)).toBe(true);
  });
  it('points the array at the equator in both hemispheres', () => {
    const flatSun = { sun: DAYS.map(() => 5), temp: DAYS.map(() => 20) };
    expect(everyAngle(40, flatSun).best.facing).toBe(180);
    expect(everyAngle(-34, flatSun).best.facing).toBe(0);
    expect(produce(-34, flatSun, { ...array, facing: 0 }).annual).toBeGreaterThan(produce(-34, flatSun, array).annual);
  });
  it('treats east and west alike, since clouds by time of day are unknown', () => {
    const f = (facing: number) => produce(EXAMPLE.place.lat, EXAMPLE.weather, { ...array, facing }).annual;
    expect(f(90)).toBeCloseTo(f(270), 6);
  });
  it('makes less when hotter and scales with size', () => {
    const hot = { ...EXAMPLE.weather, temp: EXAMPLE.weather.temp.map((t) => t + 10) };
    const base = produce(36, EXAMPLE.weather, array).annual;
    expect(produce(36, hot, array).annual / base).toBeCloseTo(0.965, 1);
    expect(produce(36, EXAMPLE.weather, { ...array, kw: 10 }).annual).toBeCloseTo(base * 2, 6);
  });
});

describe('weather', () => {
  const body = (units: string, v: number) => ({ parameters: { ALLSKY_SFC_SW_DWN: { units } }, properties: { parameter: Object.fromEntries(['ALLSKY_SFC_SW_DWN', 'T2M'].map((k) => [k, Object.fromEntries('JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC ANN'.split(' ').map((m) => [m, v]))])) } });
  it('reads each unit NASA uses', () => {
    expect(readPower(body('kW-hr/m^2/day', 4)).sun[0]).toBe(4);
    expect(readPower(body('MJ/m^2/day', 18)).sun[0]).toBeCloseTo(5);
    expect(readPower(body('W/m^2', 200)).sun[0]).toBeCloseTo(4.8);
  });
  it('refuses gaps, unknown units and empty answers', () => {
    for (const b of [body('kW-hr/m^2/day', -999), body('furlongs', 4), {}, null]) expect(() => readPower(b)).toThrow();
  });
  it('reports a failed request', async () => {
    await expect(fetchWeather({ lat: 1, lon: 1 }, (async () => new Response('', { status: 503 })) as any)).rejects.toThrow(/did not answer/);
  });
  it('keeps a typed average as the average', () => {
    const w = fromAverage(47, 3.5);
    expect(w.sun.reduce((t, s, m) => t + s * DAYS[m], 0) / 365).toBeCloseTo(3.5, 6);
    expect(w.sun[5]).toBeGreaterThan(w.sun[11] * 3);
  });
});

describe('money', () => {
  const bill = { use: 10000, price: 0.2, sell: 0.05, self: 0.5, cost: 6000 };
  it('values power used at home and sent back', () => {
    const m = money(6000, bill);
    expect(m).toMatchObject({ usedHere: 3000, sentBack: 3000, firstYear: 750 });
    expect(m.payback).toBeGreaterThan(8); expect(m.payback).toBeLessThan(8.3);
  });
  it('never counts more use than the home has, and says when it never pays back', () => {
    expect(money(6000, { ...bill, use: 1000 }).usedHere).toBe(1000);
    expect(money(6000, { ...bill, cost: 90000 }).payback).toBeNull();
    expect(money(0, bill).payback).toBeNull();
  });
});

describe('advice', () => {
  const bill = { use: 9000, price: 0.2, sell: 0.05, self: 0.4, cost: 12000 };
  const tips = (a = array) => advise(EXAMPLE.place.lat, EXAMPLE.weather, a, everyAngle(EXAMPLE.place.lat, EXAMPLE.weather), bill).map((t) => t.title).join('|');
  it('says so when nothing needs changing', () => expect(tips()).toContain('close to the best'));
  it('spots a poor direction, heavy losses and oversizing', () => {
    expect(tips({ ...array, facing: 0 })).toMatch(/best direction would add \d\d%/);
    expect(tips({ ...array, losses: 0.3 })).toContain('Shade and dirt');
    expect(tips({ ...array, kw: 20 })).toContain('more than you use');
  });
});

describe('places and countries', () => {
  it('finds cities with or without accents, and coordinates', () => {
    expect(findPlaces('sao pau')[0]).toMatchObject({ iso: 'BR' });
    expect(findPlaces('seattle')[0]).toMatchObject({ name: 'Seattle', iso: 'US' });
    expect(findPlaces('47.6, -122.3')[0]).toMatchObject({ lat: 47.6, lon: -122.3, iso: 'US' });
    expect(findPlaces('95, 10')).toEqual([]);
  });
  it('takes the country from its outline, and wraps at the date line', () => {
    expect(at(-17.8, 178).iso).toBe('FJ');
    expect(at(49.5, 6.1).iso).toBe('LU');
    expect(at(-37, -179.9).iso).toBe('NZ');
  });
  it('has plausible, complete rows', () => {
    expect(countries.length).toBeGreaterThan(200);
    for (const c of countries) { expect(c.share).toBeGreaterThanOrEqual(0); expect(c.share).toBeLessThanOrEqual(100); expect(c.history.length).toBe(c.year - 1999); }
  });
});
