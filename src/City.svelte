<script lang="ts">
  import { MONTH, whole } from './lib/advice';
  import { beats, clock, daylight, near, twin } from './lib/city';
  import type { Place, Weather } from './lib/climate';
  import { byIso, countryName, type City } from './lib/geo';
  import { around, LIGHTS, picture, WAITS } from './lib/imagery';
  import { clearSky, yearly } from './lib/clearsky';
  import { against, nearby } from './lib/local';
  import { like as sameAs, panelsFor, standing, US_HOME } from './lib/everyday';
  import { degrees, distance, height, setUnits, units } from './lib/units.svelte';
  import State from './State.svelte';
  import { stateOf } from './lib/states';
  import { recordAt } from './lib/world';
  let { place, weather, perKw, bundled, online, go, size, townsReady = false }: { place: Place; weather: Weather; perKw: number; bundled: boolean; online: boolean; go: (p: Place) => void; size: () => void; townsReady?: boolean } = $props();

  let now = $state(new Date()), broken = $state(''), waiting = $state(false), tries = 0, timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => { void shot; tries = 0; waiting = false; return () => clearTimeout(timer); });
  /** Asks for a dropped picture again a few times before leaving it out. */
  function retry() { if (tries >= WAITS.length) { broken = shot; return; } waiting = true; timer = setTimeout(() => (waiting = false), WAITS[tries++]); }
  $effect(() => { const t = setInterval(() => (now = new Date()), 20000); return () => clearInterval(t); });
  const city = $derived('people' in place ? (place as City) : null), country = $derived(byIso.get(place.iso));
  const day = $derived(daylight(place.lat, place.lon, now)), zone = $derived(place.zone);
  const sun = $derived(weather.sun), clear = $derived(clearSky(place.lat, place.lon)), top = $derived(Math.max(...sun, ...(clear ?? [0])) * 1.02);
  const cloud = $derived(recordAt(place.lat, place.lon)?.cloud), high = $derived(sun.indexOf(Math.max(...sun))), low = $derived(sun.indexOf(Math.min(...sun)));
  const lost = $derived(clear ? Math.max(0, 1 - yearly(sun) / yearly(clear)) : null), rank = $derived(beats(perKw)), like = $derived(bundled ? twin(place, sun) : null), close = $derived((void townsReady, near(place))), home = $derived(stateOf(place));
  const shot = $derived(picture(LIGHTS, around(place.lat, place.lon, 0.7), 720, 720)), span = (h: number) => `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min`;
  const plain = $derived(/^\d/.test(place.name)), place1 = $derived(plain ? place.name : place.name.split(',')[0]);
  const local = $derived(nearby(place.lat, place.lon)), off = $derived(local ? against(perKw, local) : 0);
  const same = (r: number) => (r > 0.995 ? 'That beats nearly every city here.' : r < 0.005 ? 'Nearly every other city here gets more.' : `That beats ${Math.round(r * 100)} out of every 100 cities here.`);
  const times = $derived(sun[high] / Math.max(0.05, sun[low]));
</script>

<h1>{place1}</h1>
<p class="soft where">{[!plain && place.name.includes(',') ? place.name.split(',')[1].trim() : '', place.region && place.region !== place1 ? place.region : '', countryName(place.iso)].filter(Boolean).join(', ')}</p>

