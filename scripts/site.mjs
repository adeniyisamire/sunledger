/** Puts the public website together in pages/: the front page from site/, and the built app at pages/globe/.
 *  Run after `npm run build`. The accuracy figures come from validation/, so the page can't drift from the check. */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const here = (p) => new URL('../' + p, import.meta.url);
const theirs = JSON.parse(readFileSync(here('validation/pvwatts.json'), 'utf8')), ours = JSON.parse(readFileSync(here('validation/sunledger.json'), 'utf8'));
const rows = Object.entries(theirs).filter(([c]) => ours[c]).map(([city, t]) => ({ city, ours: ours[city], theirs: t.made, gap: Math.round((ours[city] / t.made - 1) * 100) + 0 }));
const LOW = -10, HIGH = 15, x = (g) => (((g - LOW) / (HIGH - LOW)) * 100).toFixed(2), sign = (g) => (g > 0 ? `+${g}` : `${g}`.replace('-', '−')) + '%';
if (rows.some((r) => r.gap < LOW || r.gap > HIGH)) throw new Error('A gap falls outside the chart. Widen it.');
const seen = {}, NAMED = { 'Skyline HS, Sammamish': 'Skyline<br>High School', London: 'London' };
const dots = rows.map((r) => { const n = (seen[r.gap] = (seen[r.gap] ?? 0) + 1) - 1, far = Math.abs(r.gap) > 7;
  return `<b${far ? ' class="far"' : ''} title="${r.city}: ${sign(r.gap)}" style="left:${x(r.gap)}%;bottom:${10 + n * 25}px"></b>${NAMED[r.city] ? `<span style="left:${x(r.gap)}%;bottom:${(r.city === 'London' ? 36 : 84) + n * 25}px">${NAMED[r.city]}<br>${sign(r.gap)}</span>` : ''}`; }).join('');
const chart = `<div class="plot" role="img" aria-label="${rows.length} cities by how far Sunledger is from PVWatts. ${rows.filter((r) => Math.abs(r.gap) <= 7).length} are within 7%. ${rows.filter((r) => Math.abs(r.gap) > 7).map((r) => `${r.city} is ${sign(r.gap)}`).join(', ')}."><i style="left:${x(0)}%"></i>${dots}</div><div class="scale" aria-hidden="true"><span style="left:${x(-5)}%">5% lower</span><span style="left:${x(0)}%">Same</span><span style="left:${x(5)}%">5% higher</span><span style="left:${x(10)}%">10%</span></div>`;
const table = rows.map((r) => `<tr><td>${r.city.replace('HS', 'High School')}</td><td>${r.ours.toLocaleString('en-US')}</td><td>${r.theirs.toLocaleString('en-US')}</td><td>${sign(r.gap)}</td></tr>`).join('');
const { arc } = JSON.parse(readFileSync(here('site/arc.json'), 'utf8')), [a, z] = [arc[0], arc.at(-1)];
const line = `<svg viewBox="0 0 1000 1000" aria-hidden="true"><path pathLength="1" d="M${arc.map((p) => p.join(' ')).join('L')}"/><circle cx="${a[0]}" cy="${a[1]}" r="9"/><circle cx="${z[0]}" cy="${z[1]}" r="9"/></svg>`;
rmSync(here('pages'), { recursive: true, force: true }); mkdirSync(here('pages/fonts'), { recursive: true });
cpSync(here('site/img'), here('pages/img'), { recursive: true }); cpSync(here('site/style.css'), here('pages/style.css')); cpSync(here('public/icon.svg'), here('pages/icon.svg'));
cpSync(here('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'), here('pages/fonts/inter.woff2')); cpSync(here('node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2'), here('pages/fonts/grotesk.woff2'));
let page = readFileSync(here('site/index.html'), 'utf8').replace('<!--line-->', line).replace('<!--chart-->', chart).replace('<!--rows-->', table).replaceAll('{{cities}}', rows.length).replaceAll('{{near}}', rows.filter((r) => Math.abs(r.gap) <= 7).length);
// A copy hosted elsewhere can point at another address for the globe: GLOBE=https://… node scripts/site.mjs
if (process.env.GLOBE) page = page.replaceAll('./globe/', process.env.GLOBE);
writeFileSync(here('pages/index.html'), page);
if (!process.env.GLOBE) cpSync(here('dist'), here('pages/globe'), { recursive: true });
console.log(`pages/ is ready: ${rows.length} cities in the chart`);
