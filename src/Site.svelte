<script lang="ts">
  import { onMount } from 'svelte';
  import checked from './lib/checked.json';
  import type { Place } from './lib/climate';
  import { whole } from './lib/advice';
  import { fridges } from './lib/everyday';
  import { cities, countryName, findPlaces, loadTowns, towns } from './lib/geo';
  import State from './State.svelte';
  import { inUS, PRICE_MONTH, PRICE_SOURCE, states, worth } from './lib/states';
  import { Globe } from './lib/globe';
  import { css, mix } from './lib/scale';
  let { open }: { open: (p: Place | null) => void } = $props();

  const files = (window as any).SUNLEDGER_FILES as Record<string, string> | undefined, file = (n: string) => files?.[n] ?? import.meta.env.BASE_URL + n;
  const publicRepo = import.meta.env.VITE_SHARING === 'on', REPO = 'https://github.com/adeniyisamire/sunledger', MAIL = 'adeniyisamire@gmail.com';
  let query = $state(''), stage: HTMLElement, labels: HTMLElement, noGlobe = $state(false), copied = $state(false);
  let townsReady = $state(towns.length > 0), code = $state('');
  const wake = () => void loadTowns(file('towns.json')).then((ok) => { if (ok) townsReady = true; });
  const chosen = $derived(states.find((s) => s.code === code)), ranked = [...states].sort((a, b) => worth(b) - worth(a)), st = (c: string) => states.find((s) => s.code === c)!, MA = st('MA'), AZ = st('AZ'), total = cities.length + inUS - cities.filter((c) => c.iso === 'US').length;
  const found = $derived((void townsReady, findPlaces(query))), pick = (name: string, iso: string) => cities.find((c) => c.name === name && c.iso === iso)!;
  const heat = (v: number) => (v - 700) / 1300;
  const six = [['phoenix', 'Phoenix', 'US'], ['delhi', 'Delhi', 'IN'], ['lagos', 'Lagos', 'NG'], ['seattle', 'Seattle', 'US'], ['london', 'London', 'GB'], ['chengdu', 'Chengdu', 'CN']].map(([img, n, i]) => ({ img, c: pick(n, i) }));
  const home = pick('Ile-Ife', 'NG'), seattle = pick('Seattle', 'US');
  const gaps = [...checked].sort((a, b) => b.gap - a.gap), close = checked.filter((r) => Math.abs(r.gap) < 7).length, one = (n: string) => checked.find((r) => r.name.startsWith(n))!, sammamish = one('Sammamish');
  const parts = [one('Nairobi'), one('London'), sammamish, one('Berlin')], signed = (g: number) => `${Math.round(g) > 0 ? '+' : ''}${Math.round(g) || 0}%`;
  const near = gaps.filter((r) => Math.abs(r.gap) < 7), far = gaps.filter((r) => Math.abs(r.gap) >= 7);
  const x = (g: number) => ((g + 15) / 30) * 100, short = (n: string) => n.split(',')[0];

  onMount(() => {
    let globe: Globe | null = null;
    const frame = () => (innerWidth > 900 ? globe?.frameIn(innerWidth * 0.46, 0, 40, 40) : globe?.frameIn(0, 0, 0, 0));
    try {
      globe = new Globe(stage, labels, file, { pick: (_a, _o, dot) => open(dot >= 0 ? cities[dot] : null), hover: () => {}, still: true });
      globe.setDots(cities.map((c) => ({ lat: c.lat, lon: c.lon, name: c.name, people: c.people, color: mix(heat(c.perKw)) })));
      globe.showDots(1); globe.setData(() => {}); frame();
      if (import.meta.env.DEV || (window as any).SUNLEDGER_TEST) (window as any).globe = globe;
    } catch { noGlobe = true; }
    addEventListener('resize', frame);
    return () => { removeEventListener('resize', frame); globe?.stop(); };
  });
  async function copy() { try { await navigator.clipboard.writeText(MAIL); copied = true; } catch { copied = false; } }
