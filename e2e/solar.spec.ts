import { expect, test, type Page } from '@playwright/test';

const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC ANN'.split(' ');
const answer = (sun: number) => ({ parameters: { ALLSKY_SFC_SW_DWN: { units: 'kW-hr/m^2/day' } }, properties: { parameter: { ALLSKY_SFC_SW_DWN: Object.fromEntries(months.map((m) => [m, sun])), T2M: Object.fromEntries(months.map((m) => [m, 19])) } } });
const nasa = (page: Page, reply: (url: string) => object | null) => page.route(/power\.larc/, (r) => { const b = reply(r.request().url()); return b ? r.fulfill({ json: b, headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
const big = async (page: Page) => Number((await page.locator('.big strong').textContent())!.replace(/,/g, ''));

test('looks up a city, turns the array to face the equator and updates every figure', async ({ page }) => {
  const errors: string[] = [], sent: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await nasa(page, (u) => { sent.push(u); return answer(5.5); });
  await page.goto('/');
  const before = await big(page);
  await page.getByLabel('City, or latitude').fill('johannes');
  await page.getByRole('button', { name: /Johannesburg/ }).click();
  await expect(page.getByRole('status')).toContainText('Johannesburg, South Africa');
  await expect(page.getByLabel('Facing, as a compass')).toHaveValue('0');
  expect(await big(page)).toBeGreaterThan(before);
  await expect(page.locator('.ledger')).toContainText('the average grid in South Africa');
  expect(sent[0]).toContain('latitude=-26.');
  expect(errors).toEqual([]);
});

test('says so when NASA can’t be reached, and lets you type a figure', async ({ page }) => {
  await nasa(page, () => null);
  await page.goto('/');
  await page.getByLabel('City, or latitude').fill('47.61, -122.33');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('still for Greensboro');
  await page.getByLabel('Sunlight, in kWh').fill('3.5');
  await page.getByRole('button', { name: 'Use this number' }).click();
  await expect(page.locator('.ledger tr').first()).toContainText('You entered');
  await expect(page.locator('.ledger tr').first()).toContainText('3.50');
});

test('dragging the dial changes the direction', async ({ page }) => {
  await page.goto('/');
  const before = await big(page), box = (await page.locator('.dome svg').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.2);
  await expect(page.getByLabel('Facing, as a compass')).toHaveValue('0');
  expect(await big(page)).toBeLessThan(before * 0.7);
  await expect(page.getByText(/The best direction would add/)).toBeVisible();
});

test('compares countries and downloads both files', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Add a country').selectOption({ label: 'Hungary' });
  await expect(page.locator('.low table')).toContainText('Hungary');
  await expect(page.locator('.low tbody tr')).toHaveCount(3);
  for (const [name, file] of [['Download this estimate (CSV)', 'sunledger-estimate.csv'], ['Download the country data (CSV)', 'solar-by-country.csv']]) {
    const d = page.waitForEvent('download');
    await page.getByRole('button', { name }).click();
    expect((await d).suggestedFilename()).toBe(file);
  }
});

test('fits a phone and survives empty boxes', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  for (const l of ['Size, in kilowatts', 'Losses, in %', 'Slope, in degrees', 'Cost of the whole system']) await page.getByLabel(l).fill('');
  await expect(page.locator('body')).not.toContainText('NaN');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('@live NASA answers a real browser', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('City, or latitude').fill('phoenix');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('Phoenix, United States', { timeout: 30000 });
  await expect(page.locator('.ledger tr').first()).toContainText('NASA POWER');
  const sun = Number((await page.locator('.ledger tr').first().locator('td').textContent())!.split(' ')[0]);
  expect(sun).toBeGreaterThan(5); expect(sun).toBeLessThan(6.5);
});
