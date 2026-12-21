// The app reaches the whole card pool, the pinned engine's cards and the sets
// released after it, in the browser on a computer and on an iPhone held
// sideways, the two devices the plan targets.
import { expect, test } from '@playwright/test';

test('the app opens with the engine card pool loaded', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sandpiece' })).toBeVisible();
  await expect(page.getByTestId('card-total')).toHaveText('3,037 cards loaded');
  await expect(page.getByRole('region', { name: 'Card pool' })).toContainText('153 Leaders');
});
