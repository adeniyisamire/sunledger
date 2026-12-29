<script lang="ts">
  import { whole } from './lib/advice';
  import type { City } from './lib/geo';
  import { placesIn, PRICE_MONTH, PRICE_SOURCE, worth, type State } from './lib/states';
  let { state: here, townsReady, open }: { state: State; townsReady: boolean; open: (p: City) => void } = $props();

  let text = $state(''), more = $state(1);
  $effect(() => { void here; text = ''; more = 1; });
  const flat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const all = $derived((void townsReady, placesIn(here))), some = $derived(text.trim() ? all.filter((c) => flat(c.name).includes(flat(text.trim()))) : all), shown = $derived(some.slice(0, more * 12));
</script>

<p>One kilowatt of panels makes about <b>{whole(here.perKw)} kWh</b> a year on average{here.most - here.least > 40 ? `, from ${whole(here.least)} around ${here.leastNear} to ${whole(here.most)} around ${here.mostNear}` : ''}.</p>
<p>Homes there paid about <b>{here.cents.toFixed(1)}¢</b> a kWh in <a href={PRICE_SOURCE} target="_blank" rel="noopener">{PRICE_MONTH}</a>. If you used every bit yourself, that’s up to <b>${whole(worth(here))}</b> a year from each kilowatt.{here.code === 'WA' ? ' Near Seattle, plan on less.' : ''}</p>
<label class="find">Find a place in {here.name} <input type="search" autocomplete="off" bind:value={text} oninput={() => (more = 1)} /></label>
<ul>{#each shown as c (c.id)}<li><button onclick={() => open(c)}><b>{c.name}</b><span>{whole(c.perKw)} kWh</span></button></li>{:else}<li class="none">{townsReady ? 'Nothing listed matches. Try a bigger place nearby.' : 'Loading smaller towns…'}</li>{/each}</ul>
<p class="soft">{whole(some.length)} {some.length === 1 ? 'place' : 'places'}{townsReady ? ', largest first' : '. Loading smaller towns…'}. kWh a year from one kilowatt.</p>
{#if some.length > shown.length}<button class="ghost" onclick={() => more++}>Show more places</button>{/if}

<style>
  .find { margin-top: 14px; }
  ul { list-style: none; padding: 0; margin: 10px 0 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap: 0 28px; }
  li button { display: flex; justify-content: space-between; gap: 12px; width: 100%; min-height: 40px; padding: 8px 2px; background: none; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; color: var(--white); text-align: left; font-weight: 400; }
  li button:hover { background: #5b8def26; } li b { font-weight: 600; } li span { color: var(--soft); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .none { color: var(--soft); padding: 8px 2px; } .ghost { min-height: 38px; padding: 6px 14px; margin-top: 8px; }
</style>
