import { expect, test } from '@playwright/test';

for (const [locale, initial, split] of [
  ['en', '32.7–46.7 g', '24.5–35 g'],
  ['vi', '25,7–36,7 g', '19,3–27,5 g'],
]) {
  test(`splits daily protein across meals in ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/${locale}/tools/protein-calculator`, {
      waitUntil: 'networkidle',
    });
    const result = page.locator('dd').filter({ hasText: initial });
    await expect(result).toBeVisible();
    const four = page.getByRole('button', { name: '4', exact: true });
    const groups = page.locator('article').getByRole('group');
    await expect(groups).toHaveCount(locale === 'en' ? 3 : 2);
    expect(
      await groups.evaluateAll((rows) =>
        rows.every((row) => row.scrollWidth <= row.clientWidth)
      )
    ).toBe(true);
    await four.press('Space');
    await expect(four).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(split, { exact: true })).toBeVisible();
    await expect(result).toHaveCount(0);
  });
}

test('keeps the daily target when switching units and validates body fat', async ({
  page,
}) => {
  await page.goto('/en/tools/protein-calculator', { waitUntil: 'networkidle' });
  const summary = page.locator('article [aria-live="polite"]');
  await page.getByRole('button', { name: 'Imperial' }).click();
  await expect(page.getByLabel('Weight (lb)')).toHaveValue('154.3');
  await expect(summary).toContainText('98–140');
  await page.getByRole('button', { name: 'Lose fat, keep muscle' }).click();
  const bodyFat = page.getByLabel('Body fat', { exact: false });
  await bodyFat.fill('90');
  await expect(summary).not.toContainText('98–140');
  await bodyFat.fill('20');
  await expect(summary).toContainText('129–174');
  await page.getByRole('button', { name: 'General health' }).click();
  await expect(bodyFat).toHaveCount(0);
  await expect(summary).toContainText('18.7 g');
});