</script>

<div class="site">
  <a class="skip" href="#cities">Skip to content</a>
  <section class="hero">
    <div class="sky" bind:this={stage} aria-hidden="true"><div class="labels" bind:this={labels}></div>{#if noGlobe}<img class="still" src={file('globe.jpg')} alt="" />{/if}</div>
    <nav aria-label="Main"><a class="name" href="#top"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="#5b8def" stroke-width="2.4" /><path d="M3 16a13 13 0 0 1 26 0z" fill="#ffe14d" /><path d="M3 16h26" stroke="#fff" stroke-width="2.4" /></svg>Sunledger</a>
      <span><a href="#states">States</a><a href="#accuracy">Accuracy</a><a href="#maker">Who made it</a><button onclick={() => open(null)}>Open the globe</button></span></nav>
    <div class="say">
      <h1>What could the sun do for your city?</h1>
      <p>Sunledger is a globe of {whole(total)} places, including small towns in every US state. Type yours to fly there, see its lights from space, and find out what a few solar panels could power.</p>
      <div class="find">
        <input type="search" autocomplete="off" aria-label="Find a city" placeholder="Type a city or US town" bind:value={query} onfocus={wake} onkeydown={(e) => { if (e.key === 'Enter' && found[0]) open(found[0]); }} />
        {#if found.length}<ul>{#each found.slice(0, 5) as p, i (i)}<li><button onclick={() => open(p)}>{p.name}, {p.region && p.region !== p.name ? `${p.region}, ` : ''}{countryName(p.iso)}</button></li>{/each}</ul>{:else if query.trim().length > 2}<p class="none">{townsReady ? 'Nothing listed matches. Try a bigger place nearby.' : 'Looking through smaller towns…'}</p>{/if}
      </div>
      <p class="credit">Made by Samuel Adeniyi</p>
    </div>
    <p class="key">Each point is a city. Yellow ones get the most from solar panels, blue the least.{noGlobe ? ' This is a still picture, because this browser can’t draw the moving globe.' : ''}</p>
  </section>

  <main>
    <section class="cities" id="cities">
      <h2>The same panels make almost twice as much in Phoenix as in Chengdu</h2>
      <p class="lead">Here is how much electricity two or three panels could make in a year, counted in fridges. A full-size fridge uses about 400 kWh a year.</p>
      <ol>{#each six as { img, c } (c.id)}<li><button onclick={() => open(c)}><img src={file(`lights/${img}.jpg`)} alt="City lights around {c.name} at night, from space" width="480" height="480" loading="lazy" /><b>{c.name}</b><strong>{fridges(c.perKw)}</strong><small>{whole(c.perKw)} kWh a year</small><i style:width="{(c.perKw / six[0].c.perKw) * 100}%" style:background={css(heat(c.perKw))}></i></button></li>{/each}</ol>
      <p class="soft">Night pictures: NASA Black Marble, 2016. Each is about 75 miles (120 km) across. Figures are for one kilowatt of panels without shade. Seattle’s own utility says about 1,000 kWh is usual there, so its three fridges may really be two and a half.</p>
    </section>

    <section class="us" id="states">
      <h2>Panels can save more in Massachusetts than in sunny Arizona</h2>
      <p class="lead">Arizona’s panels make {Math.round((AZ.perKw / MA.perKw - 1) * 100)}% more electricity. But homes in Massachusetts pay {MA.cents.toFixed(0)}¢ for each kWh, and homes in Arizona pay {AZ.cents.toFixed(0)}¢. So each kilowatt of panels is worth up to ${whole(worth(MA))} a year in Massachusetts and ${whole(worth(AZ))} in Arizona.</p>
      <label class="pick">See your state <select bind:value={code} onfocus={wake} onchange={wake}><option value="">Choose one</option>{#each states as s (s.code)}<option value={s.code}>{s.name}</option>{/each}</select></label>
      {#if chosen}<div class="state"><h3>{chosen.name}</h3><State state={chosen} {townsReady} open={(p) => open(p)} /></div>{/if}
      <details><summary>Compare every state</summary><table><thead><tr><th>State</th><th>kWh a year from 1 kW</th><th>Home price per kWh</th><th>Worth up to, a year</th></tr></thead><tbody>{#each ranked as s (s.code)}<tr><th>{s.name}</th><td>{whole(s.perKw)}</td><td>{s.cents.toFixed(1)}¢</td><td>${whole(worth(s))}</td></tr>{/each}</tbody></table></details>
      <p class="soft">Worth assumes you use every kWh yourself. Many utilities pay less for what you send back, and this leaves out what panels cost, so treat it as a ceiling. Prices: <a href={PRICE_SOURCE}>US Energy Information Administration</a>, {PRICE_MONTH}, preliminary. One month can be higher or lower than the year.</p>
    </section>

    <section class="how">
      <h2>How it works</h2>
      <div class="steps">
        <div><h3>NASA knows how sunny it is</h3><p>Satellites have watched Earth’s clouds and sunlight for decades. NASA’s POWER project turns that into monthly averages for the whole planet, and Sunledger carries them for 2001 to 2025.</p></div>
        <div><h3>Sunledger follows the sun</h3><p>For each month it traces the sun across the sky and works out how much light would land on panels facing your way.</p></div>
        <div><h3>Then it’s honest about losses</h3><p>Heat, dirt, wiring and weak light all waste some. It takes those off, and tells you which numbers come from satellites and which are estimates.</p></div>
      </div>
      <p class="soft">It also shows how much of each country’s electricity has come from the sun since 2000, from Ember and the Energy Institute through Our World in Data.</p>
    </section>

    <section id="accuracy">
      <h2>Usually close, but high in three cities</h2>
      <p class="lead">I checked it against PVWatts, the US government’s solar calculator, in {checked.length} cities on five continents. In {close} of them the two were within 7%. It reads {Math.round(sammamish.gap)}% high in Sammamish, near Seattle, {Math.round(one('Nairobi').gap)}% high in Nairobi and {Math.round(one('London').gap)}% high in London.</p>
      <div class="gaps" role="img" aria-label="Gap between Sunledger and PVWatts in {checked.length} cities, from {gaps.at(-1)!.gap}% in {short(gaps.at(-1)!.name)} to +{gaps[0].gap}% in {short(gaps[0].name)}. The table below lists them all.">
        <span class="band"></span><span class="zero"></span>
        {#each near as r, i (r.name)}<i style:left="{x(r.gap)}%" style:top="{16 + (i % 4) * 17}px"></i>{/each}
        {#each far as r, i (r.name)}<i class="far" style:left="{x(r.gap)}%" style:top="{92 + i * 21}px"></i><b style:right="calc({100 - x(r.gap)}% + 14px)" style:top="{88 + i * 21}px">{short(r.name)}, {signed(r.gap)}</b>{/each}
        <em style:left="{x(-15)}%">15% lower</em><em style:left="{x(0)}%">Same as PVWatts</em><em style:left="{x(15)}%">15% higher</em>
      </div>
      <details><summary>See all {checked.length} cities</summary><table><thead><tr><th>City</th><th>Sunledger</th><th>PVWatts</th><th>Gap</th><th>Gap in sunlight alone</th></tr></thead><tbody>{#each gaps as r (r.name)}<tr><th>{r.name}</th><td>{whole(r.ours)}</td><td>{whole(r.pvwatts)}</td><td>{r.gap > 0 ? '+' : ''}{r.gap}%</td><td>{r.sunGap > 0 ? '+' : ''}{r.sunGap}%</td></tr>{/each}</tbody></table><p class="soft">kWh a year from 1 kW at 30° facing the equator, with 14% losses. Sunlight alone is what reaches flat ground.</p></details>
      <div class="why">
        <div><h3>Where the gap comes from</h3><p>An estimate has two parts: how much sunlight arrives, and what the panels do with it. So I compared the sunlight by itself, on flat ground, before any panel is involved.</p><p>In Nairobi and London, most of the gap is already there. Near Seattle it’s only about half, so something in my own model may be adding the rest.</p><p class="soft">The years don’t match exactly. NASA’s sunlight is an average of 2001 to 2025, and PVWatts builds one typical year. Both are worked out from satellites, so neither proves the other wrong.</p></div>
        <table><thead><tr><th>City</th><th>Sunlight alone</th><th>Finished estimate</th></tr></thead><tbody>{#each parts as r (r.name)}<tr><th>{short(r.name)}</th><td>{signed(r.sunGap)}</td><td>{signed(r.gap)}</td></tr>{/each}</tbody></table>
      </div>
      <div class="two">
        <div><h3>What it can’t tell you</h3><p>It can’t see trees, chimneys or mountains. NASA’s sunlight is averaged over an area about 60 miles (100 km) wide, so neighboring towns share one figure. Treat every result as a first estimate, not a quote.</p></div>
        <div><h3>What it still needs</h3><p>Real roofs. Agreeing with another calculator isn’t proof. If you have panels and know what they made last year, the Roofs tab will check them. I need 20 before I’ll say how accurate it is.</p></div>
      </div>
    </section>

    <section id="maker" class="maker">
      <div>
        <h2>I’m Samuel Adeniyi</h2>
        <p>I’m a high school student.</p>
        <p>My grandparents live in Ile-Ife, Nigeria, where many families rely on candles, lamps and generators. With my parents’ support I designed and installed small solar systems there, starting with my grandparents’ home. The project has reached more than 100 people, including at a community center, and a neighboring school went solar after seeing it. I raise about $1,000 a year and go back to look after the systems.</p>
        <p>I’m also electrical lead for a robotics team, and I started a free engineering camp for 6th to 8th graders.</p>
      </div>
      <button class="ife" onclick={() => open(home)}><b>Ile-Ife, Nigeria</b><strong>{whole(home.perKw)}</strong><span>kWh a year from each kilowatt of panels. That’s {Math.round((home.perKw / seattle.perKw) * 100 - 100)}% more than in Seattle.</span><u>See Ile-Ife on the globe</u></button>
    </section>

    <section class="ask" id="help">
      <h2>How I hope it can help</h2>
      <div class="steps">
        <div><h3>Families thinking about solar</h3><p>A free first answer to “what would panels make here?”, in any country.</p></div>
        <div><h3>Teachers and students</h3><p>A way to explore NASA’s sunlight record city by city, without writing any code.</p></div>
        <div><h3>People who work on Earth data</h3><p>With enough shared readings, anyone could see how satellite estimates compare with real roofs. Nobody’s exact address is ever shown.</p></div>
      </div>
      <h3 class="tell">If you know solar, maps or Earth data, please tell me what to fix</h3>
      <ul>
        <li>Why might NASA’s sunlight sit above PVWatts’ in Nairobi and London, but match it in Berlin?</li>
        <li>Is there a better way to use NASA POWER’s data for a single city?</li>
        <li>What would make it useful in your work, or in a classroom?</li>
      </ul>
      <h3 class="tell">And if I can help you, please ask</h3>
      <p>If you need someone to watch the sky, test a tool or explain your data to other students, I’d be glad to.</p>
      <p>Write to <a href="mailto:{MAIL}?subject=Sunledger">{MAIL}</a>. <button class="ghost" onclick={copy}>{copied ? 'Copied' : 'Copy address'}</button></p>
      <p class="row"><button onclick={() => open(null)}>Open the globe</button>{#if publicRepo}<a class="btn" href={REPO}>Read the code</a><a class="btn" href="{REPO}/blob/main/METHOD.md">Read the method</a>{/if}</p>
    </section>
  </main>

  <footer><p>Made by Samuel Adeniyi. The code was written with Claude, an AI made by Anthropic.</p><p>An independent student project, not a NASA or Google product. NASA’s POWER team answered Samuel’s questions about why some cities read high. Sunlight and pictures: NASA POWER, Blue Marble, Black Marble and GIBS. Cities: GeoNames. Borders: Natural Earth. State electricity prices: US Energy Information Administration.</p></footer>
</div>

<style>
  .site { overflow-x: clip; }
  .skip { position: absolute; left: -999px; z-index: 9; background: var(--yellow); color: #1c1400; padding: 10px 18px; border-radius: 0 0 10px 0; } .skip:focus { left: 0; }
  nav { position: relative; z-index: 2; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px clamp(16px, 4vw, 56px); }
  nav span { display: flex; align-items: center; gap: 24px; } nav span a { color: var(--white); text-decoration: none; font-weight: 500; } nav span a:hover { text-decoration: underline; }
  .hero { position: relative; min-height: min(100dvh, 940px); display: flex; flex-direction: column; }
  .sky { position: absolute; inset: 0; } .sky :global(canvas) { position: absolute; inset: 0; }
  .sky .still { position: absolute; right: 1%; left: auto; top: 50%; transform: translateY(-50%); width: min(52%, 740px); opacity: 1; margin: 0; }
  .say { position: relative; z-index: 1; width: min(560px, 100%); margin: auto 0; padding: 24px clamp(16px, 4vw, 56px); box-sizing: content-box; }
  h1 { font: 650 clamp(2.6rem, 5.4vw, 4.6rem) / 1.02 var(--head); letter-spacing: -0.04em; text-wrap: balance; }
  .say > p { font-size: 1.15rem; margin-top: 20px; max-width: 46ch; } .say .credit { font-size: 1rem; color: var(--pale); }
  .find { position: relative; margin-top: 26px; max-width: 460px; } .find input { min-height: 58px; border-radius: 999px; padding-inline: 24px; font-size: 1.1rem; border: 2px solid var(--yellow); background: #03050ae6; margin: 0; }
  .find ul { position: absolute; z-index: 3; inset: calc(100% + 6px) 0 auto; background: var(--panel); border: 1px solid var(--line); border-radius: 16px; list-style: none; padding: 6px; } .find li button { width: 100%; text-align: left; background: none; border: 0; color: var(--white); border-radius: 10px; font-weight: 500; } .find li button:hover, .find li button:focus-visible { background: #5b8def33; }
  .none { margin-top: 8px; }
  .key { position: relative; z-index: 1; padding: 0 clamp(16px, 4vw, 56px) 22px; color: var(--soft); font-size: 0.92rem; }
  main > section { padding: clamp(56px, 8vw, 104px) clamp(16px, 4vw, 56px); max-width: 1280px; margin-inline: auto; }
  h2 { font: 650 clamp(1.8rem, 3.4vw, 2.7rem) / 1.1 var(--head); letter-spacing: -0.03em; margin: 0; max-width: 22ch; text-wrap: balance; } h3 { font-size: 1.2rem; margin: 0 0 8px; }
  .lead { font-size: 1.12rem; max-width: 62ch; margin-top: 16px; } p { max-width: 68ch; }
  .cities ol { list-style: none; padding: 0; margin: 34px 0 14px; display: grid; grid-template-columns: repeat(6, 1fr); gap: 18px; }
  .cities li button { display: grid; justify-items: start; width: 100%; background: none; border: 0; border-radius: 12px; padding: 0; color: var(--white); text-align: left; } .cities li button:hover img { outline: 2px solid var(--yellow); }
  .cities img { width: 100%; height: auto; aspect-ratio: 1; border-radius: 12px; background: #0b1020; margin-bottom: 12px; } .cities b { font: 600 1.05rem var(--head); }   .cities strong { font: 650 1.7rem/1.15 var(--head); letter-spacing: -0.03em; } .cities i { height: 8px; border-radius: 0 4px 4px 0; margin-top: 10px; }
  .pick { max-width: 340px; margin: 26px 0 0; font-size: 1rem; } .state { margin-top: 28px; max-width: 900px; } .state h3 { font: 650 1.6rem var(--head); } .us details { max-width: 760px; margin-block: 18px; }
  .how { max-width: none !important; background: #0a1430; } .how > * { max-width: 1168px; margin-inline: auto; } .how h2 { max-width: 1168px; }
  .steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 40px; margin-block: 30px 26px; }
  .gaps { position: relative; height: 162px; margin: 34px 0 46px; border-bottom: 1px solid var(--soft); } .gaps > * { position: absolute; }
  .band { inset: 0 auto 0 26.667%; width: 46.667%; background: #5b8def26; } .zero { inset: 0 auto 76px 50%; border-left: 2px solid var(--white); }
  .gaps i { width: 13px; height: 13px; margin-left: -6.5px; border-radius: 50%; background: var(--blue); } .gaps i.far { background: var(--yellow); }
  .gaps b { white-space: nowrap; font-size: 0.92rem; line-height: 21px; } .gaps em { top: 100%; padding-top: 8px; font-style: normal; font-size: 0.88rem; color: var(--soft); white-space: nowrap; transform: translateX(-50%); } .gaps em:first-of-type { transform: none; } .gaps em:last-of-type { transform: translateX(-100%); }
  .why { display: grid; grid-template-columns: 1.3fr 1fr; gap: 40px; margin-top: 44px; align-items: start; } .why p + p { margin-top: 12px; } .why table { margin: 0; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 34px; } details { max-width: 640px; }
  .maker { display: grid; grid-template-columns: 1.4fr 1fr; gap: clamp(28px, 5vw, 72px); align-items: center; } .maker p { font-size: 1.08rem; margin-top: 16px; }
  .ife { display: grid; justify-items: start; gap: 4px; text-align: left; border-radius: 24px; padding: clamp(24px, 3vw, 38px); background: var(--yellow); border: 0; color: #1c1400; font-weight: 500; font-size: 1.05rem; line-height: 1.4; } .ife:hover { background: #ffdc72; } .ife b { font: 600 1.2rem var(--head); } .ife strong { font: 650 clamp(3.4rem, 7vw, 5.4rem) / 1 var(--head); letter-spacing: -0.05em; } .ife u { margin-top: 14px; font-weight: 600; }
  .tell { font-size: 1.35rem; max-width: 32ch; margin-top: 44px; } .ask ul { padding-left: 1.2em; margin: 14px 0 22px; display: grid; gap: 10px; font-size: 1.1rem; max-width: 66ch; } .ask .ghost { min-height: 36px; padding: 4px 14px; margin-left: 6px; font-size: 0.9rem; }
  .btn { display: inline-flex; align-items: center; min-height: 42px; padding: 8px 18px; border-radius: 999px; border: 1px solid #4a5b80; color: var(--white); text-decoration: none; font-weight: 600; } .btn:hover { border-color: var(--pale); }
  footer { border-top: 1px solid var(--line); padding: 28px clamp(16px, 4vw, 56px) 40px; color: var(--soft); font-size: 0.92rem; } footer p { max-width: 90ch; }
  @media (max-width: 900px) {
    .hero { min-height: 0; } .sky { position: relative; order: 2; inset: auto; height: 96vw; max-height: 560px; } .say { margin: 0; width: auto; box-sizing: border-box; padding-top: 18px; } .key { order: 3; }
    nav span a { display: none; }
    .cities ol { grid-template-columns: repeat(3, 1fr); } .steps, .two, .maker, .why { grid-template-columns: 1fr; gap: 26px; } .sky .still { width: min(96%, 540px); left: 0; right: 0; margin-inline: auto; }
  }
  @media (max-width: 560px) { .cities ol { grid-template-columns: repeat(2, 1fr); } }
</style>