{#if online && broken !== shot}<figure>{#if waiting}<div class="wait">Asking NASA for the picture again…</div>{:else}{#key shot}<img src={shot} alt="City lights around {place1} from space at night" width="720" height="720" onerror={retry} />{/key}{/if}<figcaption>City lights around {place1}, from space. NASA Black Marble, 2016. About {distance(155)} across.</figcaption></figure>{/if}

<h2 class="verdict">{standing(rank)}</h2>
<p>Two or three panels here could make about {sameAs(perKw)}. {same(rank)}</p>
<p class="big"><strong>{whole(perKw)}</strong> kWh a year</p>
<p class="soft">From each kilowatt of panels, facing the best way, with no shade.</p>
<details class="what"><summary>What’s a kWh?</summary><p>A kilowatt-hour is what your electricity bill counts. A 1,000-watt microwave uses one in an hour. A kilowatt is the size of the panels, and most roof panels are about 0.4 of one.</p></details>
{#if place.iso === 'US'}<p>An average US home uses about {whole(US_HOME)} kWh a year. Matching that here would take about {panelsFor(US_HOME, local && off > 0.08 ? local.perKw : perKw)} panels.</p>{/if}
<div class="rank" role="img" aria-label="Ranks above {Math.round(rank * 100)}% of listed cities"><i style:left="{rank * 100}%"></i></div>
<div class="ends"><span>Least sun for panels</span><span>Most</span></div>
{#if local && Math.abs(off) > 0.08}<p class="local">{local.who} says panels in {local.area} usually make about {whole(local.perKw)}. Sunledger reads {off > 0 ? 'high' : 'low'} here, so plan on {off > 0 ? 'the lower figure' : 'a little more'}. <a href={local.url} target="_blank" rel="noopener">Source</a></p>{/if}
<div class="row"><button onclick={size}>Try panels on a roof here</button></div>

<h2>Sunlight through the year</h2>
<p>{times < 1.25 ? 'The sun is steady here all year.' : `${MONTH[high]} is the sunniest month${times < 1.95 ? '' : `, with ${times < 10 ? times.toFixed(times < 3 ? 1 : 0) : 'more than 10'} times the sunlight of ${MONTH[low]}`}.`}</p>
<div class="year" role="img" aria-label="Sunlight on flat ground. Most in {MONTH[high]}, {sun[high].toFixed(1)}, least in {MONTH[low]}, {sun[low].toFixed(1)} kilowatt-hours per square metre a day.">
  {#each sun as v, m (m)}<div><u style:height="{((clear?.[m] ?? 0) / top) * 100}%"></u><b style:height="{(v / top) * 100}%">{#if m === high || m === low}<em>{v.toFixed(1)}</em>{/if}</b><span>{MONTH[m].slice(0, 1)}</span></div>{/each}
</div>
<p class="soft">{clear && lost !== null ? `The dashed outline is a sky with no clouds. Here, clouds take away about ${Math.round(lost * 100)}% of the sunlight in a year. ` : ''}Bars show kWh on each square metre of ground a day.</p>
{#if like}<p>The big city abroad with the most similar sunshine is <button class="link" onclick={() => go(like.city)}>{like.city.name}, {countryName(like.city.iso)}</button>.</p>{/if}

<h2>Right now</h2>
<table><tbody>
  {#if zone}<tr><th>Local time</th><td>{clock(now, zone)}</td></tr>{/if}
  <tr><th>The sun is</th><td>{!day.up ? 'down' : day.height < 8 ? 'up, near the horizon' : day.height < 35 ? 'up, low in the sky' : day.height < 65 ? 'up, fairly high' : 'up, almost overhead'}</td></tr>
  {#if zone && day.rise && day.set}<tr><th>Sunrise and sunset</th><td>{clock(day.rise, zone)}, {clock(day.set, zone)}</td></tr>{/if}
  <tr><th>Daylight today</th><td>{day.hours === 24 ? 'All day' : day.hours === 0 ? 'None' : span(day.hours)}</td></tr>
</tbody></table>

<h2>About {plain ? 'this spot' : place1}</h2>
<table><tbody>
  {#if city}<tr><th>People</th><td>{whole(city.people)}</td></tr><tr><th>Height above sea level</th><td>about {height(city.height)}</td></tr>{/if}
  {#if bundled}<tr><th>Average temperature</th><td>{degrees(weather.temp.reduce((a, b) => a + b, 0) / 12)}. Coldest month {degrees(Math.min(...weather.temp))}, warmest {degrees(Math.max(...weather.temp))}</td></tr>{/if}
  {#if cloud && bundled}<tr><th>Clouds</th><td>cover {Math.round(cloud.reduce((a, b) => a + b, 0) / 12)}% of the sky on average</td></tr>{/if}
  {#if country}<tr><th>Solar in {country.name}</th><td>{country.share.toFixed(1)}% of electricity in {country.year}</td></tr>{/if}
  <tr><th>Position</th><td>{Math.abs(place.lat).toFixed(2)}°{place.lat >= 0 ? 'N' : 'S'}, {Math.abs(place.lon).toFixed(2)}°{place.lon >= 0 ? 'E' : 'W'}</td></tr>
</tbody></table>
{#if close.length}<h3>Go to a city nearby</h3><div class="row chips">{#each close as c (c.city.id)}<button class="ghost" onclick={() => go(c.city)}>{c.city.name} <small>{distance(c.km)}</small></button>{/each}</div>{/if}
{#if home}<h2>{home.name}, town by town</h2><State state={home} {townsReady} open={(p) => go(p)} />{/if}
<p class="units"><button class="ghost" onclick={() => setUnits(units.kind === 'us' ? 'metric' : 'us')}>{units.kind === 'us' ? 'Show °C and kilometers' : 'Show °F and miles'}</button></p>
<p class="soft end">Sunlight, cloud and temperature are NASA averages for 2001 to 2025. The sunlight is worked out from satellites over an area about {distance(100)} wide, not measured in the city itself. People and height are from GeoNames. Counts of people can be old, and may cover the city or its wider area. Places close together share one sunlight figure.</p>

<style>
  h1 { font: 650 2.1rem/1.05 var(--head); letter-spacing: -0.03em; }
  .where { margin-top: 4px; }
  figure { margin: 14px 0 0; } img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 14px; background: #0b1020; }
  .wait { display: grid; place-items: center; aspect-ratio: 16 / 10; border-radius: 14px; background: #0b1020; color: var(--soft); font-size: 0.92rem; }
  figcaption { font-size: 0.84rem; color: var(--soft); margin-top: 6px; }
  .verdict { font-size: 1.35rem; line-height: 1.2; margin: 16px 0 6px; } .big { margin-top: 16px; } .big + p { margin-top: 2px; } .what { margin: 8px 0 0; } .units { margin-top: 18px; } .units button { min-height: 38px; padding: 6px 14px; }
  .rank { position: relative; height: 10px; border-radius: 99px; margin-top: 16px; background: linear-gradient(90deg, #12337f, #1d5fd0, #1493b5, #22b573, #9bd143, #ffe14d); }
  .rank i { position: absolute; top: -5px; width: 20px; height: 20px; margin-left: -10px; border-radius: 50%; background: var(--red); border: 3px solid #fff; }
  .ends { display: flex; justify-content: space-between; font-size: 0.84rem; color: var(--soft); margin-top: 8px; }
  .year { display: grid; grid-template-columns: repeat(12, 1fr); height: 150px; margin: 22px 0 30px; border-bottom: 1px solid var(--soft); }
  .year div { position: relative; }
  .year u, .year b { position: absolute; bottom: 0; left: 14%; right: 14%; border-radius: 4px 4px 0 0; }
  .year u { border: 1px dashed #6f7fa3; border-bottom: 0; } .year b { background: var(--yellow); }
  .year em { position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); font-style: normal; font-size: 0.9rem; background: var(--panel); padding: 0 3px; border-radius: 4px; }
  .year span { position: absolute; top: 100%; inset-inline: 0; text-align: center; font-size: 0.9rem; padding-top: 4px; }
  .link { display: inline; background: none; border: 0; padding: 0; min-height: 0; color: var(--pale); text-decoration: underline; font: inherit; border-radius: 3px; } .link:hover { color: var(--white); }
  .chips { gap: 8px; margin-top: 4px; } .chips button { min-height: 38px; padding: 6px 14px; font-weight: 500; } .chips small { font-size: 0.82rem; }
  .end { margin-top: 20px; }
</style>
