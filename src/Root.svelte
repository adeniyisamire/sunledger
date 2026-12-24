<script lang="ts">
  import { onMount } from 'svelte';
  import App from './App.svelte';
  import Site from './Site.svelte';
  import type { Place } from './lib/climate';

  // Two views in one page, so the same files work on any host: the website, and the globe at #globe.
  let view = $state(location.hash === '#globe' ? 'globe' : 'site'), start = $state.raw<Place | null>(null);
  onMount(() => {
    const read = () => { const v = location.hash === '#globe' ? 'globe' : 'site'; if (v !== view) { view = v; scrollTo(0, 0); } };
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  });
  function open(p: Place | null) { start = p; view = 'globe'; location.hash = 'globe'; scrollTo(0, 0); }
</script>

{#if view === 'globe'}<App {start} />{:else}<Site {open} />{/if}
