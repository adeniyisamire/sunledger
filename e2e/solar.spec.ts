import { expect, test, type Page } from '@playwright/test';

const big = async (page: Page) => Number((await page.locator('.big strong').textContent())!.replace(/,/g, ''));
const tab = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
/** Opens the globe with every outside request stopped and noted. */
const open = async (page: Page) => {
  const errors: string[] = [], sent: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https:/, (r) => { sent.push(r.request().url()); return r.abort(); });
  await page.addInitScript(() => ((window as any).SUNLEDGER_TEST = true));
  await page.goto('/#globe');
  await expect(page.locator('.body h1')).toHaveText('Seattle');
  return { errors, sent };
};

test('the website leads to a city on the globe and back', async ({ page }) => {
  await page.route(/^https:/, (r) => r.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What could the sun do for your city?');
  await expect(page.locator('.hero')).toContainText('Made by Samuel Adeniyi');
  await page.getByLabel('Find a city').fill('ile-if');
  await page.getByRole('button', { name: /Ile-Ife, Osun State, Nigeria/ }).click();
  await expect(page.locator('.body h1')).toHaveText('Ile-Ife');
  await expect(page).toHaveURL(/#globe$/);
  await page.getByRole('link', { name: 'Sunledger, home' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What could the sun do for your city?');
  await page.getByRole('button', { name: /^City lights around Phoenix/ }).click();
  await expect(page.locator('.body h1')).toHaveText('Phoenix');
});

test('every city has its own facts, and searching flies down to it', async ({ page }) => {
  const { sent, errors } = await open(page);
  const from = await page.evaluate(() => (window as any).globe.camera.position.length());
  await page.getByLabel('City, or latitude').fill('lagos'); await page.keyboard.press('Enter');
  await expect(page.locator('.body h1')).toHaveText('Lagos');
  await expect(page.locator('.body')).toContainText('15,388,000');
  await expect(page.locator('.body')).toContainText('Local time');
  await expect.poll(() => page.evaluate(() => (window as any).globe.camera.position.length()), { timeout: 15000 }).toBeLessThan(1.35);
  expect(from).toBeGreaterThan(2);
  await expect(page.locator('.town').first()).toBeVisible();
  // The pin must sit on its place.
  const off = await page.evaluate(() => { const g = (window as any).globe, p = g.pins[0], v = p.at.clone().project(g.camera), b = p.el.getBoundingClientRect(), s = g.box.getBoundingClientRect(); return Math.hypot(b.x - s.x - ((v.x + 1) / 2) * s.width, b.y - s.y - ((1 - v.y) / 2) * s.height); });
  expect(off).toBeLessThan(2);
  const lagos = await big(page);
  await page.getByRole('button', { name: /(km|miles)$/ }).first().click();
  await expect(page.locator('.body h1')).not.toHaveText('Lagos');
  await page.getByLabel('City, or latitude').fill('calama'); await page.keyboard.press('Enter');
  await expect(page.locator('.body h1')).toHaveText('Calama');
  expect(await big(page)).toBeGreaterThan(lagos * 1.5);
  expect(sent.every((u) => u.startsWith('https://gibs.earthdata.nasa.gov/')), 'only pictures are asked for').toBe(true);
  expect(errors).toEqual([]);
});

test('starts in Seattle and draws a globe', async ({ page }) => {
  const { errors } = await open(page);
  await expect(page.locator('header')).toContainText('Made by Samuel Adeniyi');
  await expect(page.locator('.stage canvas')).toBeVisible();
  // The picture must hold real colour, not a blank or black square.
  const shot = await page.locator('.stage').screenshot();
  expect(shot.length).toBeGreaterThan(150_000);
  expect(errors).toEqual([]);
});

test('looks up a city and turns the array to face the equator', async ({ page }) => {
  await open(page);
  await page.getByLabel('City, or latitude').fill('johannes');
  await page.getByRole('button', { name: /Johannesburg/ }).click();
  await expect(page.locator('.body h1')).toHaveText('Johannesburg');
  await tab(page, 'Panels');
  await expect(page.getByLabel('Compass bearing')).toHaveValue('0');
  await page.getByRole('button', { name: 'Savings', exact: true }).click();
  await expect(page.locator('.ledger')).toContainText('the average grid in South Africa');
});

test('answers the question from the video and says no AI was used', async ({ page }) => {
  await open(page);
  await page.getByLabel('Your question').fill('Tell me all the places in the earth that uses solar.');
  await page.keyboard.press('Enter');
  await expect(page.locator('.a')).toContainText('countries and territories make some electricity from the sun');
  await expect(page.locator('.a small')).toContainText('not AI');
  await expect(page.locator('.pin')).toHaveCount(11);
  await page.getByRole('button', { name: 'Show every country' }).click();
  await expect(page.locator('.pin')).toHaveCount(1);
  await page.getByLabel('Your question').fill('What are the best cities for solar panels?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.a').last()).toContainText('Best for panels');
  await expect(page.locator('.pin')).toHaveCount(9);
});

test('uses Claude where the page offers it, with Sunledger’s own tools', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).claude = { use: async (n: string) => n !== 'sample' ? null : async (_m: any, o: any) => {
      const r = await o.tools.find((t: any) => t.name === 'estimate_solar').execute({ place: 'Phoenix', kw: 6 });
      o.onText({ text: 'Working' }); return { text: `About ${r.kwh_per_year} kWh.` };
    } };
  });
  await open(page);
  await expect(page.getByText('Claude reads your question')).toBeVisible();
  await page.getByLabel('Your question').fill('6 kW in Phoenix?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.locator('.a small')).toContainText('Written by Claude');
  const said = Number((await page.locator('.a p').textContent())!.match(/\d+/)![0]);
  expect(said).toBe(await big(page));
  await expect(page.locator('.status')).toContainText('Phoenix');
});

