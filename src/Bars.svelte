<script lang="ts">
  import { MONTH, whole } from './lib/advice';
  let { monthly, use }: { monthly: number[]; use: number } = $props();
  let on = $state(-1);
  const top = $derived(Math.max(...monthly, use, 1) * 1.08);
  const high = $derived(monthly.indexOf(Math.max(...monthly))), low = $derived(monthly.indexOf(Math.min(...monthly)));
</script>

<div class="chart" role="img" aria-label="Monthly output. Highest in {MONTH[high]} at {whole(monthly[high])} kWh, lowest in {MONTH[low]} at {whole(monthly[low])} kWh. The table below has every month.">
  {#if use > 0}<div class="use" style:bottom="{(use / top) * 100}%"></div>{/if}
  {#each monthly as v, m (m)}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="col" onpointerenter={() => (on = m)} onpointerleave={() => (on = -1)}>
      <div class={["bar", on >= 0 && on !== m && "dim"]} style:height="{(v / top) * 100}%">{#if on === m || (on < 0 && (m === high || m === low))}<b>{whole(v)}</b>{/if}</div>
      <span>{MONTH[m].slice(0, 1)}</span>
    </div>
  {/each}
</div>
<p class="soft">kWh each month.{use > 0 ? ` The dashed line is what you use in an average month, ${whole(use)}.` : ''}</p>

<style>
  .chart { position: relative; display: grid; grid-template-columns: repeat(12, 1fr); height: 170px; margin-bottom: 28px; border-bottom: 1px solid var(--soft); }
  .col { position: relative; display: flex; align-items: flex-end; justify-content: center; }
  .bar { width: min(20px, 72%); background: var(--yellow); border-radius: 4px 4px 0 0; position: relative; }
  .dim { opacity: 0.45; }
  b { position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); font-size: 0.95rem; background: var(--panel); padding: 0 3px; border-radius: 4px; z-index: 2; }
  .col > span { position: absolute; top: 100%; font-size: 0.9rem; padding-top: 4px; }
  .use { position: absolute; inset-inline: 0; border-top: 2px dashed var(--white); z-index: 1; pointer-events: none; }
</style>
