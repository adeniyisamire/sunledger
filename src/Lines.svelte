<script lang="ts">
  import type { Country } from './lib/geo';
  let { rows }: { rows: { c: Country; color: string }[] } = $props();
  let wide = $state(700), at = $state<number | null>(null);
  const SHORT: Record<string, string> = { US: 'US', GB: 'UK', AE: 'UAE' };
  const H = 230, L = 36, R = 92, T = 14, B = 28;
  const last = $derived(Math.max(...rows.map((r) => r.c.year), 2024));
  const top = $derived.by(() => { const m = Math.max(...rows.flatMap((r) => r.c.history.map((v) => v ?? 0)), 1); const s = [1, 2, 5, 10, 20, 25].find((k) => m / k <= 5) ?? 50; return { s, max: Math.ceil(m / s) * s }; });
  const x = $derived((y: number) => L + ((y - 2000) / (last - 2000)) * (wide - L - R)), y = $derived((v: number) => H - B - (v / top.max) * (H - B - T));
  const line = (h: (number | null)[]) => { let d = ''; h.forEach((v, i) => { if (v !== null) d += `${i && h[i - 1] !== null ? 'L' : 'M'}${x(2000 + i).toFixed(1)} ${y(v).toFixed(1)}`; }); return d; };
  const ends = $derived.by(() => {
    const e = rows.map((r) => ({ ...r, y: y(r.c.share) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < e.length; i++) e[i].y = Math.max(e[i].y, e[i - 1].y + 19);
    const over = (e.at(-1)?.y ?? 0) - (H - B); if (over > 0) for (const k of e) k.y -= over;
    return e;
  });
  const move = (e: PointerEvent) => { const b = (e.currentTarget as Element).getBoundingClientRect(); const yr = Math.round(2000 + ((e.clientX - b.left - L) / (wide - L - R)) * (last - 2000)); at = yr >= 2000 && yr <= last ? yr : null; };
</script>

<div class="box" bind:clientWidth={wide}>
  <svg width={wide} height={H} role="img" aria-label="Solar’s share of electricity since 2000 for {rows.map((r) => `${r.c.name}, now ${r.c.share.toFixed(1)}%`).join('; ')}" onpointermove={move} onpointerleave={() => (at = null)}>
    {#each Array.from({ length: top.max / top.s + 1 }, (_, i) => i * top.s) as v (v)}<path d="M{L} {y(v)}H{wide - R}" stroke="#1d2840" /><text x={L - 7} y={y(v) + 5} text-anchor="end">{v}%</text>{/each}
    {#each [2000, 2010, 2020] as t (t)}<text x={x(t)} y={H - 7} text-anchor="middle">{t}</text>{/each}
    {#if at !== null}<path d="M{x(at)} {T}V{H - B}" stroke="#f4f7ff" />{/if}
    {#each rows as r (r.c.iso)}<path d={line(r.c.history)} fill="none" stroke={r.color} stroke-width="2.5" stroke-linejoin="round" />
      <circle cx={x(r.c.year)} cy={y(r.c.share)} r="5" fill={r.color} stroke="#0a1120" stroke-width="2" />
      {#if at !== null && r.c.history[at - 2000] != null}<circle cx={x(at)} cy={y(r.c.history[at - 2000]!)} r="5" fill={r.color} stroke="#0a1120" stroke-width="2" />{/if}{/each}
    {#each ends as e (e.c.iso)}<text class="end" x={wide - R + 12} y={e.y + 5}>{SHORT[e.c.iso] ?? (e.c.name.length > 11 ? e.c.name.slice(0, 10) + '…' : e.c.name)}</text>{/each}
  </svg>
  <p aria-hidden="true">{#if at !== null}<b>{at}</b> {#each rows as r (r.c.iso)}<span><i style:background={r.color}></i>{r.c.name} {r.c.history[at - 2000]?.toFixed(1) ?? 'no data'}{r.c.history[at - 2000] != null ? '%' : ''}</span>{/each}{:else}{#each rows as r (r.c.iso)}<span><i style:background={r.color}></i>{r.c.name}</span>{/each}{/if}</p>
</div>

<style>
  .box { min-width: 0; overflow: hidden; }
  svg { display: block; }
  text { font-size: 13px; fill: #a3aec2; } .end { font-size: 14px; font-weight: 600; fill: #f4f7ff; }
  p { margin: 4px 0 0; display: flex; flex-wrap: wrap; gap: 2px 18px; min-height: 1.6em; font-size: 0.95rem; }
  span { display: inline-flex; gap: 7px; align-items: center; } i { width: 16px; height: 4px; }
</style>
