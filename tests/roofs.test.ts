import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { answerByRules, makeTools } from '../src/lib/ask';
import { EXAMPLE } from '../src/lib/climate';
import { asText, coarse, ENOUGH, formLink, problems, readForm, summary, surprising, verdict, type Reading, type Roof } from '../src/lib/roofs';

const good: Reading = { lat: 47.6137, lon: -122.0342, country: 'United States', kw: 6.4, tilt: 25, facing: 180, year: 2025, kwh: 6900, shaded: false };
const roof = (over: Partial<Roof> = {}): Roof => ({ id: 1, ...good, estimate: 7000, ...over });

describe('readings', () => {
  it('survives the trip through the public form', () => expect(readForm(asText(good))).toEqual({ ...good, lat: 47.5, lon: -122.5 }));
  it('never puts an exact place in the link or the text', () => {
    for (const s of [decodeURIComponent(formLink(good)), asText(good)]) { expect(s).not.toContain('47.61'); expect(s).not.toContain('122.03'); expect(s).toContain('47.5'); }
  });
  it('rounds an exact place even if someone types one', () => expect(readForm(asText(good).replace('47.5, -122.5', '47.6137, -122.0342'))).toMatchObject({ lat: 47.5, lon: -122.5 }));
  it('stays in the same NASA square as the real place', () => { for (const v of [47.6, -122.03, 0.2, -0.2, 151, -33.99]) expect(Math.floor(coarse(v))).toBe(Math.floor(v)); });
  it('reads thousands and decimal commas', () => {
    expect(readForm(asText(good).replace('6900', '6,900')).kwh).toBe(6900);
    expect(readForm(asText(good).replace('6.4', '6,4')).kw).toBe(6.4);
  });
  it('lets only numbers and a plain country name through', () => {
    const r = readForm(asText(good).replace('United States', '<script>$(rm -rf /)`x`').replace('6900', '6900; drop'));
    expect(r.country).not.toMatch(/[<>$`;/]/); expect(r.kwh).toBeNaN();
    expect(problems(readForm('hello')).length).toBeGreaterThan(3);
    expect(problems(readForm(asText(good).replace('47.5, -122.5', 'my house'))).join()).toContain('latitude');
  });
  it('catches the usual slips', () => {
    expect(problems(good, 2026)).toEqual([]);
    expect(problems({ ...good, kwh: 600 }, 2026).join()).toContain('full year');
    expect(problems({ ...good, kwh: 6900000 }, 2026).join()).toContain('in kWh');
    expect(problems({ ...good, year: 2026 }, 2026).join()).toContain('finished');
    expect(surprising({ kwh: 2000, estimate: 7000 })).toBe(true); expect(surprising({ kwh: 6000, estimate: 7000 })).toBe(false);
  });
  it('explains a gap without overclaiming', () => {
    expect(verdict(7050, 7000, false).text).toContain('almost exactly');
    expect(verdict(5000, 7000, true)).toMatchObject({ text: 'Your roof made 29% less than Sunledger estimated.', why: expect.stringContaining('Shade') });
  });
});

describe('what the collection says', () => {
  it('makes no claim until there are enough unshaded roofs', () => {
    expect(summary([])).toMatchObject({ count: 0, ready: false, middle: null });
    const few = Array.from({ length: ENOUGH - 1 }, (_, i) => roof({ id: i }));
    expect(summary([...few, roof({ id: 99, shaded: true })])).toMatchObject({ count: ENOUGH, open: ENOUGH - 1, ready: false });
  });
  it('gives the middle and the middle half, unmoved by one wild reading', () => {
    const list = Array.from({ length: 21 }, (_, i) => roof({ id: i, estimate: 1000, kwh: 900 + i * 10 }));
    expect(summary(list)).toMatchObject({ ready: true, middle: 1, low: 0.95, high: 1.05 });
    expect(summary([...list.slice(0, 20), roof({ id: 50, estimate: 1000, kwh: 9000 })]).middle).toBe(1);
  });
  it('answers questions about accuracy honestly', async () => {
    const tools = (roofs: Roof[]) => makeTools({ roofs, weather: async () => EXAMPLE.weather, effects: { highlight() {}, visit() {}, cities() {} } });
    expect((await answerByRules('How accurate is this?', tools([]))).text).toContain(`0 of the ${ENOUGH} needed`);
  });
  it('ships with no invented readings', () => { for (const r of JSON.parse(readFileSync('src/lib/roofs.json', 'utf8')) as Roof[]) expect(problems(r)).toEqual([]); });
});

describe('the GitHub checker', () => {
  const run = (mode: string, body: string) => {
    const dir = mkdtempSync(join(tmpdir(), 'roof-')), file = join(dir, 'roofs.json'), event = join(dir, 'event.json'), fake = join(dir, 'nasa.mjs');
    writeFileSync(file, '[]'); writeFileSync(event, JSON.stringify({ issue: { number: 7, body } }));
    writeFileSync(fake, `globalThis.fetch = async () => { const m = Object.fromEntries('JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').map((k) => [k, 3.6])); return new Response(JSON.stringify({ parameters: { ALLSKY_SFC_SW_DWN: { units: 'kW-hr/m^2/day' } }, properties: { parameter: { ALLSKY_SFC_SW_DWN: m, T2M: m } } })); };`);
    const out = execFileSync('npx', ['tsx', '--import', fake, 'scripts/roof.ts', mode], { env: { ...process.env, GITHUB_EVENT_PATH: event, ROOFS_FILE: file, GITHUB_OUTPUT: join(dir, 'out') }, encoding: 'utf8' });
    return { out, list: JSON.parse(readFileSync(file, 'utf8')) as Roof[], ok: readFileSync(join(dir, 'out'), 'utf8').trim() };
  };
  it('replies without saving, saves once accepted, and refuses bad readings', () => {
    const c = run('check', asText(good)); expect(c.out).toContain('/accept'); expect(c.list).toEqual([]);
    const a = run('accept', asText(good)); expect(a.list).toHaveLength(1); expect(a.list[0]).toMatchObject({ id: 7, lat: 47.5, kwh: 6900 }); expect(a.list[0].estimate).toBeGreaterThan(3000); expect(a.ok).toBe('ok=true');
    const b = run('accept', asText({ ...good, kwh: 5 })); expect(b.list).toEqual([]); expect(b.ok).toBe('ok=false');
  }, 30000);
});
