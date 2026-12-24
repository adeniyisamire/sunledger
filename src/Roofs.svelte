<script lang="ts">
  import { whole } from './lib/advice';
  import { countryName } from './lib/geo';
  import type { Place, Weather } from './lib/climate';
  import { asText, coarse, ENOUGH, formLink, LOSSES, problems, summary, verdict, type Reading, type Roof } from './lib/roofs';
  import { produce } from './lib/solar';
  let { place, weather, array, roofs, example, open, save }: { place: Place; weather: Weather; array: { kw: number; tilt: number; facing: number }; roofs: Roof[]; example: boolean; open: boolean; save: (name: string, text: string) => void } = $props();

  const last = new Date().getFullYear() - 1;
  let kwh = $state<number | null>(null), year = $state(last), shaded = $state(false), agreed = $state(false);
  const reading = $derived<Reading>({ lat: place.lat, lon: place.lon, country: countryName(place.iso), kw: array.kw, tilt: array.tilt, facing: array.facing, year: Number(year) || 0, kwh: Number(kwh) || 0, shaded });
  const wrong = $derived(kwh ? problems(reading) : []), estimate = $derived(produce(place.lat, weather, { ...array, losses: LOSSES }).annual), result = $derived(kwh && !wrong.length ? verdict(reading.kwh, estimate, shaded) : null);
  const s = $derived(summary(roofs)), pct = (v: number) => `${Math.round(v * 100)}%`;
</script>

<h2>Check a real roof</h2>
<p>Do you know what some solar panels made last year? See how close Sunledger gets.</p>
{#if example}<p class="note">First search for the panels’ city at the top. {place.name} is only an example.</p>{:else}<p class="soft">Using {place.name}: {array.kw} kW at {array.tilt}°, bearing {array.facing}°. Change these in the Panels tab.</p>{/if}
<div class="grid">
  <label>Made that year, kWh <input type="number" min="1" bind:value={kwh} /></label>
  <label>Year <input type="number" min="2000" max={last} bind:value={year} /></label>
  <label class="wide tick"><input type="checkbox" bind:checked={shaded} /> Shaded for part of the day</label>
</div>
{#if wrong.length}<ul class="wrong" role="alert">{#each wrong as w (w)}<li>{w}</li>{/each}</ul>{/if}
{#if result}
  <div class="result" role="status"><strong>{result.gap > 0 ? '+' : result.gap < 0 ? '−' : ''}{Math.round(Math.abs(result.gap) * 100)}%</strong><p>{result.text} It expected {whole(estimate)} kWh and got {whole(reading.kwh)}.</p><p class="soft">{result.why}</p></div>
  {#if !example}
    <h3>Help make it better</h3>
    <p>You can share this reading so Sunledger can be judged against real roofs. It would show:</p>
    <p class="soft">{coarse(place.lat)}, {coarse(place.lon)} (the middle of a square about 110 km wide, not your spot), {reading.country}, {array.kw} kW, {array.tilt}°, bearing {array.facing}°, {year}, {whole(reading.kwh)} kWh, {shaded ? 'shaded' : 'not shaded'}.</p>
    {#if open}
      <label class="tick"><input type="checkbox" bind:checked={agreed} /> The panels are mine, or their owner said yes</label>
      {#if agreed}<p><a class="button" href={formLink(reading)} target="_blank" rel="noopener">Open the sharing form</a></p>{/if}
      <p class="soft">The form is on GitHub and needs a free account. Your GitHub name and the reading will be public. Nothing is sent until you press Submit there. A person checks it before it counts.</p>
    {:else}
      <p class="soft">Sharing opens when the project is public. Until then you can keep the reading as a file.</p>
    {/if}
    <button class="ghost" onclick={() => save('my-solar-reading.md', asText(reading))}>Save as a file</button>
  {/if}
{/if}

<h2>What real roofs say</h2>
{#if s.ready}
  <p class="big"><strong>{pct(s.middle!)}</strong> of the estimate</p>
  <p>That is the middle result from {s.open} unshaded roofs in {s.countries} {s.countries === 1 ? 'country' : 'countries'}. Half fell between {pct(s.low!)} and {pct(s.high!)}.</p>
{:else}
  <p><b>{s.open} of {ENOUGH}</b> unshaded roofs collected so far.</p>
  <progress max={ENOUGH} value={s.open} aria-label="Roofs collected"></progress>
  <p class="soft">Sunledger won’t claim how accurate it is on real roofs until it has {ENOUGH}. People who share tend to be proud of their panels, so even then the results may lean high.</p>
{/if}
{#if roofs.length}<details><summary>See every reading</summary><table><thead><tr><th>Country</th><th>Year</th><th>Made, kWh</th><th>Of estimate</th></tr></thead><tbody>{#each roofs as r (r.id)}<tr><th>{r.country}{r.shaded ? ' (shaded)' : ''}</th><td>{r.year}</td><td>{whole(r.kwh)}</td><td>{pct(r.kwh / r.estimate)}</td></tr>{/each}</tbody></table></details>{/if}
<p class="soft">Sunledger has no trackers and doesn’t record who visits, what you search or what you type.</p>

<style>
  .result { border: 1px solid var(--blue); border-radius: 14px; padding: 16px 18px; margin-top: 14px; }
  .result strong { font: 650 2.8rem/1 var(--head); letter-spacing: -0.04em; display: block; margin-bottom: 8px; }
  .note { background: var(--yellow); color: #1c1400; border-radius: 10px; padding: 8px 14px; font-weight: 600; }
  .wrong { list-style: none; padding: 0; color: #ff8d97; font-weight: 600; margin-top: 10px; }
  .tick { display: flex; gap: 10px; align-items: center; margin: 6px 0; min-height: 32px; }
  .tick input { width: 20px; min-height: 20px; height: 20px; margin: 0; flex: none; accent-color: var(--blue); }
  .button { display: inline-block; background: var(--blue); color: #04102a; font-weight: 600; text-decoration: none; border-radius: 999px; padding: 11px 20px; }
  .button:hover { background: var(--pale); }
  progress { width: 100%; height: 10px; accent-color: var(--green); margin: 8px 0 2px; }
  p { margin-top: 10px; }
  .ghost { margin-top: 12px; }
</style>
