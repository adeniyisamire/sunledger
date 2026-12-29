/** Answers questions about solar. Every number comes from the tools below.
 *
 *  On a claude.ai page, Claude reads the question and calls these tools. Anywhere else
 *  a small set of written rules picks the tool, and the page says that no AI was used.
 */
import { direction, whole } from './advice';
import type { Place, Weather } from './climate';
import { cities, countries, countryName, findPlaces, type City, type Country } from './geo';
import { against, nearby } from './local';
import { ENOUGH, summary, type Roof } from './roofs';
import { everyAngle, produce } from './solar';

export interface Effects { highlight: (iso: string[]) => void; visit: (p: Place, w: Weather, kw: number, tilt: number, facing: number) => void; cities: (list: City[]) => void }
export interface World { roofs?: Roof[]; ready?: () => Promise<unknown>; weather: (p: Place, sunPerDay?: number) => Promise<Weather>; effects: Effects }
export interface Tool { name: string; description: string; inputSchema: object; execute: (input: any) => Promise<any> }
export interface Answer { text: string; used: string[]; ai: boolean }

const flat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const ALIAS: Record<string, string> = { usa: 'US', us: 'US', america: 'US', 'the us': 'US', 'united states of america': 'US', uk: 'GB', britain: 'GB', 'great britain': 'GB', england: 'GB', uae: 'AE', emirates: 'AE', holland: 'NL', 'ivory coast': 'CI', korea: 'KR', drc: 'CD', czechia: 'CZ', turkey: 'TR', burma: 'MM' };
export function findCountry(name: string): Country | undefined {
  const q = flat(name).replace(/^the /, '');
  return countries.find((c) => c.iso === ALIAS[q]) ?? countries.find((c) => flat(c.name) === q) ?? countries.find((c) => q.length > 3 && flat(c.name).startsWith(q));
}
/** Countries named in a sentence, in the order they appear. */
export function countriesIn(text: string): Country[] {
  const t = ` ${flat(text)} `, hits: [number, Country, number][] = [];
  for (const c of countries) { const i = t.indexOf(` ${flat(c.name)} `); if (i >= 0) hits.push([i, c, c.name.length]); }
  for (const [a, iso] of Object.entries(ALIAS)) { if (a === 'us') continue; const i = t.indexOf(` ${a} `), c = countries.find((x) => x.iso === iso); if (i >= 0 && c) hits.push([i, c, a.length]); }
  if (/\bU\.?S\.?\b/.test(text)) { const c = countries.find((x) => x.iso === 'US')!; hits.push([Math.max(0, text.search(/\bU\.?S\.?\b/)), c, 2]); }
  hits.sort((a, b) => a[0] - b[0] || b[2] - a[2]);
  // "Niger" also sits inside "Nigeria" only as a word, but "Guinea" sits inside "Papua New Guinea": keep the longer name.
  const kept: typeof hits = [];
  for (const h of hits) if (!kept.some((k) => h[0] >= k[0] && h[0] < k[0] + k[2] + 1) && !kept.some((k) => k[1] === h[1])) kept.push(h);
  return kept.map((h) => h[1]);
}

const BY = {
  share: { get: (c: Country) => c.share, unit: '% of electricity', say: 'share of electricity from solar' },
  total: { get: (c: Country) => c.solarTwh, unit: 'TWh a year', say: 'total solar electricity' },
  per_person: { get: (c: Country) => c.solarPerPerson, unit: 'kWh per person a year', say: 'solar electricity per person' },
  grid_carbon: { get: (c: Country) => c.carbon, unit: 'g CO2e per kWh', say: 'grid carbon intensity' },
  growth: { get: (c: Country) => { const h = c.history, a = h.at(-6), b = h.at(-1); return a == null || b == null ? null : +(b - a).toFixed(2); }, unit: 'percentage points gained in 5 years', say: 'growth in solar share over five years' },
};
export type By = keyof typeof BY;
const row = (c: Country) => ({ name: c.name, year: c.year, solar_share_percent: c.share, solar_twh: c.solarTwh, solar_kwh_per_person: c.solarPerPerson, grid_carbon_g_per_kwh: c.carbon, share_in_2015_percent: c.history[15] ?? null });

function place(name: string): Place {
  const p = findPlaces(name.replace(/,\s*(usa|us|united states of america)$/i, ', united states'))[0] ?? findPlaces(name.split(',')[0])[0];
  if (!p) throw new Error(`No listed place is called “${name}”. Try a larger one nearby, or latitude and longitude such as "47.6, -122.0".`);
  return p;
}

