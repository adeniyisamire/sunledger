import { describe, expect, it, vi } from 'vitest';
import { answerByClaude, answerByRules, countriesIn, EXAMPLES, findCountry, makeTools } from '../src/lib/ask';
import { EXAMPLE } from '../src/lib/climate';
import { countries } from '../src/lib/geo';
import { overhead, toPlace, toVector } from '../src/lib/globe';
import { nearby } from '../src/lib/local';
import { mix } from '../src/lib/scale';

const setup = () => { const highlight = vi.fn(), visit = vi.fn(), cities = vi.fn(); return { highlight, visit, cities, tools: makeTools({ weather: async () => EXAMPLE.weather, effects: { highlight, visit, cities } }) }; };
const ask = async (q: string) => { const s = setup(); return { ...s, a: await answerByRules(q, s.tools) }; };

describe('reading questions', () => {
  it('answers the question from the video, and lights up the globe', async () => {
    const { a, highlight } = await ask('Tell me all the places in the earth that uses solar.');
    const some = countries.filter((c) => c.share > 0).length;
    expect(a.text).toContain(`${some} countries and territories`);
    expect(highlight.mock.calls[0][0]).toHaveLength(10);
  });
  it('gives a real answer to every example shown', async () => {
    for (const q of EXAMPLES) { const { a } = await ask(q); expect(a.used.length, q).toBeGreaterThan(0); expect(a.text).not.toMatch(/NaN|undefined|null/); }
  });
  it('ranks cities, in the world or in one country', async () => {
    const { a, cities } = await ask('What are the best cities for solar panels?');
    expect(a.used).toEqual(['City sunlight']); expect(cities.mock.calls[0][0]).toHaveLength(8);
    const n = await ask('Which cities in Nigeria are worst for solar?'); expect(n.a.text).toContain('Lowest for panels in Nigeria'); expect(n.cities.mock.calls[0][0].every((c: any) => c.iso === 'NG')).toBe(true);
  });
  it('compares countries by name or nickname', async () => {
    const { a } = await ask('Compare India, China and the US');
    expect(a.text.split('\n').map((l) => l.split(':')[0])).toEqual(['India', 'China', 'United States']);
    expect(countriesIn('Niger or Nigeria or Papua New Guinea').map((c) => c.iso)).toEqual(['NE', 'NG', 'PG']);
    expect(countriesIn('give us more').map((c) => c.iso)).toEqual([]);
    expect(findCountry('UK')?.iso).toBe('GB');
  });
  it('sizes an array to match a yearly use', async () => {
    const { a, visit } = await ask('What size covers 9,000 kWh a year in Seattle?');
    expect(a.text).toContain('Seattle'); expect(a.text).toContain('9,000 kWh');
    expect(visit).toHaveBeenCalledOnce();
  });
  it('picks the right measure', async () => {
    const top = async (q: string) => (await ask(q)).a.text;
    expect(await top('Which country produces the most solar in total?')).toContain('China');
    expect(await top('who is growing fastest')).toContain('growth in solar share');
    expect(await top('cleanest grid')).toContain('Lowest by grid carbon');
  });
  it('admits what it can’t do', async () => {
    expect((await ask('write me a poem')).a.used).toEqual([]);
    expect((await ask('how much would my roof make?')).a.text).toContain('Which city?');
  });
  it('never calls the rules AI', async () => expect((await ask(EXAMPLES[0])).a.ai).toBe(false));
});

describe('local check', () => {
  it('warns where a published local figure disagrees, and only there', async () => {
    expect((await ask('How much would 5 kW make in Seattle?')).a.text).toContain('Seattle City Light says');
    expect((await ask('How much would 5 kW make in Phoenix?')).a.text).not.toContain('City Light');
    expect(nearby(47.6, -122.03)?.perKw).toBe(1000); expect(nearby(45.5, -122.6)).toBeUndefined();
  });
});

describe('asking Claude', () => {
  it('hands over the tools, the rules and the question, and records what was used', async () => {
    const { tools } = setup();
    const sample = vi.fn(async (messages: any, o: any) => { const r = await o.tools.find((t: any) => t.name === 'estimate_solar').execute({ place: 'Phoenix', kw: 6 }); o.onText({ text: 'x' }); return { text: `${messages.at(-1).content.includes('Never state a number from memory')} ${r.kwh_per_year > 0}` }; });
    const a = await answerByClaude(sample, 'q?', [{ q: 'a', a: 'b' }], tools, () => {}, new AbortController().signal);
    expect(a).toEqual({ text: 'true true', used: ['Solar estimate'], ai: true });
    expect(sample.mock.calls[0][0]).toHaveLength(3);
  });
  it('tells Claude when a place is unknown', async () => {
    await expect(setup().tools[2].execute({ place: 'Zzyzxville' })).rejects.toThrow(/No listed place/);
  });
});

describe('globe', () => {
  it('converts places both ways', () => {
    for (const [lat, lon] of [[0, 0], [47.6, -122], [-33.9, 151.2], [10, 179.5]]) { const p = toPlace(toVector(lat, lon)); expect(p.lat).toBeCloseTo(lat, 5); expect(p.lon).toBeCloseTo(lon, 5); }
  });
  it('puts the sun where almanacs do', () => {
    const june = overhead(new Date('2026-06-21T12:00:00Z')), dec = overhead(new Date('2026-12-21T18:00:00Z')), march = overhead(new Date('2026-03-20T14:46:00Z'));
    expect(june.lat).toBeCloseTo(23.4, 1); expect(Math.abs(june.lon)).toBeLessThan(1);
    expect(dec.lat).toBeCloseTo(-23.4, 1); expect(Math.abs(dec.lon + 90)).toBeLessThan(1.2);
    expect(Math.abs(march.lat)).toBeLessThan(0.1);
  });
  it('has a scale whose lightness always rises', () => {
    const light = (t: number) => { const [r, g, b] = mix(t).map((v) => (v / 255) ** 2.2); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    for (let i = 1; i <= 40; i++) expect(light(i / 40)).toBeGreaterThan(light((i - 1) / 40));
  });
});
