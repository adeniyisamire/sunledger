<script lang="ts">
  import { direction, whole } from './lib/advice';
  import { css } from './lib/scale';
  import type { Angles } from './lib/solar';
  let { angles, tilt = $bindable(), facing = $bindable() }: { angles: Angles; tilt: number; facing: number } = $props();

  // Compass seen from above. The centre is a flat panel, the rim a wall.
  const R = 150, ring = R / 9.5, RAD = Math.PI / 180;
  const shade = (share: number) => css((share - 0.3) / 0.7);
  const point = (t: number, f: number) => { const a = (f - 90) * RAD, r = (t / 90) * (R - ring / 2); return [Math.cos(a) * r, Math.sin(a) * r]; };
  const wedge = (i: number, f: number) => {
    const r0 = (i - 0.5) * ring, r1 = (i + 0.5) * ring, a0 = (f - 97.5) * RAD, a1 = (f - 82.5) * RAD;
    const p = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
    return `M${p(r0, a0)}L${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
  };
  let svg: SVGSVGElement;
  const pick = (e: PointerEvent) => {
    const b = svg.getBoundingClientRect(), k = 370 / b.width, x = (e.clientX - b.left) * k - 185, y = (e.clientY - b.top) * k - 185;
    tilt = Math.min(90, Math.round(((Math.hypot(x, y) / (R - ring / 2)) * 90) / 5) * 5);
    if (tilt > 0) facing = (Math.round((((Math.atan2(y, x) / RAD) + 450) % 360) / 5) * 5) % 360;
  };
  const you = $derived(point(tilt, facing)), top = $derived(point(angles.best.tilt, angles.best.facing));
</script>

<figure>
  <svg bind:this={svg} viewBox="-185 -185 370 370" aria-hidden="true" onpointerdown={(e) => { svg.setPointerCapture(e.pointerId); pick(e); }} onpointermove={(e) => { if (e.buttons) pick(e); }}>
    <circle r={ring / 2} fill={shade(angles.grid[0][0] / angles.best.value)} />
    {#each angles.tilts as t, i (t)}{#each angles.facings as f, j (f)}{#if i}<path d={wedge(i, f)} fill={shade(angles.grid[i][j] / angles.best.value)}><title>{t}° facing {direction(f)}: {whole(angles.grid[i][j])} kWh a year for each kW</title></path>{/if}{/each}{/each}
    {#each [['N', 0, -160], ['E', 169, 6], ['S', 0, 172], ['W', -169, 6]] as [name, x, y] (name)}<text {x} {y} text-anchor="middle">{name}</text>{/each}
    <g transform="translate({top[0]} {top[1]})"><path class="best" d="M0-9 9 0 0 9-9 0Z" /></g>
    <circle class="you" cx={you[0]} cy={you[1]} r="10" />
  </svg>
  <figcaption><span><i class="dot"></i> Yours</span><span><i class="diamond"></i> Best for the year</span></figcaption>
</figure>

<style>
  figure { margin: 0; }
  svg { display: block; width: 100%; max-width: 300px; margin-inline: auto; cursor: crosshair; touch-action: none; }
  path { stroke: var(--panel); stroke-width: 1; }
  text { font-size: 15px; font-weight: 600; fill: var(--soft); }
  .best { fill: #fff; stroke: #03050a; stroke-width: 2.5; }
  .you { fill: var(--red); stroke: #fff; stroke-width: 3; }
  figcaption { display: flex; flex-wrap: wrap; gap: 4px 18px; justify-content: center; font-size: 0.88rem; margin-top: 4px; }
  span { display: inline-flex; align-items: center; gap: 7px; }
  .dot { width: 13px; height: 13px; border-radius: 50%; background: var(--red); border: 2px solid #fff; }
  .diamond { width: 10px; height: 10px; transform: rotate(45deg); background: #fff; }
</style>
