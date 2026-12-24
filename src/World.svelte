<script lang="ts">
  import { geoEqualEarth, geoPath } from 'd3-geo';
  import { byId, shapes, type Country } from './lib/geo';
  let { picked, choose, spot, lat, lon }: { picked: string[]; choose: (iso: string) => void; spot: (lat: number, lon: number) => void; lat: number; lon: number } = $props();

  const EDGES = [0, 1, 3, 6, 12, 20], FILL = ['#fff3e6', '#ffd3a6', '#fba967', '#ec6a28', '#c04510', '#7d2b06'];
  const LABEL = ['Under 1%', '1 to 3%', '3 to 6%', '6 to 12%', '12 to 20%', 'Over 20%'];
  const W = 960, H = 440;
  const land = shapes.filter((f) => f.id !== '010');
  const projection = geoEqualEarth().fitSize([W, H], { type: 'FeatureCollection', features: land } as any), path = geoPath(projection);
  const drawn = land.map((f) => ({ d: path(f) ?? '', c: byId.get(f.id ?? ''), name: f.properties.name }));
  const fill = (c?: Country) => (c ? FILL[EDGES.findLastIndex((e) => c.share >= e)] : 'url(#none)');
  let tip = $state<{ x: number; y: number; text: string } | null>(null);
  let svg: SVGSVGElement;
  let mode = $state<'country' | 'place'>('country');
  const pin = $derived(projection([lon, lat]) ?? [-9, -9]);
  const click = (e: MouseEvent, c?: Country) => {
    if (mode === 'country') { if (c) choose(c.iso); return; }
    const b = svg.getBoundingClientRect(), p = projection.invert!([((e.clientX - b.left) * W) / b.width, ((e.clientY - b.top) * H) / b.height]);
    if (p) spot(+p[1].toFixed(2), +p[0].toFixed(2));
  };
  const hover = (e: PointerEvent, name: string, c?: Country) => {
    const b = svg.getBoundingClientRect();
    tip = { x: Math.min(e.clientX - b.left, b.width - 190), y: e.clientY - b.top, text: c ? `${c.name}: ${c.share.toFixed(1)}% of electricity in ${c.year}` : `${name}: no data` };
  };
</script>

<fieldset><legend>Clicking the map</legend>
  <label><input type="radio" bind:group={mode} value="country" /> adds a country to the comparison</label>
  <label><input type="radio" bind:group={mode} value="place" /> moves the solar estimate there</label></fieldset>
<div class="map">
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <svg bind:this={svg} viewBox="0 0 {W} {H}" role="img" aria-label="World map of solar’s share of electricity. The same figures are in the country table." onpointerleave={() => (tip = null)}>
    <defs><pattern id="none" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff" /><path d="M0 0V6" stroke="#9aa7b6" stroke-width="1.6" /></pattern></defs>
    {#each drawn as s, i (i)}<path d={s.d} fill={fill(s.c)} class={s.c && picked.includes(s.c.iso) ? "picked" : ""} role="presentation" onpointermove={(e) => hover(e, s.name, s.c)} onclick={(e) => click(e, s.c)} />{/each}
    <circle cx={pin[0]} cy={pin[1]} r="6" />
  </svg>
  {#if tip}<p class="tip" style:left="{tip.x}px" style:top="{tip.y}px">{tip.text}</p>{/if}
</div>
<ul>{#each LABEL as l, i (l)}<li><i style:background={FILL[i]}></i>{l}</li>{/each}<li><i class="none"></i>No data</li><li><i class="pin"></i>Your estimate</li></ul>

<style>
  fieldset { border: 0; padding: 0; margin: 0 0 8px; display: flex; flex-wrap: wrap; gap: 2px 22px; }
  legend { float: left; font-weight: 600; padding: 0; }
  label { display: inline-flex; gap: 7px; align-items: center; min-height: 32px; }
  .map { position: relative; }
  svg { display: block; width: 100%; height: auto; cursor: pointer; }
  path { stroke: #5d6b7c; stroke-width: 0.4; }
  path:hover { stroke-width: 1.6; stroke: var(--ink); }
  .picked { stroke: var(--ink); stroke-width: 2; }
  circle { fill: var(--ink); stroke: #fff; stroke-width: 2; pointer-events: none; }
  .tip { position: absolute; margin: 0; transform: translate(12px, -110%); background: var(--ink); color: #fff; padding: 5px 10px; font-size: 0.9rem; pointer-events: none; width: max-content; max-width: 200px; }
  ul { display: flex; flex-wrap: wrap; gap: 4px 18px; padding: 0; margin: 10px 0 0; list-style: none; font-size: 0.92rem; }
  li { display: flex; align-items: center; gap: 7px; }
  li i { width: 18px; height: 13px; border: 1px solid #5d6b7c; }
  li .none { background: repeating-linear-gradient(45deg, #fff 0 3px, #9aa7b6 3px 5px); }
  li .pin { width: 12px; height: 12px; border-radius: 50%; background: var(--ink); }
</style>
