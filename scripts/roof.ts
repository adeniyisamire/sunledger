/** Run by .github/workflows/roofs.yml. `check` replies to a new reading. `accept` adds an approved one to src/lib/roofs.json.
 *  The issue text comes from a stranger. It is read from the event file, never placed in a shell command. */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fetchWeather } from '../src/lib/climate';
import { LOSSES, problems, readForm, surprising, type Roof } from '../src/lib/roofs';
import { produce } from '../src/lib/solar';

const FILE = process.env.ROOFS_FILE ?? 'src/lib/roofs.json';
const { issue } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH!, 'utf8'));
const say = (text: string) => { writeFileSync('reply.md', text + '\n'); console.log(text); };
const result = (ok: boolean) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `ok=${ok}\n`); };

const r = readForm(String(issue.body ?? '')), wrong = problems(r);
if (wrong.length) {
  say(`Thank you for sharing. This reading can’t be used yet:\n\n${wrong.map((w) => `- ${w}`).join('\n')}\n\nEdit the first post to fix it, then add a comment to say so.`);
  result(false);
} else {
  const w = await fetchWeather(r), estimate = Math.round(produce(r.lat, w, { kw: r.kw, tilt: r.tilt, facing: r.facing, losses: LOSSES }).annual);
  const share = Math.round((100 * r.kwh) / estimate), roof: Roof = { id: issue.number, ...r, estimate };
  if (process.argv[2] === 'accept') {
    const all: Roof[] = JSON.parse(readFileSync(FILE, 'utf8')).filter((x: Roof) => x.id !== roof.id);
    writeFileSync(FILE, '[\n' + [...all, roof].sort((a, b) => a.id - b.id).map((x) => ' ' + JSON.stringify(x)).join(',\n') + '\n]\n');
    say(`Added. This roof made ${share}% of the estimate, ${estimate.toLocaleString('en')} kWh. It will show on the globe after the website is next published. Thank you.`);
  } else {
    say(`Thank you for sharing. Sunledger’s estimate for this array is ${estimate.toLocaleString('en')} kWh a year, so yours made ${share}% of it.${surprising(roof) ? ' That is far enough from the estimate to need a closer look. Is the size right, and does the output cover the whole year?' : ''}\n\nThe project owner will read this before it is added. (Owner: comment \`/accept\` to add it.)`);
  }
  result(true);
}
