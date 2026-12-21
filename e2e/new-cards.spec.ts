// The cards released after the pinned engine commit, as the task adding them
// asked: each shows in the card browser with its picture, fetched from the
// official card list at build time, and with the set code that decides which
// regulation allows it. ST38-001 is the worked example its tests own.
import { expect, test } from '@playwright/test';

test('a card newer than the engine pin shows with its picture and set', async ({ page }) => {
  await page.goto('/#cards');
  const browser = page.getByRole('region', { name: 'Card browser' });
  await browser.getByRole('searchbox', { name: 'Search cards' }).fill('ST38-001');
  await expect(browser.getByTestId('result-count')).toHaveText('1 card');

  await browser.getByRole('button', { name: 'ST38-001 Mr.0(Crocodile)' }).click();
  const detail = page.getByRole('dialog', { name: 'ST38-001 Mr.0(Crocodile)' });
  await expect(detail).toContainText('ST-38 STARTER DECK -Baroque Works-');
  const picture = detail.getByRole('img', { name: 'ST38-001 card art' });
  await expect(picture).toHaveJSProperty('complete', true);
  expect(await picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});