test('says so when the record is missing, and checks a typed figure', async ({ page }) => {
  await page.route(/nasa\.png/, (r) => r.abort());
  await page.goto('/#globe');
  await tab(page, 'Panels');
  await expect(page.getByRole('alert')).toContainText('still for Greensboro');
  await page.getByLabel('Sunlight, in kWh').fill('8.9');
  await page.getByRole('button', { name: 'Use this number' }).click();
  await expect(page.getByRole('alert')).toContainText('can’t be right there');
  await page.getByLabel('Sunlight, in kWh').fill('3.4');
  await page.getByRole('button', { name: 'Use this number' }).click();
  await page.getByRole('button', { name: 'Savings', exact: true }).click();
  await expect(page.locator('.ledger tr').first()).toContainText('Entered');
});

test('sizes panels in everyday terms, and switches units', async ({ page }) => {
  await open(page);
  await expect(page.locator('.verdict')).toHaveText('Less sun for panels than most cities');
  await expect(page.locator('.body')).toContainText('fridges use');
  await expect(page.locator('.body')).toContainText('°F');
  await page.getByRole('button', { name: 'Show °C and kilometers' }).click();
  await expect(page.locator('.body')).toContainText('°C');
  await page.getByRole('button', { name: 'Try panels on a roof here' }).click();
  const before = await big(page);
  await page.getByLabel('How many panels?').fill('24');
  await expect.poll(() => big(page)).toBeGreaterThan(before * 1.98);
  await page.getByLabel('Which way do they face?').selectOption({ label: 'North' });
  await expect.poll(() => big(page)).toBeLessThan(before * 1.7);
  await page.getByLabel('How steep is the roof?').selectOption({ label: 'Flat (0°)' });
  await expect(page.locator('.body')).toContainText('24 panels facing north, lying flat');
  await page.getByText('Exact settings').click();
  await expect(page.getByLabel('Size, kW')).toHaveValue('9.6');
});

test('plays the timeline and changes layers', async ({ page }) => {
  await open(page);
  await tab(page, 'Solar share');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('output')).toHaveText(/^20(0[2-9]|1\d|2\d)$/, { timeout: 8000 });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Sunlight', exact: true }).click();
  await page.getByRole('slider', { name: 'Month' }).fill('5');
  await expect(page.locator('output')).toHaveText('Jun');
  await page.getByRole('button', { name: 'Satellite' }).click();
  await expect(page.getByText('Day and night as they are right now')).toBeVisible();
});

test('clicking the globe names the country under the pointer', async ({ page }) => {
  await open(page);
  await tab(page, 'Solar share');
  await page.evaluate(() => (window as any).globe.fly(-14, -52, 0.8));
  await page.waitForTimeout(3000);
  const b = (await page.locator('.stage').boundingBox())!;
  await page.mouse.click(b.x + b.width / 2 + 20, b.y + b.height / 2 - 14);
  await expect(page.locator('.card')).toContainText('Brazil');
  await page.getByRole('button', { name: 'Estimate solar here' }).click();
  await expect(page.locator('.body h1')).toContainText(/°S, \d+\.\d+°W/);
  await expect(page.locator('.body .where')).toContainText('Brazil');
});