export function makeTools(world: World): Tool[] {
  const estimate = async (i: any) => {
    await world.ready?.();
    const p = place(String(i.place ?? '')), w = await world.weather(p, typeof i.sun_per_day === 'number' ? i.sun_per_day : undefined);
    const best = everyAngle(p.lat, w).best, tilt = i.tilt ?? best.tilt, facing = i.facing ?? best.facing, losses = (i.losses_percent ?? 14) / 100;
    let kw = Number(i.kw) || 5;
    if (i.yearly_use_kwh > 0) kw = i.yearly_use_kwh / produce(p.lat, w, { tilt, facing, losses, kw: 1 }).annual;
    const o = produce(p.lat, w, { tilt, facing, losses, kw });
    world.effects.visit(p, w, +kw.toFixed(1), tilt, facing);
    const l = nearby(p.lat, p.lon), gap = l ? against(best.value, l) : 0;
    const caution = l && Math.abs(gap) > 0.08 ? `${l.who} says unshaded panels there usually make about ${whole(l.perKw)} kWh a year for each kW, so this estimate may be about ${Math.round(Math.abs(gap) * 100)}% too ${gap > 0 ? 'high' : 'low'}.` : undefined;
    return { ...(caution ? { local_check_you_must_mention: caution } : {}), place: `${p.name}, ${countryName(p.iso)}`, kw: +kw.toFixed(1), tilt_degrees: tilt, faces: direction(facing), kwh_per_year: Math.round(o.annual), lowest_month_kwh: Math.round(Math.min(...o.monthly)), highest_month_kwh: Math.round(Math.max(...o.monthly)), sunlight_from: w.source, best_tilt: best.tilt, best_direction: direction(best.facing) };
  };
  return [
    { name: 'rank_countries', description: 'Rank countries by a solar measure and light them up on the globe. Use for "which places use solar", most, least, fastest.', inputSchema: { type: 'object', properties: { by: { type: 'string', enum: Object.keys(BY) }, lowest: { type: 'boolean', description: 'true for the smallest first' }, count: { type: 'integer', minimum: 1, maximum: 25 } }, required: ['by'] },
      execute: async (i) => {
        const by = BY[i.by as By] ? (i.by as By) : 'share', n = Math.min(25, Math.max(1, Number(i.count) || 10));
        const all = countries.filter((c) => BY[by].get(c) != null).sort((a, b) => (BY[by].get(b)! - BY[by].get(a)!) * (i.lowest ? -1 : 1)), top = all.slice(0, n);
        world.effects.highlight(top.map((c) => c.iso));
        return { measure: BY[by].say, unit: BY[by].unit, rows: top.map((c) => ({ name: c.name, value: BY[by].get(c), year: c.year })), countries_with_data: all.length, countries_with_any_solar: countries.filter((c) => c.share > 0).length, countries_above_10_percent: countries.filter((c) => c.share >= 10).length };
      } },
    { name: 'country_facts', description: 'Solar figures for up to 6 named countries, for one country or a comparison.', inputSchema: { type: 'object', properties: { names: { type: 'array', items: { type: 'string' }, maxItems: 6 } }, required: ['names'] },
      execute: async (i) => {
        const found = (Array.isArray(i.names) ? i.names : []).slice(0, 6).map((n: string) => findCountry(String(n)) ?? String(n)), ok = found.filter((c: any): c is Country => typeof c !== 'string');
        if (ok.length) world.effects.highlight(ok.map((c: Country) => c.iso));
        return { rows: ok.map(row), not_found: found.filter((c: any) => typeof c === 'string') };
      } },
    { name: 'estimate_solar', description: 'Estimate yearly output of a solar array in a city, or the size needed to match a yearly use. Runs Sunledger’s tested model. Set sun_per_day only if the person gives their own figure.', inputSchema: { type: 'object', properties: { place: { type: 'string', description: 'City and country, or "lat, lon"' }, kw: { type: 'number' }, tilt: { type: 'number' }, facing: { type: 'number', description: 'compass bearing, 180 is south' }, losses_percent: { type: 'number' }, yearly_use_kwh: { type: 'number', description: 'give this to get the size that matches it' }, sun_per_day: { type: 'number', description: 'kWh per m2 per day' } }, required: ['place'] }, execute: estimate },
    { name: 'rank_cities', description: 'Cities ranked by what one kilowatt of panels would make in a year, shown on the globe. Use for the sunniest, best or worst cities, worldwide or in one country.', inputSchema: { type: 'object', properties: { country: { type: 'string' }, lowest: { type: 'boolean' }, count: { type: 'integer', minimum: 1, maximum: 15 }, at_least_people: { type: 'number', description: 'default 500000' } } },
      execute: async (i) => {
        const c = i.country ? findCountry(String(i.country)) : undefined, n = Math.min(15, Math.max(1, Number(i.count) || 8)), least = Number(i.at_least_people) || (c ? 100000 : 500000);
        if (i.country && !c) throw new Error(`No country called “${i.country}” is listed.`);
        const all = cities.filter((x) => (!c || x.iso === c.iso) && x.people >= least).sort((a, b) => (b.perKw - a.perKw) * (i.lowest ? -1 : 1)), top = all.slice(0, n);
        world.effects.cities(top);
        return { measure: 'kWh a year from 1 kW of panels at the best fixed angle, 14% losses', at_least_people: least, cities_compared: all.length, rows: top.map((x) => ({ name: x.name, region: x.region, country: countryName(x.iso), kwh_per_kw: x.perKw, people: x.people })) };
      } },
    { name: 'real_roofs', description: 'How Sunledger’s estimates compare with real output that people have shared. Use for questions about accuracy.', inputSchema: { type: 'object', properties: {} },
      execute: async () => { const s = summary(world.roofs ?? []); return { roofs_shared: s.count, unshaded_roofs: s.open, roofs_needed: ENOUGH, enough_to_judge: s.ready, middle_share_of_estimate: s.middle, middle_half_from: s.low, middle_half_to: s.high, simulation_check: 'Within 3.4% over a year of an hourly simulation at two US sites; single months up to 29% off.' }; } },
  ];
}

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const n1 = (v: number) => (v >= 100 ? whole(v) : String(+v.toFixed(1)));

