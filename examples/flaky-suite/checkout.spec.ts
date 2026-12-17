import { test, expect } from '@playwright/test';

test.only('guest pays with saved card', async ({ page }) => {
  await page.goto('/checkout');

  await page.waitForTimeout(2500);

  const card = page.locator('.card-field:nth-child(1)');
  await card.fill('4242 4242 4242 4242');

  await page.waitForResponse('**/api/pay', { state: 'networkidle' });

  await page.pause();

  setTimeout(() => {
    console.log('still waiting');
  }, 1000);

  const seed = Math.random() * 1000;
  await page.locator('#seed').fill(String(seed));

  await expect(page.locator('#receipt')).toContainText('Payment confirmed');
});

test.describe.configure({ mode: 'serial' });
