import { expect, test, type Page } from '@playwright/test';

const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC ANN'.split(' ');
const answer = (sun: number) => ({ parameters: { ALLSKY_SFC_SW_DWN: { units: 'kW-hr/m^2/day' } }, properties: { parameter: { ALLSKY_SFC_SW_DWN: Object.fromEntries(months.map((m) => [m, sun])), T2M: Object.fromEntries(months.map((m) => [m, 19])) } } });
const nasa = (page: Page, reply: (url: string) => object | null) => page.route(/power\.larc/, (r) => { const b = reply(r.request().url()); return b ? r.fulfill({ json: b, headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
const big = async (page: Page) => Number((await page.locator('.big strong').textContent())!.replace(/,/g, ''));
const open = async (page: Page, reply: (url: string) => object | null = () => answer(3.4)) => {
  const errors: string[] = [], sent: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await nasa(page, (u) => { sent.push(u); return reply(u); });
  await page.addInitScript(() => ((window as any).SUNLEDGER_TEST = true));
  await page.goto('/');
  return { errors, sent };
};

test('starts at Skyline High School and draws a globe', async ({ page }) => {
  const { errors, sent } = await open(page);
  await expect(page.locator('.status')).toContainText('Skyline High School');
  expect(sent[0]).toContain('latitude=47.600');
  await expect(page.locator('header')).toContainText('Made by Samuel Adeniyi // Skyline High School');
  await expect(page.locator('.stage canvas')).toBeVisible();
  // The picture must hold real colour, not a blank or black square.
  const shot = await page.locator('.stage').screenshot();
  expect(shot.length).toBeGreaterThan(150_000);
  expect(errors).toEqual([]);
});

test('looks up a city and turns the array to face the equator', async ({ page }) => {
  await open(page, () => answer(5.5));
  await page.getByLabel('City, or latitude').fill('johannes');
  await page.getByRole('button', { name: /Johannesburg/ }).click();
  await expect(page.locator('.status')).toContainText('Johannesburg, South Africa');
  await expect(page.getByLabel('Compass bearing')).toHaveValue('0');
  await page.getByRole('button', { name: 'Money', exact: true }).click();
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
});

test('uses Claude where the page offers it, with Sunledger’s own tools', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).claude = { use: async (n: string) => n !== 'sample' ? null : async (_m: any, o: any) => {
      const r = await o.tools.find((t: any) => t.name === 'estimate_solar').execute({ place: 'Phoenix', kw: 6 });
      o.onText({ text: 'Working' }); return { text: `About ${r.kwh_per_year} kWh.` };
    } };
  });
  await open(page, () => answer(5.7));
  await expect(page.getByText('Claude reads your question')).toBeVisible();
  await page.getByLabel('Your question').fill('6 kW in Phoenix?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.locator('.a small')).toContainText('Written by Claude');
  const said = Number((await page.locator('.a p').textContent())!.match(/\d+/)![0]);
  expect(said).toBe(await big(page));
  await expect(page.locator('.status')).toContainText('Phoenix');
});

test('says so when NASA can’t be reached, and checks a typed figure', async ({ page }) => {
  await open(page, () => null);
  await expect(page.getByRole('alert')).toContainText('still for Greensboro');
  await page.getByLabel('Sunlight, in kWh').fill('8.9');
  await page.getByRole('button', { name: 'Use this number' }).click();
  await expect(page.getByRole('alert')).toContainText('can’t be right there');
  await page.getByLabel('Sunlight, in kWh').fill('3.4');
  await page.getByRole('button', { name: 'Use this number' }).click();
  await page.getByRole('button', { name: 'Money', exact: true }).click();
  await expect(page.locator('.ledger tr').first()).toContainText('Entered');
});

test('plays the timeline and changes layers', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('output')).toHaveText(/^20(0[2-9]|1\d|2\d)$/, { timeout: 8000 });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Clear-sky sun' }).click();
  await page.getByRole('slider', { name: 'Month' }).fill('5');
  await expect(page.locator('output')).toHaveText('Jun');
  await page.getByRole('button', { name: 'Satellite' }).click();
  await expect(page.getByText('Day and night as they are right now')).toBeVisible();
});

test('clicking the globe names the country under the pointer', async ({ page }) => {
  await open(page);
  await page.evaluate(() => (window as any).globe.fly(-14, -52, 0.8));
  await page.waitForTimeout(3000);
  const b = (await page.locator('.stage').boundingBox())!;
  await page.mouse.click(b.x + b.width / 2 + 20, b.y + b.height / 2 - 14);
  await expect(page.locator('.card')).toContainText('Brazil');
  await page.getByRole('button', { name: 'Estimate solar here' }).click();
  await expect(page.locator('.status')).toContainText('Brazil');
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
  await page.getByRole('button', { name: 'Money', exact: true }).click();
  d = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download (CSV)' }).click();
  expect((await d).suggestedFilename()).toBe('sunledger-estimate.csv');
});

test('checks a real roof and shares it only by choice, with a rounded place', async ({ page }) => {
  await page.addInitScript(() => ((window as any).SUNLEDGER_SHARING = true));
  const { sent } = await open(page);
  await page.getByRole('button', { name: 'Real roofs', exact: true }).click();
  await page.getByLabel('Made that year, kWh').fill('5000');
  await expect(page.locator('.result')).toContainText(/Your roof made/);
  await expect(page.getByRole('link', { name: 'Open the sharing form' })).toHaveCount(0);
  await page.getByLabel('The panels are mine').check();
  const link = decodeURIComponent((await page.getByRole('link', { name: 'Open the sharing form' }).getAttribute('href'))!);
  expect(link).toContain('place=47.5,+-122.5'); expect(link).not.toContain('47.6');
  await expect(page.getByText('0 of 20')).toBeVisible();
  expect(sent).toHaveLength(1);
});

test('shows real roofs on the globe once people share them', async ({ page }) => {
  await page.addInitScript(() => ((window as any).SUNLEDGER_ROOFS = Array.from({ length: 24 }, (_, i) => ({ id: i, lat: 40 + (i % 6) * 2, lon: -120 + i * 2, country: 'Test', kw: 5, tilt: 30, facing: 180, year: 2025, kwh: 5700 + i * 40, shaded: false, estimate: 6500 }))));
  await open(page);
  await expect(page.locator('.body')).toContainText('On real unshaded roofs, half made');
  await page.getByRole('button', { name: 'Real roofs', exact: true }).click();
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
  for (const l of ['Size, kW', 'Losses, %', 'Slope, degrees']) await page.getByLabel(l).fill('');
  await expect(page.locator('body')).not.toContainText('NaN');
});

test('@live NASA answers a real browser', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.status')).toContainText('Skyline High School', { timeout: 30000 });
  await page.getByLabel('City, or latitude').fill('phoenix');
  await page.keyboard.press('Enter');
  await expect(page.locator('.status')).toContainText('Phoenix, United States', { timeout: 30000 });
  await page.getByRole('button', { name: 'Money', exact: true }).click();
  await expect(page.locator('.ledger tr').first()).toContainText('NASA POWER');
  const sun = Number((await page.locator('.ledger tr').first().locator('td').textContent())!.split(' ')[0]);
  expect(sun).toBeGreaterThan(5); expect(sun).toBeLessThan(6.5);
});