test('compares countries and downloads both files', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Countries', exact: true }).click();
  await page.getByLabel('Add a country').selectOption({ label: 'Hungary' });
  await expect(page.locator('.versus tbody tr')).toHaveCount(3);
  await expect(page.locator('.versus')).toContainText('Hungary');
  let d = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all (CSV)' }).click();
  expect((await d).suggestedFilename()).toBe('solar-by-country.csv');
  await page.getByRole('button', { name: 'Savings', exact: true }).click();
  d = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download (CSV)' }).click();
  expect((await d).suggestedFilename()).toBe('sunledger-estimate.csv');
});

test('checks a real roof and shares it only by choice, with a rounded place', async ({ page }) => {
  await page.addInitScript(() => ((window as any).SUNLEDGER_SHARING = true));
  await open(page);
  await page.getByRole('button', { name: 'Roofs', exact: true }).click();
  await page.getByLabel('Made that year, kWh').fill('5000');
  await expect(page.locator('.result')).toContainText(/Your roof made/);
  await expect(page.getByRole('link', { name: 'Open the sharing form' })).toHaveCount(0);
  await page.getByLabel('The panels are mine').check();
  const link = decodeURIComponent((await page.getByRole('link', { name: 'Open the sharing form' }).getAttribute('href'))!);
  expect(link).toContain('place=47.5,+-122.5'); expect(link).not.toContain('47.6');
  await expect(page.getByText('0 of 20')).toBeVisible();
});

test('shows real roofs on the globe once people share them', async ({ page }) => {
  await page.addInitScript(() => ((window as any).SUNLEDGER_ROOFS = Array.from({ length: 24 }, (_, i) => ({ id: i, lat: 40 + (i % 6) * 2, lon: -120 + i * 2, country: 'Test', kw: 5, tilt: 30, facing: 180, year: 2025, kwh: 5700 + i * 40, shaded: false, estimate: 6500 }))));
  await open(page);
  await tab(page, 'Panels');
  await expect(page.locator('.body')).toContainText('On real unshaded roofs, half made');
  await page.getByRole('button', { name: 'Roofs', exact: true }).click();
  await expect(page.locator('.pin')).toHaveCount(25);
  await expect(page.locator('.body')).toContainText('middle result from 24 unshaded roofs');
});

test('adapts to phones, tablets and laptops, and survives empty boxes', async ({ page }) => {
  await open(page);
  for (const [w, h] of [[360, 740], [768, 1024], [1024, 700], [1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: `${w}` }).toBeLessThanOrEqual(w);
    await expect(page.locator('.stage canvas')).toBeVisible();
  }
  await tab(page, 'Panels');
  await page.getByText('Exact settings').click();
  for (const l of ['Size, kW', 'Losses, %', 'Slope, degrees']) await page.getByLabel(l).fill('');
  await expect(page.locator('body')).not.toContainText('NaN');
  await page.goto('/');
  for (const w of [360, 768, 1280]) { await page.setViewportSize({ width: w, height: 800 }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: `website at ${w}` }).toBeLessThanOrEqual(w); }
});

test('finds small towns, and compares states', async ({ page }) => {
  await page.route(/^https:/, (r) => r.abort());
  await page.goto('/');
  await page.getByLabel('Find a city').fill('forks, wa');
  await page.getByRole('button', { name: 'Forks, Washington, United States' }).click();
  await expect(page.locator('.body h1')).toHaveText('Forks');
  await expect(page.locator('.body')).toContainText('Washington, town by town');
  await page.getByLabel('Find a place in Washington').fill('leaven');
  await page.locator('.body').getByRole('button', { name: /^Leavenworth/ }).click();
  await expect(page.locator('.body h1')).toHaveText('Leavenworth');
  await tab(page, 'Savings');
  await expect(page.getByLabel('You pay, per kWh')).toHaveValue('0.15');
  await expect(page.locator('.body')).toContainText('average for homes in Washington');
  await page.goto('/#top');
  await page.getByLabel('See your state').selectOption({ label: 'Vermont' });
  await expect(page.locator('.state')).toContainText('113 places, largest first');
  await page.getByText('Compare every state').click();
  await expect(page.locator('.us details tbody tr')).toHaveCount(51);
});

test('still finds the larger cities when the town list does not load', async ({ page }) => {
  await page.route(/towns\.json/, (r) => r.abort());
  await page.goto('/');
  await page.getByLabel('Find a city').fill('phoenix');
  await expect(page.getByRole('button', { name: 'Phoenix, Arizona, United States' })).toBeVisible();
});

