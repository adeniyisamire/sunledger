import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { addTowns, findPlaces, towns } from '../src/lib/geo';
import { inUS, placesIn, stateOf, states, worth } from '../src/lib/states';

const first = (q: string) => { const p = findPlaces(q)[0]; return p && `${p.name}, ${p.region ?? ''}`; };
describe('US towns and states', () => {
  beforeAll(() => addTowns(JSON.parse(readFileSync('public/towns.json', 'utf8'))));
  it('covers every state, and every town has a figure', () => {
    expect(states).toHaveLength(51);
    expect(towns.length).toBeGreaterThan(19000);
    expect(towns.every((t) => t.perKw > 600 && t.perKw < 2100 && t.zone && stateOf(t))).toBe(true);
    for (const s of states) expect(placesIn(s).length, s.name).toBe(s.places);
    expect(states.reduce((n, s) => n + s.places, 0)).toBe(inUS);
  });
  it('finds small towns by name, state or state code', () => {
    expect(first('Forks, WA')).toBe('Forks, Washington');
    expect(first('paris texas')).toBe('Paris, Texas');
    expect(first('Paris, TX')).toBe('Paris, Texas');
    expect(first('paris')).toBe('Paris, Île-de-France');
    expect(first('st paul mn')).toContain('Minnesota');
    expect(first('47.6, -122.3')).toContain('Seattle');
  });
  it('works out what a kilowatt is worth from output and price', () => {
    const s = states.find((x) => x.code === 'AZ')!;
    expect(worth(s)).toBe(Math.round((s.perKw * s.cents) / 100));
    expect(states.every((x) => x.cents > 10 && x.cents < 60 && x.least <= x.perKw && x.perKw <= x.most)).toBe(true);
    expect(worth(states.find((x) => x.code === 'MA')!)).toBeGreaterThan(worth(s));
  });
});
