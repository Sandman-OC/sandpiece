// What the journeys share for a phone held sideways, where cards are read by
// pressing and holding them and the card browser's filters fold away.
import type { Locator, Page } from '@playwright/test';
import { HOLD_MS } from '../src/ui/touch.ts';

/** Presses and holds the middle of an element for longer than a hold takes, then lets go. */
export async function hold(page: Page, target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('The element to hold is not on screen.');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS + 250);
  await page.mouse.up();
}

/** Opens a card browser's filters where they are folded behind the Filters button. */
export async function openFilters(browser: Locator) {
  // The search box is drawn with the Filters button, so once it shows, a missing button means unfolded filters.
  await browser.getByRole('searchbox', { name: 'Search cards' }).waitFor();
  const toggle = browser.getByRole('button', { name: /^Filters/ });
  if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
}
