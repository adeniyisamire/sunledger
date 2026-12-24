<script lang="ts">
  import { answerByClaude, answerByRules, EXAMPLES, type Tool } from './lib/ask';
  let { tools, close, prompt = $bindable('') }: { tools: Tool[]; close: () => void; prompt?: string } = $props();

  interface Turn { q: string; a: string; used: string[]; ai: boolean; state: 'busy' | 'done' | 'failed' }
  let turns = $state<Turn[]>([]), text = $state(''), sample = $state.raw<any>(null), stopper: AbortController | null = null;
  let log: HTMLElement;
  // On a claude.ai page the viewer's own Claude can answer. Elsewhere this stays null.
  (async () => { try { sample = (await (window as any).claude?.use?.('sample')) ?? null; } catch { sample = null; } })();
  const busy = $derived(turns.at(-1)?.state === 'busy');

  $effect(() => { if (prompt) { const q = prompt; prompt = ''; void ask(q); } });

  async function ask(q: string) {
    q = q.trim(); if (!q || busy) return;
    text = '';
    const past = turns.filter((t) => t.state === 'done').map((t) => ({ q: t.q, a: t.a }));
    turns.push({ q, a: '', used: [], ai: !!sample, state: 'busy' });
    const t = turns[turns.length - 1], down = () => requestAnimationFrame(() => log?.scrollTo(0, 1e6));
    down();
    try {
      let r;
      if (sample) {
        stopper = new AbortController();
        try { r = await answerByClaude(sample, q, past, tools, (x) => { t.a = x; down(); }, stopper.signal); }
        catch (e: any) {
          if (stopper.signal.aborted) { t.a ||= 'Stopped.'; t.state = 'done'; return; }
          if (e?.code === 'not_granted') sample = null;
          r = await answerByRules(q, tools);
          if (e?.code === 'rate_limited') r.text = `Claude is busy, so this comes from the built-in rules. ${r.text}`;
        }
      } else r = await answerByRules(q, tools);
      t.a = r.text; t.used = r.used; t.ai = r.ai; t.state = 'done';
    } catch (e) { t.a = e instanceof Error ? e.message : 'That didn’t work. Try again.'; t.ai = false; t.state = 'failed'; }
    down();
  }
</script>

<div class="head"><h2>Ask Sunledger</h2><button class="icon" onclick={close} aria-label="Close the question panel">✕</button></div>
<div class="log" bind:this={log} aria-live="polite">
  {#if !turns.length}
    <p>{sample ? 'Claude reads your question and Sunledger does the maths.' : 'Ask about any country or city.'}</p>
    <ul>{#each EXAMPLES as e (e)}<li><button onclick={() => ask(e)}>{e}</button></li>{/each}</ul>
  {/if}
  {#each turns as t, i (i)}
    <p class="q">{t.q}</p>
    <div class="a">{#if t.a}<p>{t.a}</p>{:else}<p class="wait">Working it out…</p>{/if}
      {#if t.state !== 'busy'}<small>{t.ai ? 'Written by Claude' : 'Answered by built-in rules, not AI'}{t.used.length ? `. Figures: ${t.used.join(', ').toLowerCase()}` : ''}.</small>{/if}</div>
  {/each}
</div>
<form onsubmit={(e) => { e.preventDefault(); void ask(text); }}>
  <textarea rows="2" bind:value={text} aria-label="Your question" placeholder="Which places on Earth use solar?" onkeydown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void ask(text); } }}></textarea>
  {#if busy && sample}<button type="button" onclick={() => stopper?.abort()}>Stop</button>{:else}<button disabled={busy || !text.trim()}>Ask</button>{/if}
</form>
<p class="foot">{sample ? 'Claude can misread a question. Check anything important.' : 'No AI is used on this page. Written rules pick the right calculation.'}</p>

<style>
  .head { display: flex; justify-content: space-between; align-items: center; }
  h2 { margin: 0; }
  .log { flex: 1; overflow-y: auto; min-height: 120px; padding-right: 4px; }
  ul { list-style: none; padding: 0; margin: 12px 0 0; display: grid; gap: 8px; }
  li button { width: 100%; text-align: left; font-weight: 500; background: none; border-color: var(--line); color: var(--white); min-height: 42px; padding: 8px 14px; border-radius: 12px; }
  li button:hover { border-color: var(--blue); background: #5b8def1f; }
  .q { background: #5b8def2e; padding: 9px 14px; border-radius: 14px 14px 4px 14px; margin: 16px 0 10px 36px; }
  .a p { white-space: pre-line; }
  .a small { display: block; margin-top: 6px; }
  .wait { color: var(--soft); }
  form { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: end; margin-top: 12px; }
  textarea { resize: none; margin: 0; }
  .foot { font-size: 0.82rem; color: var(--soft); margin-top: 8px; }
</style>
