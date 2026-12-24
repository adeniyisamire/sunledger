<script lang="ts">
  import { MONTH, whole } from './lib/advice';
  import { beats, clock, daylight, near, twin } from './lib/city';
  import type { Place, Weather } from './lib/climate';
  import { byIso, cities, countryName, type City } from './lib/geo';
  import { around, LIGHTS, picture } from './lib/imagery';
  import { clearSky, yearly } from './lib/clearsky';
  import { against, nearby } from './lib/local';
  import { recordAt } from './lib/world';
  let { place, weather, perKw, bundled, online, go, size }: { place: Place; weather: Weather; perKw: number; bundled: boolean; online: boolean; go: (p: Place) => void; size: () => void } = $props();

  let now = $state(new Date()), broken = $state('');
  $effect(() => { const t = setInterval(() => (now = new Date()), 20000); return () => clearInterval(t); });
  const city = $derived('people' in place ? (place as City) : null), country = $derived(byIso.get(place.iso));
  const day = $derived(daylight(place.lat, place.lon, now)), zone = $derived(place.zone);
  const sun = $derived(weather.sun), clear = $derived(clearSky(place.lat, place.lon)), top = $derived(Math.max(...sun, ...(clear ?? [0])) * 1.02);
  const cloud = $derived(recordAt(place.lat, place.lon)?.cloud), high = $derived(sun.indexOf(Math.max(...sun))), low = $derived(sun.indexOf(Math.min(...sun)));
  const lost = $derived(clear ? Math.max(0, 1 - yearly(sun) / yearly(clear)) : null), rank = $derived(beats(perKw)), like = $derived(bundled ? twin(place, sun) : null), close = $derived(near(place));
  const shot = $derived(picture(LIGHTS, around(place.lat, place.lon, 0.7), 720, 720)), span = (h: number) => `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min`;
  const plain = $derived(/^\d/.test(place.name)), place1 = $derived(plain ? place.name : place.name.split(',')[0]);
  const local = $derived(nearby(place.lat, place.lon)), off = $derived(local ? against(perKw, local) : 0);
  const same = (r: number) => (r > 0.995 ? 'more than nearly every city listed' : r < 0.005 ? 'less than nearly every city listed' : `more than ${Math.round(r * 100)}% of the ${whole(cities.length)} cities listed`);
</script>

<h1>{place1}</h1>
<p class="soft where">{[!plain && place.name.includes(',') ? place.name.split(',')[1].trim() : '', place.region && place.region !== place1 ? place.region : '', countryName(place.iso)].filter(Boolean).join(', ')}</p>

{#if online && broken !== shot}<figure><img src={shot} alt="City lights around {place1} from space at night" width="720" height="720" onerror={() => (broken = shot)} /><figcaption>City lights around {place1}, from space. NASA Black Marble, 2016. About 155 km across.</figcaption></figure>{/if}

<p class="big"><strong>{whole(perKw)}</strong> kWh a year</p>
<p>That’s what each kilowatt of panels could make here at the best fixed angle, without shade. It’s {same(rank)}.</p>
<div class="rank" role="img" aria-label="Ranks above {Math.round(rank * 100)}% of listed cities"><i style:left="{rank * 100}%"></i></div>
<div class="ends"><span>Least sun for panels</span><span>Most</span></div>
{#if local && Math.abs(off) > 0.08}<p class="local">{local.who} says panels in {local.area} usually make about {whole(local.perKw)}. Sunledger reads {off > 0 ? 'high' : 'low'} here, so plan on {off > 0 ? 'the lower figure' : 'a little more'}. <a href={local.url} target="_blank" rel="noopener">Source</a></p>{/if}
<div class="row"><button onclick={size}>Size an array here</button></div>

<h2>Sunlight through the year</h2>
<div class="year" role="img" aria-label="Sunlight on flat ground. Most in {MONTH[high]}, {sun[high].toFixed(1)}, least in {MONTH[low]}, {sun[low].toFixed(1)} kilowatt-hours per square metre a day.">
  {#each sun as v, m (m)}<div><u style:height="{((clear?.[m] ?? 0) / top) * 100}%"></u><b style:height="{(v / top) * 100}%">{#if m === high || m === low}<em>{v.toFixed(1)}</em>{/if}</b><span>{MONTH[m].slice(0, 1)}</span></div>{/each}
</div>
<p class="soft">kWh on each square metre of flat ground a day. {clear ? `The outline is what a cloudless sky would give.${lost !== null ? ` Cloud takes away about ${Math.round(lost * 100)}% over a year.` : ''}` : ''}</p>
{#if like}<p>Its year of sunlight is most like <button class="link" onclick={() => go(like.city)}>{like.city.name}, {countryName(like.city.iso)}</button>, of all the cities over 500,000 in other countries.</p>{/if}

<h2>Right now</h2>
<table><tbody>
  {#if zone}<tr><th>Local time</th><td>{clock(now, zone)}</td></tr>{/if}
  <tr><th>The sun is</th><td>{day.up ? `up, ${Math.max(0, Math.round(day.height))}° high` : 'down'}</td></tr>
  {#if zone && day.rise && day.set}<tr><th>Sunrise and sunset</th><td>{clock(day.rise, zone)}, {clock(day.set, zone)}</td></tr>{/if}
  <tr><th>Daylight today</th><td>{day.hours === 24 ? 'All day' : day.hours === 0 ? 'None' : span(day.hours)}</td></tr>
</tbody></table>

<h2>About {plain ? 'this spot' : place1}</h2>
<table><tbody>
  {#if city}<tr><th>People</th><td>{whole(city.people)}</td></tr><tr><th>Height above sea level</th><td>about {whole(city.height)} m</td></tr>{/if}
  {#if bundled}<tr><th>Average temperature</th><td>{(weather.temp.reduce((a, b) => a + b, 0) / 12).toFixed(0)}°C, from {Math.min(...weather.temp).toFixed(0)}° to {Math.max(...weather.temp).toFixed(0)}° by month</td></tr>{/if}
  {#if cloud && bundled}<tr><th>Sky covered by cloud</th><td>{Math.round(cloud.reduce((a, b) => a + b, 0) / 12)}% on average</td></tr>{/if}
  {#if country}<tr><th>Solar in {country.name}</th><td>{country.share.toFixed(1)}% of electricity in {country.year}</td></tr>{/if}
  <tr><th>Position</th><td>{Math.abs(place.lat).toFixed(2)}°{place.lat >= 0 ? 'N' : 'S'}, {Math.abs(place.lon).toFixed(2)}°{place.lon >= 0 ? 'E' : 'W'}</td></tr>
</tbody></table>
{#if close.length}<h3>Go to a city nearby</h3><div class="row chips">{#each close as c (c.city.id)}<button class="ghost" onclick={() => go(c.city)}>{c.city.name} <small>{whole(c.km)} km</small></button>{/each}</div>{/if}
<p class="soft end">Sunlight, cloud and temperature are NASA averages for 2001 to 2025 over an area about 100 km wide, not readings from the city itself. People and height are from GeoNames. Counts of people can be old, and may cover the city or its wider area.</p>

<style>
  h1 { font: 650 2.1rem/1.05 var(--head); letter-spacing: -0.03em; }
  .where { margin-top: 4px; }
  figure { margin: 14px 0 0; } img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 14px; background: #0b1020; }
  figcaption { font-size: 0.84rem; color: var(--soft); margin-top: 6px; }
  .big { margin-top: 16px; } .big + p { margin-top: 4px; }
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
