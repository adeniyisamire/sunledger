import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** An automated scan. It finds missing names, weak contrast and broken structure, not everything a real person would hit. */
for (const [device, width, height] of [['laptop', 1440, 860], ['phone', 390, 844]] as const)
  test(`has no problems an automated accessibility scan can find, on a ${device}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    await page.route(/^https:/, (r) => r.abort());
    await page.goto('/#globe');
    // Panels are 95% solid over a moving globe, which a scan can't judge. Test their text on the panel colour itself.
    await page.addStyleTag({ content: '.stage { display: none !important } .panel, .time, .card, .search input, .fold, button.icon { background-color: #0a1120 !important }' });
    const found: string[] = [];
    const scan = async (where: string) => {
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(r.passes.length, 'the scan must have looked at the page').toBeGreaterThan(10);
      expect(r.passes.find((x) => x.id === 'color-contrast')?.nodes.length ?? 0).toBeGreaterThan(20);
      for (const v of r.violations) found.push(`${where}: ${v.id}, ${v.nodes.length}x, ${v.nodes[0].html.slice(0, 140)} ${v.nodes[0].any[0]?.message ?? ''}`);
    };
    for (const tab of ['City', 'Panels', 'Savings', 'Roofs', 'Countries', 'About']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      await scan(tab);
    }
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.addStyleTag({ content: '.sky { display: none !important } .site { background: #03050a }' });
    await scan('website');
    expect(found.join('\n')).toBe('');
  });
