<script lang="ts">
  import { direction, whole } from './lib/advice';
  import type { Angles } from './lib/solar';
  let { angles, tilt = $bindable(), facing = $bindable() }: { angles: Angles; tilt: number; facing: number } = $props();

  // Compass seen from above. The centre is a flat panel, the rim a wall.
  const R = 150, ring = R / 9.5;
  const STEPS = ['#fff3e6', '#ffdcb8', '#ffbd80', '#fb9650', '#ec6a28', '#c64a10', '#933308'];
  const shade = (share: number) => STEPS[Math.max(0, Math.min(6, Math.floor((share - 0.3) / 0.1)))];
  const point = (t: number, f: number, r = t / 90) => { const a = ((f - 90) * Math.PI) / 180; return [Math.cos(a) * r * (R - ring / 2), Math.sin(a) * r * (R - ring / 2)]; };
  const wedge = (i: number, f: number) => {
    if (i === 0) return '';
    const r0 = (i - 0.5) * ring, r1 = (i + 0.5) * ring, a0 = ((f - 97.5) * Math.PI) / 180, a1 = ((f - 82.5) * Math.PI) / 180;
    const p = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
    return `M${p(r0, a0)}L${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
  };
  let svg: SVGSVGElement;
  const pick = (e: PointerEvent) => {
    const b = svg.getBoundingClientRect(), k = 400 / b.width, x = (e.clientX - b.left) * k - 200, y = (e.clientY - b.top) * k - 200;
    tilt = Math.min(90, Math.round(((Math.hypot(x, y) / (R - ring / 2)) * 90) / 5) * 5);
    if (tilt > 0) facing = (Math.round((((Math.atan2(y, x) * 180) / Math.PI + 450) % 360) / 5) * 5) % 360;
  };
  const you = $derived(point(tilt, facing)), top = $derived(point(angles.best.tilt, angles.best.facing));
</script>

<figure>
  <svg bind:this={svg} viewBox="-200 -200 400 400" aria-hidden="true" onpointerdown={(e) => { svg.setPointerCapture(e.pointerId); pick(e); }} onpointermove={(e) => { if (e.buttons) pick(e); }}>
    <circle r={ring / 2} fill={shade(angles.grid[0][0] / angles.best.value)} />
    {#each angles.tilts as t, i (t)}{#each angles.facings as f, j (f)}{#if i}<path d={wedge(i, f)} fill={shade(angles.grid[i][j] / angles.best.value)}><title>{t}° facing {direction(f)}: {whole(angles.grid[i][j])} kWh a year for each kW</title></path>{/if}{/each}{/each}
    {#each [['North', 0, -172], ['East', 178, 5], ['South', 0, 184], ['West', -178, 5]] as [name, x, y] (name)}<text {x} {y} text-anchor="middle">{name}</text>{/each}
    <g transform="translate({top[0]} {top[1]})"><path d="M0-9 9 0 0 9-9 0Z" fill="#fff" stroke="#12263f" stroke-width="2.5" /></g>
    <circle cx={you[0]} cy={you[1]} r="10" fill="#12263f" stroke="#fff" stroke-width="3" />
  </svg>
  <figcaption>
    <span><i class="dot"></i> Your array</span><span><i class="diamond"></i> Best yearly direction</span>
    <span class="ramp">{#each STEPS as c, i (c)}<i style:background={c} title="{30 + i * 10}% of the best or more"></i>{/each} 30% to 100% of the best</span>
  </figcaption>
</figure>

<style>
  figure { margin: 0; }
  svg { display: block; width: 100%; max-width: 440px; margin-inline: auto; cursor: crosshair; touch-action: none; }
  path { stroke: #fff; stroke-width: 0.8; }
  text { font-size: 15px; font-weight: 600; fill: var(--ink); }
  figcaption { display: flex; flex-wrap: wrap; gap: 4px 20px; justify-content: center; font-size: 0.9rem; }
  span { display: inline-flex; align-items: center; gap: 7px; }
  .dot { width: 13px; height: 13px; border-radius: 50%; background: var(--ink); }
  .diamond { width: 11px; height: 11px; transform: rotate(45deg); background: #fff; border: 2px solid var(--ink); }
  .ramp { gap: 0; } .ramp i { width: 17px; height: 11px; } .ramp i:last-of-type { margin-right: 7px; }
</style>
