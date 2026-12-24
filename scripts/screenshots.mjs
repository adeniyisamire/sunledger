// Regenerates the README images. Needs: npm run build && npm run preview -- --port 4175
import { chromium } from '@playwright/test';
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const shots = [
  ['globe', 1440, 860, async (p) => { await p.getByLabel('Your question').fill('Which places on Earth use solar the most?'); await p.keyboard.press('Enter'); await p.evaluate(() => globe.fly(24, 22, 1)); }],
  ['sunlight', 1440, 860, async (p) => { await p.getByRole('button', { name: 'Clear-sky sun' }).click(); await p.getByRole('slider', { name: 'Month' }).fill('5'); await p.evaluate(() => globe.fly(28, -100, 0.95)); }],
  ['satellite', 1440, 860, async (p) => { await p.getByRole('button', { name: 'Satellite' }).click(); await p.evaluate(() => { globe.setTime(new Date('2026-12-23T16:00:00Z')); globe.fly(24, -35, 1); }); await p.getByRole('button', { name: 'Countries', exact: true }).click(); }],
  ['phone', 390, 1500, async () => {}],
];
for (const [name, width, height, act] of shots) {
  const p = await b.newPage({ viewport: { width, height } });
  // Opens on the bundled Greensboro record, so the figures shown are real and need no connection.
  await p.addInitScript(() => { window.SUNLEDGER_TEST = true; window.claude = { use: async () => null }; });
  await p.goto('http://localhost:4175'); await p.waitForTimeout(1500); await act(p); await p.waitForTimeout(4500);
  await p.screenshot({ path: `docs/${name}.png` });
}
await b.close();
