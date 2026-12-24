<script lang="ts">
  import Bars from './Bars.svelte';
  import Dome from './Dome.svelte';
  import Lines from './Lines.svelte';
  import { advise, direction, MONTH, whole } from './lib/advice';
  import { EXAMPLE, fetchWeather, fromAverage, type Place, type Weather } from './lib/climate';
  import { at, byIso, countries, countryName, findPlaces } from './lib/geo';
  import { FADE, money, YEARS } from './lib/money';
  import { DAYS, everyAngle, produce } from './lib/solar';
  import World from './World.svelte';

  let place = $state<Place>(EXAMPLE.place), weather = $state.raw<Weather>(EXAMPLE.weather);
  let query = $state(''), busy = $state(false), failed = $state<{ place: Place; why: string } | null>(null), own = $state(4);
  let kw = $state(5), tilt = $state(25), facing = $state(180), loss = $state(14);
  let use = $state(9000), price = $state(0.17), sell = $state(0.05), self = $state(40), cost = $state(14000);
  let touched = $state(false);
  let picked = $state(['US', 'IN', 'KE']);

  const n = (v: number | null | undefined, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number(v) || 0));
  const array = $derived({ kw: n(kw, 0, 10000), tilt: n(tilt, 0, 90), facing: n(facing, 0, 360) % 360, losses: n(loss, 0, 90) / 100 });
  const bill = $derived({ use: n(use, 0, 1e9), price: n(price, 0, 1e6), sell: n(sell, 0, 1e6), self: n(self, 0, 100) / 100, cost: n(cost, 0, 1e12) });
  const out = $derived(produce(place.lat, weather, array)), angles = $derived(everyAngle(place.lat, weather));
  const cash = $derived(money(out.annual, bill)), tips = $derived(advise(place.lat, weather, array, angles, bill));
  const sunDay = $derived(weather.sun.reduce((t, s, m) => t + s * DAYS[m], 0) / 365);
  const country = $derived(byIso.get(place.iso)), avoided = $derived(country?.carbon != null ? (out.annual * country.carbon) / 1000 : null);
  const found = $derived(findPlaces(query));
  const COLORS = ['#1c62c4', '#d9480f', '#0a8f6c'];
  // A country keeps its colour while it stays in the comparison.
  let colour = $state<Record<string, string>>({ US: COLORS[0], IN: COLORS[1], KE: COLORS[2] });
  const compared = $derived(picked.map((iso) => ({ c: byIso.get(iso)!, color: colour[iso] })));
  const sorted = [...countries].sort((a, b) => b.share - a.share);

  let ask = 0;
  async function go(p: Place) {
    const mine = ++ask;
    query = ''; busy = true; failed = null;
    try {
      const w = await fetchWeather(p);
      if (mine === ask) settle(p, w);
    } catch (e) { if (mine === ask) failed = { place: p, why: e instanceof Error && e.message.startsWith('NASA') ? e.message : 'NASA’s service could not be reached.' }; }
    if (mine === ask) busy = false;
  }
  function settle(p: Place, w: Weather) {
    if ((p.lat >= 0) !== (place.lat >= 0) && (facing === 180 || facing === 0)) facing = p.lat >= 0 ? 180 : 0;
    place = p; weather = w; failed = null;
  }
  function choose(iso: string) {
    if (picked.includes(iso)) { if (picked.length > 1) picked = picked.filter((x) => x !== iso); return; }
    const next = picked.length === 3 ? picked.slice(1) : [...picked];
    colour = { ...colour, [iso]: COLORS.find((c) => !next.some((x) => colour[x] === c))! };
    picked = [...next, iso];
  }
  const cell = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
  function save(name: string, rows: (string | number)[][]) {
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const saveEstimate = () => save('sunledger-estimate.csv', [
    ['Item', 'Value', 'Unit', 'Where it comes from'],
    ['Place', `${place.name}, ${countryName(place.iso)}`, '', 'You'], ['Latitude', place.lat, 'degrees', 'You'], ['Longitude', place.lon, 'degrees', 'You'],
    ...ledger.map((r) => [r.name, r.raw, r.unit, `${TAG[r.kind]}: ${r.from}`]),
    ...MONTH.map((m, i) => [`Output in ${m}`, Math.round(out.monthly[i]), 'kWh', 'Estimated']),
    ...MONTH.map((m, i) => [`Sunlight on flat ground in ${m}`, weather.sun[i].toFixed(2), 'kWh per m2 per day', TAG[weather.kind]])]);
  const saveCountries = () => save('solar-by-country.csv', [['Country', 'Year', 'Solar share of electricity (%)', 'Solar per person (kWh)', 'Electricity per person (kWh)', 'Grid carbon (g CO2e per kWh)', 'Grid carbon year'],
    ...countries.map((c) => [c.name, c.year, c.share, c.solarPerPerson ?? '', c.usePerPerson ?? '', c.carbon ?? '', c.carbonYear ?? ''])]);

  const TAG = { measured: 'Recorded', estimate: 'Estimated', yours: 'You entered' };
  const ledger = $derived<{ name: string; value: string; raw: number | string; unit: string; kind: keyof typeof TAG; from: string }[]>([
    { name: 'Sunlight on flat ground', value: `${sunDay.toFixed(2)} kWh/m² a day`, raw: sunDay.toFixed(2), unit: 'kWh per m2 per day', kind: weather.kind, from: weather.source },
    { name: 'Sunlight on your panels', value: `${whole(out.onPanel)} kWh/m² a year`, raw: Math.round(out.onPanel), unit: 'kWh per m2 per year', kind: 'estimate', from: 'the sun’s path and your direction' },
    { name: 'Electricity made', value: `${whole(out.annual)} kWh a year`, raw: Math.round(out.annual), unit: 'kWh per year', kind: 'estimate', from: 'light on the panels, minus heat, reflection, inverter and other losses' },
    { name: 'Used at home as it is made', value: `${whole(cash.usedHere)} kWh a year`, raw: Math.round(cash.usedHere), unit: 'kWh per year', kind: 'estimate', from: 'the share you entered' },
    { name: 'Sent to the grid', value: `${whole(cash.sentBack)} kWh a year`, raw: Math.round(cash.sentBack), unit: 'kWh per year', kind: 'estimate', from: 'what is left' },
    { name: 'Worth in the first year', value: whole(cash.firstYear), raw: Math.round(cash.firstYear), unit: 'your currency', kind: 'estimate', from: touched ? 'your prices' : 'example prices, so change them to yours' },
    { name: 'Pays for itself', value: cash.payback === null ? `Not within ${YEARS} years` : `In ${cash.payback.toFixed(1)} years`, raw: cash.payback === null ? `not within ${YEARS}` : cash.payback.toFixed(1), unit: 'years', kind: 'estimate', from: `level prices and ${FADE * 100}% less output each year` },
    ...(avoided !== null && country ? [{ name: 'Grid emissions matched', value: `${whole(avoided)} kg CO₂e a year`, raw: Math.round(avoided), unit: 'kg CO2e per year', kind: 'estimate' as const, from: `the average grid in ${country.name}, ${whole(country.carbon!)} g per kWh in ${country.carbonYear}` }] : []),
  ]);
</script>

<header>
  <a class="name" href="./">Sunledger</a>
  <nav aria-label="Page"><a href="#world">Compare countries</a><a href="#method">How it’s worked out</a></nav>
</header>

<main>
  <section class="sky">
    <div class="inner">
      <div class="where">
        <h1>What would solar panels make here?</h1>
        <div class="search">
          <label for="q">City, or latitude and longitude</label>
          <input id="q" type="search" autocomplete="off" placeholder="Nairobi, or 47.61, -122.33" bind:value={query} onkeydown={(e) => { if (e.key === 'Enter' && found[0]) go(found[0]); }} />
          {#if found.length}<ul>{#each found as p, i (i)}<li><button onclick={() => go(p)}>{p.name}, {countryName(p.iso)}</button></li>{/each}</ul>
          {:else if query.trim().length > 2}<p>No city of 100,000 or more matches. Try a bigger one nearby, or its latitude and longitude.</p>{/if}
        </div>
        <p role="status" class="status">{#if busy}Asking NASA for sunlight records…{:else}<b>{place.name}, {countryName(place.iso)}</b>{#if weather === EXAMPLE.weather}. This is an example. Search for your own place.{/if}{/if}</p>
        {#if failed}<div class="failed" role="alert"><p>{failed.why} The figures below are still for {place.name}. Try again later, or enter the yearly average for {failed.place.name} yourself.</p>
          <label>Sunlight, in kWh per square metre per day <input type="number" min="0.5" max="9" step="0.1" bind:value={own} /></label><button onclick={() => settle(failed!.place, fromAverage(failed!.place.lat, n(own, 0.5, 9)))}>Use this number</button></div>{/if}
        <div class="grid">
          <label>Size, in kilowatts <input type="number" min="0.1" step="0.5" bind:value={kw} /></label>
          <label>Losses, in % <input type="number" min="0" max="90" bind:value={loss} /></label>
          <label>Slope, in degrees <input type="number" min="0" max="90" step="5" bind:value={tilt} /></label>
          <label>Facing, as a compass bearing <input type="number" min="0" max="359" step="5" bind:value={facing} /></label>
        </div>
        <p class="note">5 kW is about 12 panels. 14% is a common allowance for dirt, wiring and small mismatches. Add more for shade.</p>
      </div>
      <div class="dome">
        <p class="big"><strong>{whole(out.annual)}</strong> kWh a year</p>
        <p>{array.kw} kW facing {direction(array.facing)} at {array.tilt}°, {Math.round((100 * out.annual) / Math.max(1, angles.best.value * array.kw * (1 - array.losses)))}% of the best direction. Drag the dot to turn the array.</p>
        <Dome {angles} bind:tilt bind:facing />
      </div>
    </div>
  </section>

  <section class="inner pair">
    <div><h2>Month by month</h2><p class="unit">Kilowatt-hours made</p><Bars monthly={out.monthly} use={bill.use / 12} />
      <details><summary>See the numbers</summary><table><thead><tr><th>Month</th><th>Sunlight, kWh/m² a day</th><th>Output, kWh</th></tr></thead><tbody>{#each MONTH as m, i (m)}<tr><th>{m}</th><td>{weather.sun[i].toFixed(2)}</td><td>{whole(out.monthly[i])}</td></tr>{/each}</tbody></table></details></div>
    <div><h2>What could make it better</h2><ul class="tips">{#each tips as t (t.title)}<li><h3>{t.title}</h3><p>{t.detail}</p></li>{:else}<li>No sunlight or no panels to improve.</li>{/each}</ul>
      <p class="note">Found by running the estimate again with one thing changed.</p></div>
  </section>

  <section class="inner">
    <h2>The ledger</h2>
    <div class="pair">
      <form class="grid" oninput={() => (touched = true)} onsubmit={(e) => e.preventDefault()}>
        <p class="wide">{touched ? 'Use one currency throughout.' : 'These are example numbers. Replace them with yours, in any one currency.'}</p>
        <label>Electricity you use in a year, kWh <input type="number" min="0" step="100" bind:value={use} /></label>
        <label>Solar you’d use as it’s made, % <input type="number" min="0" max="100" step="5" bind:value={self} /></label>
        <label>Price you pay for each kWh <input type="number" min="0" step="0.01" bind:value={price} /></label>
        <label>Paid to you for each kWh sent back <input type="number" min="0" step="0.01" bind:value={sell} /></label>
        <label class="wide">Cost of the whole system <input type="number" min="0" step="500" bind:value={cost} /></label>
      </form>
      <table class="ledger"><tbody>{#each ledger as r (r.name)}<tr><th>{r.name}<small><span class={r.kind}>{TAG[r.kind]}</span> {r.from}</small></th><td>{r.value}</td></tr>{/each}</tbody></table>
    </div>
    <div class="actions"><button onclick={saveEstimate}>Download this estimate (CSV)</button><button class="plain" onclick={() => window.print()}>Print a report</button></div>
    <p class="note">This is a first estimate, not a quote or financial advice. It can’t see shade, roof condition, local rules or future prices.</p>
  </section>

  <section class="inner" id="world">
    <h2>How much of each country’s electricity is solar?</h2>
    <World {picked} {choose} lat={place.lat} lon={place.lon} spot={(a, b) => go(at(a, b))} />
    <div class="pair low">
      <div><h3>Since 2000</h3><Lines rows={compared} /></div>
      <div><h3>Compare up to three</h3>
        <select aria-label="Add a country" onchange={(e) => { const v = e.currentTarget.value; if (v && !picked.includes(v)) choose(v); e.currentTarget.value = ''; }}><option value="">Add a country</option>{#each countries as c (c.iso)}<option value={c.iso}>{c.name}</option>{/each}</select>
        <table><thead><tr><th>Country</th><th>Solar share</th><th>Solar per person, kWh</th><th>Grid carbon, g/kWh</th></tr></thead><tbody>{#each compared as { c, color } (c.iso)}<tr><th><i style:background={color}></i>{c.name} <small>{c.year}</small></th><td>{c.share.toFixed(1)}%</td><td>{c.solarPerPerson == null ? 'No data' : whole(c.solarPerPerson)}</td><td>{c.carbon == null ? 'No data' : whole(c.carbon)}</td></tr>{/each}</tbody></table></div>
    </div>
    <details><summary>See all {countries.length} countries and territories</summary><div class="scroll"><table><thead><tr><th>Country</th><th>Year</th><th>Solar share</th><th>Solar per person, kWh</th></tr></thead><tbody>{#each sorted as c (c.iso)}<tr><th>{c.name}</th><td>{c.year}</td><td>{c.share.toFixed(1)}%</td><td>{c.solarPerPerson == null ? 'No data' : whole(c.solarPerPerson)}</td></tr>{/each}</tbody></table></div></details>
    <div class="actions"><button class="plain" onclick={saveCountries}>Download the country data (CSV)</button></div>
    <p class="note">Data from Ember (2026) and the Energy Institute (2026), processed by <a href="https://github.com/owid/energy-data">Our World in Data</a>. The latest year differs by country. A few small places have rough figures.</p>
  </section>

  <section class="inner method" id="method">
    <h2>How it’s worked out</h2>
    <p>Every line in the ledger is marked <span class="measured">Recorded</span>, <span class="estimate">Estimated</span> or <span class="yours">You entered</span>. Recorded sunlight comes from <a href="https://power.larc.nasa.gov">NASA POWER</a>. NASA works it out from satellite observations, averaged over many years and an area far bigger than one roof, so it is not a reading taken at your address. Your place’s coordinates are sent to NASA when you search, and nothing else is.</p>
    <p>From each month’s average, the model works out the sun’s path, splits direct from scattered light, turns it onto your panels, and takes off heat, reflection, inverter and other losses.</p>
    <p>We checked it against a detailed hour-by-hour simulation at two sites, in North Carolina and Alaska, in eight directions each. Over a year it was within 3.3%. Single months were usually within 10%, but up to 26% out for panels facing away from the sun. We have not checked it against meters on real roofs.</p>
    <p>It doesn’t know about mountains, trees, snow on panels, or places where mornings are cloudier than afternoons. “Grid emissions matched” uses the country’s average grid. The true saving depends on which power stations your solar replaces.</p>
  </section>
</main>
