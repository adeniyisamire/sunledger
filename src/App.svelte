<script lang="ts">
  import { geoEquirectangular, geoPath } from 'd3-geo';
  import { onMount } from 'svelte';
  import Ask from './Ask.svelte';
  import Bars from './Bars.svelte';
  import City from './City.svelte';
  import Dome from './Dome.svelte';
  import Lines from './Lines.svelte';
  import Roofs from './Roofs.svelte';
  import roofData from './lib/roofs.json';
  import { summary, type Roof } from './lib/roofs';
  import { advise, direction, MONTH, whole } from './lib/advice';
  import { makeTools } from './lib/ask';
  import { against, nearby } from './lib/local';
  import { clearSky, loadClearSky, yearly } from './lib/clearsky';
  import { H as ROWS, loadRecord, recordAt, sunCell, W as COLS } from './lib/world';
  import { EXAMPLE, fromAverage, type Place, type Weather } from './lib/climate';
  import { like as sameAs, PANEL_KW, SLOPES } from './lib/everyday';
  import { at, byId, byIso, cities, countries, countryAt, countryName, findPlaces, loadTowns, middle, shapes, towns, shareIn, START, type City as Listed, type Country } from './lib/geo';
  import { Globe, type Pin } from './lib/globe';
  import { PRICE_MONTH, stateOf } from './lib/states';
  import { FADE, money, YEARS } from './lib/money';
  import { LABELS, mix, RAMP, step, SUN_TOP } from './lib/scale';
  import { everyAngle, produce } from './lib/solar';

  let { start = null }: { start?: Place | null } = $props();
  const files = (window as any).SUNLEDGER_FILES as Record<string, string> | undefined;
  const file = (n: string) => files?.[n] ?? import.meta.env.BASE_URL + n;
  const inClaude = !!(window as any).claude?.use;

  const roofs = ((window as any).SUNLEDGER_ROOFS ?? roofData) as Roof[], known = summary(roofs);
  // The public website turns this on when it is built. See .github/workflows/publish.yml.
  const sharing = import.meta.env.VITE_SHARING === 'on' || (window as any).SUNLEDGER_SHARING === true;

  // ---- the estimate ----
  let place = $state<Place>(EXAMPLE.place), weather = $state.raw<Weather>(EXAMPLE.weather);
  let query = $state(''), busy = $state(false), failed = $state<{ place: Place; why: string } | null>(null), own = $state(4);
  let kw = $state(4.8), tilt = $state(25), facing = $state(180), loss = $state(14);
  let use = $state(9000), price = $state(0.17), sell = $state(0.05), self = $state(40), cost = $state(14000), touched = $state(false);
  const n = (v: number | null | undefined, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number(v) || 0));
  const array = $derived({ kw: n(kw, 0, 10000), tilt: n(tilt, 0, 90), facing: n(facing, 0, 360) % 360, losses: n(loss, 0, 90) / 100 });
  const count = $derived(Math.max(1, Math.round(array.kw / PANEL_KW)));
  const bill = $derived({ use: n(use, 0, 1e9), price: n(price, 0, 1e6), sell: n(sell, 0, 1e6), self: n(self, 0, 100) / 100, cost: n(cost, 0, 1e12) });
  const out = $derived(produce(place.lat, weather, array)), angles = $derived(everyAngle(place.lat, weather, array.losses));
  const local = $derived(nearby(place.lat, place.lon)), ideal = $derived(everyAngle(place.lat, weather).best.value), offBy = $derived(local ? against(ideal, local) : 0);
  const cash = $derived(money(out.annual, bill)), tips = $derived(advise(place.lat, weather, array, angles, bill));
  const sunDay = $derived(yearly(weather.sun)), country = $derived(byIso.get(place.iso));
  const avoided = $derived(country?.carbon != null ? (out.annual * country.carbon) / 1000 : null);
  let townsReady = $state(towns.length > 0);
  const found = $derived((void townsReady, findPlaces(query)));
  const home = $derived(stateOf(place));
  $effect(() => { if (home && !touched) price = +(home.cents / 100).toFixed(2); });

  let turn = 0;
  let recordReady: Promise<void> = Promise.resolve();
  /** NASA's record, or a figure someone gave, checked against what a cloudless sky allows. */
  async function weatherFor(p: Place, sunPerDay?: number): Promise<Weather> {
    if (sunPerDay !== undefined) {
      const clear = clearSky(p.lat, p.lon), most = clear ? yearly(clear) * 1.05 : 9;
      if (!(sunPerDay > 0.3 && sunPerDay <= most)) throw new Error(`${sunPerDay} kWh per m2 a day can’t be right there. With no clouds at all it would be about ${(most / 1.05).toFixed(1)}.`);
      return { ...fromAverage(p.lat, sunPerDay), source: 'a yearly average that was entered, not a NASA record' };
    }
    await recordReady.catch(() => {});
    const w = recordAt(p.lat, p.lon, 'warmer' in p ? (p as unknown as { warmer: number }).warmer : 0);
    if (!w) throw new Error('NASA’s sunlight record didn’t load.');
    return w;
  }
  async function go(p: Place, quiet = false) {
    const mine = ++turn;
    query = ''; busy = true; shown = []; failed = null; card = null;
    if (!quiet) { tab = 'city'; panelOpen = true; lit = []; globe?.dive(p.lat, p.lon); }
    try { const w = await weatherFor(p); if (mine === turn) settle(p, w); }
    catch (e) { if (mine === turn) failed = { place: p, why: (e as Error).message }; }
    if (mine === turn) busy = false;
  }
  function settle(p: Place, w: Weather) {
    if ((p.lat >= 0) !== (place.lat >= 0) && (facing === 180 || facing === 0)) facing = p.lat >= 0 ? 180 : 0;
    place = p; weather = w; failed = null;
  }
  function useOwn() {
    const p = failed!.place;
    weatherFor(p, n(own, 0, 20)).then((w) => settle(p, w), (e) => (failed = { place: p, why: e.message }));
  }

  // ---- countries ----
  const COLORS = ['#5b8def', '#bf8a00', '#10a37f'];
  let picked = $state(['US', 'IN', 'KE']), colour = $state<Record<string, string>>({ US: COLORS[0], IN: COLORS[1], KE: COLORS[2] });
  const compared = $derived(picked.map((iso) => ({ c: byIso.get(iso)!, color: colour[iso] })));
  const sorted = [...countries].sort((a, b) => b.share - a.share);
  function choose(iso: string) {
    if (picked.includes(iso)) { if (picked.length > 1) picked = picked.filter((x) => x !== iso); return; }
    const next = picked.length === 3 ? picked.slice(1) : [...picked];
    colour = { ...colour, [iso]: COLORS.find((c) => !next.some((x) => colour[x] === c))! };
    picked = [...next, iso];
  }

  // ---- the globe ----
  type Layer = 'cities' | 'share' | 'sun' | 'photo';
  let layer = $state<Layer>('cities'), year = $state(2025), month = $state(new Date().getMonth()), playing = $state(false), skyReady = $state(false), clearReady = $state(false);
  const CITY_LOW = 700, CITY_HIGH = 2000;
  let tab = $state<'city' | 'array' | 'money' | 'roofs' | 'countries' | 'about'>('city'), askOpen = $state(innerWidth >= 1240), panelOpen = $state(true);
  let shown = $state.raw<{ name: string; lat: number; lon: number }[]>([]), prompt = $state(''), lit = $state<string[]>([]), card = $state<{ lat: number; lon: number; name: string; c?: Country } | null>(null), tip = $state<{ x: number; y: number; text: string } | null>(null);
  let stage: HTMLElement, labels: HTMLElement, globe: Globe | null = null, ready = $state(false), noGlobe = $state(false), wide = $state(innerWidth), timeHigh = $state(0);

  const cache = new Map<number, Map<string, Path2D>>();
  function outlines(w: number) {
    let m = cache.get(w);
    if (!m) { const p = geoPath(geoEquirectangular().scale(w / (2 * Math.PI)).translate([w / 2, w / 4]).precision(0.2)); m = new Map(shapes.map((f, i) => [f.id ?? `x${i}`, new Path2D(p(f) ?? '')])); cache.set(w, m); }
    return m;
  }
  const paintShare = (y: number, on: string[]) => (x: CanvasRenderingContext2D, w: number) => {
    for (const [id, path] of outlines(w)) {
      const c = byId.get(id), v = c && shareIn(c, y);
      if (!v) continue;
      x.globalAlpha = on.length && !on.includes(c!.iso) ? 0.28 : 1;
      x.fillStyle = RAMP[step(v.value)]; x.fill(path);
    }
    x.globalAlpha = 1;
  };
  const paintSun = (m: number) => (x: CanvasRenderingContext2D, w: number, h: number) => {
    const c = document.createElement('canvas'); c.width = COLS; c.height = ROWS;
    const y = c.getContext('2d')!, d = y.createImageData(COLS, ROWS);
    for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) { const [a, b, e] = mix(sunCell(m, r, k) / SUN_TOP), i = (r * COLS + k) * 4; d.data[i] = a; d.data[i + 1] = b; d.data[i + 2] = e; d.data[i + 3] = 235; }
    y.putImageData(d, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h);
  };
  const borders = (x: CanvasRenderingContext2D, w: number) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, w / 2); x.strokeStyle = '#fff'; x.lineWidth = w / 2400; for (const p of outlines(w).values()) x.stroke(p); };

  let spots: Listed[] = cities;
  const dots = () => globe?.setDots(spots.map((c) => ({ lat: c.lat, lon: c.lon, name: c.name, people: c.people, small: c.id >= 100000, color: mix((c.perKw - CITY_LOW) / (CITY_HIGH - CITY_LOW)) })));
  const small = () => loadTowns(file('towns.json'));
  onMount(() => {
    void small().then((ok) => { if (ok) { townsReady = true; spots = [...cities, ...towns]; dots(); } });
    const resize = () => { wide = innerWidth; globe?.frameIn(...room()); };
    addEventListener('resize', resize);
    try {
      globe = new Globe(stage, labels, file, {
        pick: (lat, lon, dot) => { if (dot >= 0) { void go(spots[dot]); return; } const c = countryAt(lat, lon); card = { lat, lon, name: c?.name ?? 'Open water', c: c?.c }; },
        hover: (h) => {
          if (!h) { tip = null; return; }
          if (h.dot >= 0) { const o = spots[h.dot]; tip = { x: h.x, y: h.y, text: `${o.name}, ${countryName(o.iso)}: ${whole(o.perKw)} kWh a year from 1 kW` }; return; }
          const c = countryAt(h.lat, h.lon), v = c?.c && shareIn(c.c, year);
          const text = layer === 'sun' ? `${sunAt(h.lat, h.lon, month).toFixed(1)} kWh/m² a day${c ? `, ${c.name}` : ''}` : c ? (layer === 'photo' || layer === 'cities' ? c.name : v ? `${c.name}: ${v.value.toFixed(1)}% in ${v.year}` : `${c.name}: no figure for ${year}`) : '';
          tip = text ? { x: h.x, y: h.y, text } : null;
        },
      });
      globe.setLines(borders); dots(); ready = true;
      if (import.meta.env.DEV || (window as any).SUNLEDGER_TEST) (window as any).globe = globe;
    } catch { noGlobe = true; }
    void loadClearSky(file('clearsky.png')).then(() => (clearReady = true), () => {});
    recordReady = loadRecord(file('nasa.png')); recordReady.then(() => (skyReady = true), () => {});
    const clock = setInterval(() => globe?.setTime(new Date()), 60000);
    if (start) void go(start); else void go(START, true);
    return () => { removeEventListener('resize', resize); clearInterval(clock); globe?.stop(); };
  });
  const sunAt = (lat: number, lon: number, m: number) => recordAt(lat, lon)?.sun[m] ?? 0;
  $effect(() => { if (ready) globe!.setData(layer === 'share' ? paintShare(year, $state.snapshot(lit)) : layer === 'sun' && skyReady ? paintSun(month) : layer === 'cities' ? () => {} : null); });
  $effect(() => { if (ready) globe!.showDots(layer === 'cities' ? 1 : layer === 'photo' ? 0 : 0.22); });
  $effect(() => {
    if (!ready) return;
    const pins: Pin[] = [{ lat: place.lat, lon: place.lon, text: place.name.split(',')[0], main: true }];
    for (const [i, iso] of lit.entries()) { const m = middle(iso); if (m) pins.push({ ...m, text: `${lit.length > 3 ? `${i + 1}. ` : ''}${countryName(iso)}` }); }
    for (const [i, c] of shown.entries()) pins.push({ lat: c.lat, lon: c.lon, text: `${i + 1}. ${c.name}` });
    if (tab === 'roofs') for (const r of roofs) pins.push({ lat: r.lat, lon: r.lon, text: `${Math.round((100 * r.kwh) / r.estimate)}%` });
    globe!.setPins(pins);
  });
  $effect(() => { void [panelOpen, askOpen, wide, timeHigh]; if (ready) globe!.frameIn(...room()); });
  $effect(() => {
    if (!playing) return;
    const t = setInterval(() => { if (layer === 'sun') month = (month + 1) % 12; else year = year >= 2025 ? 2000 : year + 1; }, layer === 'sun' ? 900 : 550);
    return () => clearInterval(t);
  });
  const room = (): [number, number, number, number] => { const full = innerWidth > 900; return [full && panelOpen ? 424 : 0, full && askOpen && innerWidth >= 1240 ? 384 : 0, full ? 66 : 8, full ? timeHigh + 24 : 8]; };
  function setLayer(l: Layer) { layer = l; shown = []; playing = false; if (l !== 'share') lit = []; }

  const tools = makeTools({
    roofs,
    ready: small,
    weather: weatherFor,
    effects: {
      highlight: (iso) => { layer = 'share'; playing = false; year = 2025; lit = iso; const m = middle(iso.find((x) => shapes.some((f) => byId.get(f.id ?? '')?.iso === x)) ?? iso[0]); if (m) globe?.fly(m.lat, m.lon, 1); },
      visit: (p, w, k, t, f) => { lit = []; turn++; busy = false; settle(p, w); kw = k; tilt = Math.round(t); facing = f; tab = 'array'; globe?.dive(p.lat, p.lon); },
      cities: (list) => { lit = []; layer = 'cities'; shown = list; const c = list[0]; if (c) globe?.fly(c.lat, c.lon, 1); },
    },
  });

  // ---- downloads ----
  const TAG = { measured: 'Satellite', estimate: 'Estimated', yours: 'Entered' };
  const csv = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
  const save = (name: string, rows: (string | number)[][]) => saveText(name, '\ufeff' + rows.map((r) => r.map(csv).join(',')).join('\r\n'), 'text/csv');
  async function saveText(name: string, text: string, type = 'text/markdown') {
    const blob = new Blob([text], { type });
    if (inClaude) { try { const d = await (window as any).claude.use('downloads'); await d?.save({ filename: name, data: blob }); } catch { /* The viewer said no. */ } return; }
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const saveEstimate = () => save('sunledger-estimate.csv', [['Item', 'Value', 'Unit', 'Where it comes from'], ['Place', `${place.name}, ${countryName(place.iso)}`, '', 'Entered'], ['Latitude', place.lat, 'degrees', 'Entered'], ['Longitude', place.lon, 'degrees', 'Entered'],
    ...ledger.map((r) => [r.name, r.raw, r.unit, `${TAG[r.kind]}: ${r.from}`]), ...MONTH.map((m, i) => [`Output in ${m}`, Math.round(out.monthly[i]), 'kWh', 'Estimated']), ...MONTH.map((m, i) => [`Sunlight on flat ground in ${m}`, weather.sun[i].toFixed(2), 'kWh per m2 per day', TAG[weather.kind]])]);
  const saveCountries = () => save('solar-by-country.csv', [['Country', 'Year', 'Solar share of electricity (%)', 'Solar per person (kWh)', 'Electricity per person (kWh)', 'Grid carbon (g CO2e per kWh)', 'Grid carbon year'], ...countries.map((c) => [c.name, c.year, c.share, c.solarPerPerson ?? '', c.usePerPerson ?? '', c.carbon ?? '', c.carbonYear ?? ''])]);
  const ledger = $derived<{ name: string; value: string; raw: number | string; unit: string; kind: keyof typeof TAG; from: string }[]>([
    { name: 'Sunlight on flat ground', value: `${sunDay.toFixed(2)} kWh/m² a day`, raw: sunDay.toFixed(2), unit: 'kWh per m2 per day', kind: weather.kind, from: weather.source },
    { name: 'Electricity made', value: `${whole(out.annual)} kWh a year`, raw: Math.round(out.annual), unit: 'kWh per year', kind: 'estimate', from: 'light on the panels, minus heat, reflection, inverter and other losses' },
    { name: 'Used as it’s made', value: `${whole(cash.usedHere)} kWh a year`, raw: Math.round(cash.usedHere), unit: 'kWh per year', kind: 'estimate', from: 'the share you entered' },
    { name: 'Sent to the grid', value: `${whole(cash.sentBack)} kWh a year`, raw: Math.round(cash.sentBack), unit: 'kWh per year', kind: 'estimate', from: 'what is left' },
    { name: 'Worth in the first year', value: whole(cash.firstYear), raw: Math.round(cash.firstYear), unit: 'your currency', kind: 'estimate', from: touched ? 'your prices' : 'example prices, so change them' },
    { name: 'Pays for itself', value: cash.payback === null ? `Not within ${YEARS} years` : `In ${cash.payback.toFixed(1)} years`, raw: cash.payback === null ? `not within ${YEARS}` : cash.payback.toFixed(1), unit: 'years', kind: 'estimate', from: `level prices and ${FADE * 100}% less output each year` },
    ...(avoided !== null && country ? [{ name: 'Grid emissions matched', value: `${whole(avoided)} kg CO₂e a year`, raw: Math.round(avoided), unit: 'kg CO2e per year', kind: 'estimate' as const, from: `the average grid in ${country.name}, ${whole(country.carbon!)} g per kWh in ${country.carbonYear}` }] : []),
  ]);
  const TABS = [['city', 'City'], ['array', 'Panels'], ['money', 'Savings'], ['roofs', 'Roofs'], ['countries', 'Countries'], ['about', 'About']] as const;
</script>

<div class={["app", askOpen && "ask"]} style:--time="{timeHigh}px">
  <header>
    <div class="title"><a class="name" href="#top" aria-label="Sunledger, home"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="#5b8def" stroke-width="2.4" /><path d="M3 16a13 13 0 0 1 26 0z" fill="#ffe14d" /><path d="M3 16h26" stroke="#fff" stroke-width="2.4" /></svg>Sunledger</a>
      <p class="by">Made by Samuel Adeniyi</p></div>
    <div class="search">
      <input type="search" autocomplete="off" aria-label="City, or latitude and longitude" placeholder="City or US town, or 47.61, -122.33" bind:value={query} onkeydown={(e) => { if (e.key === 'Enter' && found[0]) void go(found[0]); }} />
      {#if found.length}<ul>{#each found as p, i (i)}<li><button onclick={() => go(p)}>{p.name}, {p.region && p.region !== p.name ? `${p.region}, ` : ''}{countryName(p.iso)}</button></li>{/each}</ul>{:else if query.trim().length > 2}<p>Nothing listed matches. Try a bigger place nearby, or coordinates.</p>{/if}
    </div>
    {#if !askOpen}<button class="askit" onclick={() => (askOpen = true)}>Ask a question</button>{/if}
  </header>

  <section class="stage" bind:this={stage} aria-label="Globe">
    <div class="labels" bind:this={labels} aria-hidden="true"></div>
    {#if noGlobe}<img class="still" src={file('globe.jpg')} alt="" /><p class="noglobe">This browser can’t draw the globe. Everything else works: search for a city, or use the Countries tab.</p>{/if}
    {#if tip}<p class="tip" style:left="{tip.x}px" style:top="{tip.y}px">{tip.text}</p>{/if}
    {#if !noGlobe}<div class="zoom"><button class="icon" aria-label="Zoom in" onclick={() => globe?.zoom(0.72)}>+</button><button class="icon" aria-label="Zoom out" onclick={() => globe?.zoom(1.38)}>−</button></div>{/if}
    {#if card}<div class="card" role="status"><button class="icon" aria-label="Close" onclick={() => (card = null)}>✕</button>
      <b>{card.name}</b>{#if card.c}<p>{card.c.share.toFixed(1)}% of electricity from solar in {card.c.year}.</p>{/if}
      <div class="row"><button onclick={() => { const p = at(+card!.lat.toFixed(2), +card!.lon.toFixed(2)); void go(p); }}>Estimate solar here</button>{#if card.c}<button class="ghost" onclick={() => { choose(card!.c!.iso); tab = 'countries'; card = null; }}>{picked.includes(card.c.iso) ? 'Stop comparing' : 'Compare'}</button>{/if}</div></div>{/if}
  </section>

  {#if !noGlobe}<section class="time" aria-label="Map layer and time" bind:offsetHeight={timeHigh}>
    <div class="layers" role="group" aria-label="Layer">{#each [['cities', 'Cities'], ['share', 'Solar share'], ['sun', 'Sunlight'], ['photo', 'Satellite']] as [id, name] (id)}<button aria-pressed={layer === id} onclick={() => setLayer(id as Layer)}>{name}</button>{/each}</div>
    {#if layer === 'photo'}<p class="caption">Day and night as they are right now. City lights are from an older NASA composite.</p>
    {:else if layer === 'cities'}<p class="caption">{whole(cities.length)} cities, and smaller US towns close up. Pick one, or search.</p><div class="legend"><i class="bar" style:background="linear-gradient(90deg, {RAMP.join(',')})"></i><span>{CITY_LOW} to {whole(CITY_HIGH)} kWh a year from each kW of panels</span></div>
    {:else}
      <div class="play"><button class="icon go" aria-label={playing ? 'Pause' : 'Play'} onclick={() => { if (!playing && layer === 'share' && year === 2025) year = 2000; playing = !playing; lit = []; }}>{playing ? '❚❚' : '▶'}</button>
        <output aria-live="off">{layer === 'sun' ? MONTH[month].slice(0, 3) : year}</output>
        {#if layer === 'sun'}<input type="range" min="0" max="11" aria-label="Month" aria-valuetext={MONTH[month]} bind:value={month} oninput={() => (playing = false)} />{:else}<input type="range" min="2000" max="2025" aria-label="Year" bind:value={year} oninput={() => { playing = false; lit = []; }} />{/if}</div>
      <div class="legend">{#if layer === 'sun'}<i class="bar" style:background="linear-gradient(90deg, {RAMP.join(',')})"></i><span>0 to {SUN_TOP} kWh/m² a day, cloud included</span>{:else}{#each LABELS as l, i (l)}<span><i style:background={RAMP[i]}></i>{l}</span>{/each}{/if}</div>
      {#if lit.length}<button class="ghost clear" onclick={() => (lit = [])}>Show every country</button>{/if}
    {/if}
  </section>{/if}

  <aside class={["panel main", !panelOpen && "shut"]}>
    <button class="fold" aria-expanded={panelOpen} onclick={() => (panelOpen = !panelOpen)}>{panelOpen ? 'Hide panel' : 'Show panel'}</button>
    {#if panelOpen}
    <div class="tabs" role="group" aria-label="Panel">{#each TABS as [id, name] (id)}<button aria-pressed={tab === id} onclick={() => (tab = id)}>{name}</button>{/each}</div>
    <div class="body">
      {#if tab === 'city'}
        {#key clearReady}<City {place} {weather} perKw={ideal} bundled={weather !== EXAMPLE.weather && weather.kind === 'measured'} online={!inClaude} go={(p) => void go(p)} size={() => (tab = 'array')} {townsReady} />{/key}
      {:else if tab === 'array'}
        <p role="status" class="status">{#if busy}Loading NASA’s sunlight record…{:else}<b>{place.name}, {countryName(place.iso)}</b>{weather === EXAMPLE.weather ? ' (example)' : ''}{/if}</p>
        {#if failed}<div class="failed" role="alert"><p>{failed.why} The figures below are still for {place.name}. Reload the page, or enter a yearly average for {failed.place.name.split(',')[0]}.</p>
          <label>Sunlight, in kWh per square metre per day <input type="number" min="0.5" max="9" step="0.1" bind:value={own} /></label><button onclick={useOwn}>Use this number</button></div>{/if}
        <p class="big"><strong>{whole(out.annual)}</strong> kWh a year</p>
        <p>That’s about {sameAs(out.annual)}.</p>
        <p class="soft">{count === 1 ? '1 panel' : `${whole(count)} panels`} facing {direction(array.facing)}{array.tilt === 0 ? ', lying flat' : ` at a ${array.tilt}° slope`}. You’d get {Math.round((100 * out.annual) / Math.max(1, angles.best.value * array.kw))}% of what the best direction gives.</p>
        {#if local && Math.abs(offBy) > 0.08}<div class="local"><b>Local check</b><p>{local.who} says unshaded panels in {local.area} usually make about {whole(local.perKw)} kWh a year for each kW. Sunledger’s best case here is {whole(ideal)}, which is {Math.round(Math.abs(offBy) * 100)}% {offBy > 0 ? 'higher. Plan on the lower figure' : 'lower. The local figure may be the better guide'}. <a href={local.url} target="_blank" rel="noopener">Source</a></p></div>{/if}
        {#if known.ready}<p class="soft">On real unshaded roofs, half made {Math.round(known.low! * 100)}% to {Math.round(known.high! * 100)}% of the estimate. For this array that is {whole(produce(place.lat, weather, { ...array, losses: 0.14 }).annual * known.low!)} to {whole(produce(place.lat, weather, { ...array, losses: 0.14 }).annual * known.high!)} kWh.</p>{/if}
        <Dome {angles} bind:tilt bind:facing />
        <p class="soft">Bright yellow makes the most. Drag the red dot to turn your panels.</p>
        <div class="grid"><label>How many panels? <input type="number" min="1" max="2000" step="1" value={count} oninput={(e) => { const v = Number(e.currentTarget.value); if (v > 0) kw = Math.round(v * PANEL_KW * 100) / 100; }} /></label>
          <label>Which way do they face? <select value={String((Math.round(array.facing / 45) % 8) * 45)} onchange={(e) => (facing = Number(e.currentTarget.value))}>{#each [0, 45, 90, 135, 180, 225, 270, 315] as f (f)}<option value={String(f)}>{direction(f)[0].toUpperCase() + direction(f).slice(1)}</option>{/each}</select></label>
          <label class="wide">How steep is the roof? <select value={String(array.tilt)} onchange={(e) => (tilt = Number(e.currentTarget.value))}>{#each SLOPES as [d, name] (d)}<option value={String(d)}>{name} ({d}°)</option>{/each}{#if !SLOPES.some(([d]) => d === array.tilt)}<option value={String(array.tilt)}>Your own ({array.tilt}°)</option>{/if}</select></label></div>
        <details class="exact"><summary>Exact settings</summary><div class="grid"><label>Size, kW <input type="number" min="0.1" step="0.5" bind:value={kw} /></label><label>Losses, % <input type="number" min="0" max="90" bind:value={loss} /></label><label>Slope, degrees <input type="number" min="0" max="90" step="5" bind:value={tilt} /></label><label>Compass bearing <input type="number" min="0" max="359" step="5" bind:value={facing} /></label></div><p class="soft">One panel is counted as {PANEL_KW} kW. Losses are what dirt, wiring and a little shade take away. 14% is a common guess.</p></details>
        <h2>Month by month</h2><Bars monthly={out.monthly} use={bill.use / 12} />
        <details><summary>See every month</summary><table><thead><tr><th>Month</th><th>Sun, kWh/m² a day</th><th>Output, kWh</th></tr></thead><tbody>{#each MONTH as m, i (m)}<tr><th>{m}</th><td>{weather.sun[i].toFixed(2)}</td><td>{whole(out.monthly[i])}</td></tr>{/each}</tbody></table></details>
        <h2>What could make it better</h2><ul class="tips">{#each tips as t (t.title)}<li><b>{t.title}</b><p>{t.detail}</p></li>{:else}<li>No sunlight or no panels to improve.</li>{/each}</ul>
      {:else if tab === 'money'}
        <h2>What could it save?</h2>
        <form class="grid" oninput={() => (touched = true)} onsubmit={(e) => e.preventDefault()}>
          <p class="wide soft">{touched ? 'Use one currency throughout.' : home ? `Your price is set to the average for homes in ${home.name}, ${PRICE_MONTH}. The rest are only examples. Your electricity bill has the real numbers.` : 'These are only examples. Your electricity bill has the real numbers. Any currency works.'}</p>
          <label>Your yearly use, kWh <input type="number" min="0" step="100" bind:value={use} /></label><label>Solar you use right away, % <input type="number" min="0" max="100" step="5" bind:value={self} /></label>
          <label>You pay, per kWh <input type="number" min="0" step="0.01" bind:value={price} /></label><label>You’re paid for extra, per kWh <input type="number" min="0" step="0.01" bind:value={sell} /></label>
          <label class="wide">Cost of the whole system <input type="number" min="0" step="500" bind:value={cost} /></label></form>
        <table class="ledger"><tbody>{#each ledger as r (r.name)}<tr><th>{r.name}<small><span class={r.kind}>{TAG[r.kind]}</span> {r.from}</small></th><td>{r.value}</td></tr>{/each}</tbody></table>
        <div class="row"><button onclick={saveEstimate}>Download (CSV)</button>{#if !inClaude}<button class="ghost" onclick={() => window.print()}>Print</button>{/if}</div>
        <p class="soft">A first estimate, not a quote or financial advice. It can’t see shade, roof condition, local rules or future prices.</p>
      {:else if tab === 'roofs'}
        <Roofs {place} {weather} {array} {roofs} example={weather === EXAMPLE.weather} open={sharing} save={saveText} />
      {:else if tab === 'countries'}
        <h2>Compare up to three</h2>
        <select aria-label="Add a country" onchange={(e) => { const v = e.currentTarget.value; if (v && !picked.includes(v)) { choose(v); const m = middle(v); if (m) globe?.fly(m.lat, m.lon, 0.9); } e.currentTarget.value = ''; }}><option value="">Add a country</option>{#each countries as c (c.iso)}<option value={c.iso}>{c.name}</option>{/each}</select>
        <h3>Solar’s share of electricity</h3><Lines rows={compared} />
        <table class="versus"><thead><tr><th>Country</th><th>Solar</th><th>Per person, kWh</th><th>CO₂ per kWh, g</th></tr></thead><tbody>{#each compared as { c, color } (c.iso)}<tr><th><i style:background={color}></i>{c.name} <small>{c.year}</small></th><td>{c.share.toFixed(1)}%</td><td>{c.solarPerPerson == null ? 'No data' : whole(c.solarPerPerson)}</td><td>{c.carbon == null ? 'No data' : whole(c.carbon)}</td></tr>{/each}</tbody></table>
        <details><summary>See all {countries.length}</summary><table><thead><tr><th>Country</th><th>Year</th><th>Solar</th></tr></thead><tbody>{#each sorted as c (c.iso)}<tr><th>{c.name}</th><td>{c.year}</td><td>{c.share.toFixed(1)}%</td></tr>{/each}</tbody></table></details>
        <div class="row"><button class="ghost" onclick={saveCountries}>Download all (CSV)</button></div>
        <p class="soft">From Ember (2026) and the Energy Institute (2026), processed by <a href="https://github.com/owid/energy-data">Our World in Data</a>. The latest year differs by country. A few small places have rough figures.</p>
      {:else}
        <h2>How it’s worked out</h2>
        <p><span class="measured">Satellite</span> sunlight comes from <a href="https://power.larc.nasa.gov">NASA POWER</a>, which works it out from satellite observations averaged over many years and a wide area. It is not a reading taken at your address. The whole record, for 2001 to 2025, comes with the site, so your searches stay in your browser. The close-up pictures are the exception: they load from NASA, which can see which area was asked for.</p>
        <p>The model follows the sun’s path through a typical day of each month, turns the light onto your panels, and takes off heat, reflection, inverter and other losses.</p>
        <p>We checked it against a detailed hourly simulation at two US sites in eight directions each. Over a year it was within 3.4%. Single months were up to 29% out. {known.ready ? `Results from ${known.open} real roofs are in the Roofs tab.` : 'It hasn’t been checked against enough real roofs yet. You can help in the Roofs tab.'}</p>
        <p>We also compared it with <a href="https://pvwatts.nlr.gov">PVWatts</a>, the US government’s calculator, in 25 cities on five continents. In 22 it was within 7%. It read 11% high in Sammamish, near Seattle, and in Nairobi, and 9% high in London. To see why, we compared sunlight on flat ground, before any panel is involved. There, NASA’s figure is already 10% above the one PVWatts uses in Nairobi, 8% in London and 6% in Sammamish. So most of the first two gaps is there before Sunledger’s own steps begin, but only about half of Sammamish’s. The two also cover different years, and both are worked out from satellites, so neither is proof.</p>
        <p>The clear-sky outline on the City tab is calculated from haze and elevation maps. Sunlight, estimates and city colours all use NASA’s record, which includes cloud.</p>
        <p>AI never does the arithmetic. In the version on claude.ai, Claude reads questions and calls the same tested calculator you see here.</p>
        <h2>Who made it</h2><p>Made by Samuel Adeniyi, a high school student. The code was written with Claude, made by Anthropic. This is an independent student project, not a NASA or Google product. NASA’s POWER team answered Samuel’s questions about why some cities read high.</p>
        <p class="soft">Earth images: NASA Blue Marble and Black Marble. Borders: Natural Earth. Cities and towns: GeoNames. State electricity prices: US Energy Information Administration. Close-ups: NASA GIBS.</p>
      {/if}
    </div>
    {/if}
  </aside>
  {#if askOpen}<aside class="panel askpanel"><Ask {tools} bind:prompt close={() => (askOpen = false)} /></aside>{/if}
</div>
