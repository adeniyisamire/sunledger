import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.use({ baseURL: 'http://localhost:4176' });

test('the front page says who made it and opens the globe', async ({ page }) => {
  const bad: string[] = [];
  page.on('response', (r) => { if (r.status() > 399) bad.push(r.url()); });
  await page.route(/power\.larc/, (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('header')).toContainText('Made by Samuel Adeniyi // Skyline High School');
  await expect(page.locator('footer')).toContainText('have not reviewed or endorsed it');
  await page.getByText('See every city').click();
  await expect(page.locator('tbody tr')).toHaveCount(await page.locator('.plot b').count());
  await page.getByRole('link', { name: 'Open the globe' }).click();
  await expect(page).toHaveURL(/\/globe\/$/);
  await expect(page.locator('.stage canvas')).toBeVisible();
  expect(bad).toEqual([]);
});

test('the front page fits every screen and passes an accessibility scan', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [w, h] of [[320, 640], [390, 844], [861, 900], [1280, 800], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: `${w}` }).toBeLessThanOrEqual(w);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(r.passes.find((x) => x.id === 'color-contrast')?.nodes.length ?? 0).toBeGreaterThan(20);
    expect(r.violations.map((v) => `${w}: ${v.id} ${v.nodes[0].html.slice(0, 140)}`)).toEqual([]);
  }
});