test('no map button covers another, on any layer or screen width', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  for (const w of [360, 768, 920, 1239, 1280, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const layer of ['Cities', 'Solar share', 'Sunlight', 'Satellite']) {
      await tab(page, layer);
      const hits = () => page.evaluate(() => {
        const box = (e: Element) => e.getBoundingClientRect(), all = [...document.querySelectorAll('.layers button, .time .icon, .zoom button, .askpanel')].filter((e) => box(e).width);
        const bad = all.filter((e) => e.matches('.layers button') && e.scrollWidth > e.clientWidth + 1).map((e) => `${e.textContent} is cut off`);
        const time = document.querySelector('.time')!;
        for (const e of document.querySelectorAll('.zoom, .askpanel')) { const a = box(e), b = box(time); if (a.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(`${e.className} touches the map box`); }
        for (const [i, e] of all.entries()) for (const f of all.slice(i + 1)) { const a = box(e), b = box(f); if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(`${e.textContent} covers ${f.textContent}`); }
        return bad;
      });
      // The page measures the map box, then moves the rest a frame later.
      await expect.poll(hits, { message: `${layer} at ${w}`, timeout: 5000 }).toEqual([]);
    }
  }
});

test('a browser that can’t draw the globe gets a still picture and a message it can read', async ({ page }) => {
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext as any; (HTMLCanvasElement.prototype as any).getContext = function (kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : get.call(this, kind, ...rest); }; });
  await page.route(/^https:/, (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('.hero')).toContainText('This is a still picture');
  await expect.poll(() => page.locator('.hero .still').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(500);
  for (const w of [390, 1000, 1280]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/#globe'); await page.reload();
    const words = page.locator('.noglobe');
    await expect(words).toBeVisible();
    // Nothing may lie on top of the message.
    expect(await words.evaluate((e) => { const b = e.getBoundingClientRect(); return [0.05, 0.5, 0.95].every((k) => { const top = document.elementFromPoint(b.left + b.width * k, b.top + b.height / 2); return !!top && (top === e || !top.closest('.panel, .time')); }); }), `message at ${w}`).toBe(true);
  }
  await page.getByLabel('City, or latitude').fill('lagos'); await page.keyboard.press('Enter');
  await expect(page.locator('.body h1')).toHaveText('Lagos');
});

test('asks again when NASA drops a picture', async ({ page }) => {
  let up = false;
  const jpg = await (await page.request.get('/lights/seattle.jpg')).body();
  await page.route(/^https:/, (r) => (up && r.request().url().includes('WIDTH=720') ? r.fulfill({ body: jpg, contentType: 'image/jpeg' }) : r.abort()));
  await page.goto('/#globe');
  await expect(page.locator('figure .wait')).toBeVisible();
  up = true;
  await expect.poll(() => page.locator('figure img').evaluate((i: HTMLImageElement) => i.naturalWidth), { timeout: 15000 }).toBeGreaterThan(300);
});

test('never shows one city’s lights under another city’s name', async ({ page }) => {
  // Pictures arrive until the search. Later ones are left hanging.
  let hang = false;
  await page.route(/gibs\.earthdata/, (r) => {
    if (!r.request().url().includes('WIDTH=720')) return r.abort();
    if (!hang) return r.fulfill({ path: 'public/lights/seattle.jpg' });
  });
  await page.goto('/#globe');
  const width = () => page.locator('figure img').evaluate((i: HTMLImageElement) => i.naturalWidth);
  await expect.poll(width).toBe(480);
  hang = true;
  const old = (await page.locator('figure img').elementHandle())!;
  await page.getByLabel('City, or latitude').fill('ile-ife'); await page.keyboard.press('Enter');
  await expect(page.locator('.body h1')).toHaveText('Ile-Ife');
  // A browser keeps drawing the old picture until the new one arrives, so the old element must be gone.
  expect(await old.evaluate((i) => i.isConnected)).toBe(false);
});

test('@live NASA’s close-up pictures load in a real browser', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => ((window as any).SUNLEDGER_TEST = true));
  await page.goto('/#globe');
  await page.getByLabel('City, or latitude').fill('seattle'); await page.keyboard.press('Enter');
  await expect(page.locator('.body h1')).toHaveText('Seattle');
  await expect.poll(() => page.locator('figure img').evaluate((i: HTMLImageElement) => i.naturalWidth), { timeout: 60000 }).toBeGreaterThan(300);
  await expect.poll(() => page.evaluate(() => (window as any).globe.uniforms.near.value), { timeout: 60000 }).toBeGreaterThan(0.9);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'live/seattle.jpg', type: 'jpeg', quality: 70 });
});