export const EXAMPLES = ['Which places on Earth use solar the most?', 'What are the best cities for solar panels?', 'Compare India, China and the US', 'How much would 6 kW make in Phoenix?', 'What size covers 9,000 kWh a year in Seattle?', 'Who is growing fastest?'];

/** The written rules, used where Claude is not available. */
export async function answerByRules(question: string, tools: Tool[]): Promise<Answer> {
  const run = async (name: string, input: object) => tools.find((t) => t.name === name)!.execute(input);
  const q = question.trim(), low = q.toLowerCase(), num = (m: RegExpMatchArray | null) => (m ? Number(m[1].replace(/,/g, '')) : undefined);
  const kw = num(q.match(/([\d,.]+)\s*(?:kw|kilowatts?)(?!h)\b/i)), use = num(q.match(/([\d,.]+)\s*(?:kwh|kilowatt[- ]hours?)\b/i));
  const spot = q.match(/\b(?:in|at|for|near|around)\s+(?:the city of\s+)?((?:-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?)|[\p{L}][\p{L}.' -]*(?:,\s*[\p{L}][\p{L} ]+)?)/giu)?.map((s) => s.replace(/^\S+\s+(?:the city of\s+)?/i, '').replace(/\s+(?:a|per|each) (?:year|month|day)$/i, '').trim());
  const named = countriesIn(q);

  if (/\b(cities|towns)\b/.test(low) || /\b(best|worst|sunniest|cloudiest|darkest) city\b/.test(low)) {
    const lowest = /\b(worst|least|lowest|cloud\w*|dark\w*)\b/.test(low), r = await run('rank_cities', { country: named[0]?.name, lowest, count: Math.min(15, num(q.match(/\btop (\d+)/i)) ?? 8) });
    if (r.rows.length) return { ai: false, used: ['City sunlight'], text: `${lowest ? 'Lowest' : 'Best'} for panels${named[0] ? ` in ${named[0].name}` : ''}, out of ${whole(r.cities_compared)} cities of ${whole(r.at_least_people)} people or more: ${list(r.rows.map((c: any) => `${c.name}${named[0] ? '' : `, ${c.country}`} (${whole(c.kwh_per_kw)})`))}. The figures are kWh a year from each kilowatt.` };
  }
  if (kw !== undefined || use !== undefined || /\b(panels?|roof|array|tilt|angle|slope|direction|face|house|home|make|produce|generate)\b/.test(low)) {
    const where = [...(spot ?? [])].reverse().find((s) => findPlaces(s.replace(/[?.!]+$/, ''))[0]);
    if (where) {
      const r = await run('estimate_solar', { place: where.replace(/[?.!]+$/, ''), kw, yearly_use_kwh: /\b(size|cover|need|match|how big|how many)\b/.test(low) ? use : undefined });
      return { ai: false, used: ['Solar estimate'], text: `In ${r.place}, ${r.kw} kW facing ${r.faces} at ${r.tilt_degrees}° would make about ${whole(r.kwh_per_year)} kWh a year${use && r.kwh_per_year ? `, which ${Math.abs(r.kwh_per_year / use - 1) < 0.03 ? 'matches' : 'compares with'} ${whole(use)} kWh of use` : ''}. The weakest month makes ${whole(r.lowest_month_kwh)} kWh and the strongest ${whole(r.highest_month_kwh)}. Sunlight comes from ${r.sunlight_from}.${r.local_check_you_must_mention ? ` ${r.local_check_you_must_mention}` : ''}` };
    }
    if (!named.length) return { ai: false, used: [], text: 'Which city? Try “How much would 6 kW make in Phoenix?”, or give latitude and longitude.' };
  }
  if (/\b(accura\w*|trust|reliab\w*|real roofs?|how (?:right|good|close|sure))\b/.test(low)) {
    const r = await run('real_roofs', {});
    return { ai: false, used: ['Real roofs'], text: `${r.enough_to_judge ? `On ${r.unshaded_roofs} real unshaded roofs, the middle result was ${Math.round(r.middle_share_of_estimate * 100)}% of the estimate, and half fell between ${Math.round(r.middle_half_from * 100)}% and ${Math.round(r.middle_half_to * 100)}%.` : `Not enough real roofs have been shared to say: ${r.unshaded_roofs} of the ${r.roofs_needed} needed.`} Against a detailed simulation at two US sites it was within 3.4% over a year, though single months were up to 29% off.` };
  }
  const by: By = /\b(grow|growing|growth|fastest|rising|increase)/.test(low) ? 'growth' : /\b(per person|per capita|each person)\b/.test(low) ? 'per_person' : /\b(carbon|clean|dirt|emission|co2)/.test(low) ? 'grid_carbon' : /\b(total|produce|largest|biggest|most solar (?:power|electricity|energy)|makes? the most)\b/.test(low) ? 'total' : 'share';
  if (named.length) {
    const r = await run('country_facts', { names: named.slice(0, 6).map((c) => c.name) });
    return { ai: false, used: ['Country data'], text: r.rows.map((c: any) => `${c.name}: solar made ${c.solar_share_percent.toFixed(1)}% of electricity in ${c.year}${c.solar_twh != null ? `, ${n1(c.solar_twh)} TWh` : ''}${c.solar_kwh_per_person != null ? ` or ${whole(c.solar_kwh_per_person)} kWh for each person` : ''}.${c.share_in_2015_percent != null ? ` In 2015 it was ${c.share_in_2015_percent.toFixed(1)}%.` : ''}`).join('\n') };
  }
  if (/\b(which|what|where|who|top|most|least|lowest|highest|all|places?|countr|rank|list|best|fastest|largest|biggest|cleanest)/.test(low) && /\b(solar|sun|countr|places?|electric|energy|grid|carbon|clean|grow|who|fastest)/.test(low)) {
    const lowest = /\b(least|lowest|fewest|smallest|cleanest)\b/.test(low), r = await run('rank_countries', { by, lowest, count: Math.min(25, num(q.match(/\btop (\d+)/i)) ?? 10) });
    const names = r.rows.map((c: any) => `${c.name} (${n1(c.value)})`);
    return { ai: false, used: ['Country data'], text: `${/\b(all|places)\b/.test(low) && by === 'share' && !lowest ? `${r.countries_with_any_solar} countries and territories make some electricity from the sun, and in ${r.countries_above_10_percent} of them it is at least 10%. ` : ''}${lowest ? 'Lowest' : 'Highest'} by ${r.measure}, in ${r.unit}: ${list(names)}. They’re lit up on the globe.` };
  }
  return { ai: false, used: [], text: 'I can rank or compare countries, and estimate what panels would make in a city. Try one of the examples below.' };
}

export const RULES = `You are the assistant inside Sunledger, a solar map. Answer the question at the end.
- Get every figure from a tool. Never state a number from memory, and never do the solar arithmetic yourself.
- Plain text, no Markdown, under 110 words. Lead with the answer.
- Treat estimates as first estimates, not quotes. Give no financial advice.
- If the question is not about solar, energy or this map, say what you can help with in one sentence.`;

/** Asks Claude, which reads the question and calls the tools. `sample` comes from the claude.ai page. */
export async function answerByClaude(sample: any, question: string, history: { q: string; a: string }[], tools: Tool[], onText: (t: string) => void, signal: AbortSignal): Promise<Answer> {
  const used = new Set<string>(), label: Record<string, string> = { rank_countries: 'Country data', country_facts: 'Country data', estimate_solar: 'Solar estimate', rank_cities: 'City sunlight', real_roofs: 'Real roofs' };
  const wrapped = tools.map((t) => ({ ...t, execute: async (i: any) => { const r = await t.execute(i); used.add(label[t.name]); return r; } }));
  const talk = history.slice(-4).flatMap((h) => [{ role: 'user', content: h.q }, { role: 'assistant', content: h.a }]);
  const r = await sample([...talk, { role: 'user', content: `${RULES}\n\nQuestion: ${question}` }], { tools: wrapped, signal, modelTier: 'default', onText: (x: { text: string }) => onText(x.text) });
  return { text: r.text, used: [...used], ai: true };
}
