// Regenerates the README images. Needs: npm run build && npm run preview -- --port 4175
import { chromium } from '@playwright/test';
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
for (const [name, width, height, at] of [['estimate', 1280, 760, 0], ['world', 1280, 900, '#world'], ['months', 1280, 620, '.chart'], ['countries', 1280, 620, '.low'], ['ledger', 1280, 900, '.ledger'], ['phone', 390, 1300, 0]]) {
  const p = await b.newPage({ viewport: { width, height } });
  await p.goto('http://localhost:4175');
  await p.evaluate(() => document.fonts.ready);
  if (at) await p.locator(at).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 130));
  await p.screenshot({ path: `docs/${name}.png` });
}
await b.close();
