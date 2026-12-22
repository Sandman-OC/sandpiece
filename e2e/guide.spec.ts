// The approved plan's deck guide part: a Guide button in the deck builder and
// on Play's setup opens #guide with that deck, read against its Leader's
// tournament lists, its curve and counters, its opening odds and its Leader's
// real matchups; #guide/<Leader> shows a Leader alone, and a Leader with no
// saved list says so. It fits an iPhone held sideways with nothing to scroll
// sideways. ST-30's Leader (ST30-001) has saved lists in the December 2026
// field; OP14-020 is played but has none.
import { expect, test, type Page } from '@playwright/test';

async function expectNoSidewaysScroll(page: Page) {
  const main = page.locator('main.guide');
  const { scroll, client } = await main.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(scroll).toBeLessThanOrEqual(client);
}

test("the deck builder's Guide button reads the open deck against its Leader's lists", async ({ page }) => {
  await page.goto('/#decks');
  await page.getByRole('complementary', { name: 'Decks' }).getByRole('button', { name: 'ST-30 EX Luffy & Ace' }).click();
  await page.getByRole('button', { name: 'Guide', exact: true }).click();
  await expect(page).toHaveURL(/#guide\/ST30-001\/\d+x/);
  const guide = page.locator('main.guide');
  await expect(guide.getByRole('heading', { level: 1 })).toContainText('Deck guide');
  await expect(guide).toContainText('Your 50-card deck');
  await expect(guide.getByRole('region', { name: 'Against the tournament lists' })).toContainText('Every list runs');
  await expect(guide.getByRole('region', { name: 'Cost curve and counters' })).toContainText('Counter total');
  await expect(guide.getByRole('region', { name: 'Opening odds' })).toContainText('redrawing a hand');
  const matchups = guide.getByRole('region', { name: 'Matchups' });
  await expect(matchups.locator('tbody tr')).toHaveCount(8);
  await expectNoSidewaysScroll(page);
  // The address alone brings the same deck back.
  await page.reload();
  await expect(page.locator('main.guide')).toContainText('Your 50-card deck');
});

test("Play's setup opens the guide for the chosen deck", async ({ page }) => {
  await page.goto('/?pace=0#play');
  await page.getByLabel('Your deck').selectOption({ label: 'ST-30 EX Luffy & Ace' });
  await page.getByRole('button', { name: 'Guide to your deck' }).click();
  await expect(page).toHaveURL(/#guide\/ST30-001\/\d+x/);
  await expect(page.locator('main.guide')).toContainText('Your 50-card deck');
});

test('a Leader alone shows its lists, and a Leader with no saved list says so', async ({ page }) => {
  await page.goto('/#guide/ST30-001');
  const guide = page.locator('main.guide');
  await expect(guide).toContainText('No deck loaded');
  await expect(guide.getByRole('region', { name: 'Against the tournament lists' })).toContainText('Most lists run');
  await expectNoSidewaysScroll(page);

  await guide.getByLabel('Leader').selectOption('OP14-020');
  await expect(page).toHaveURL(/#guide\/OP14-020$/);
  await expect(guide).toContainText('no tournament list is saved for this Leader');
  await expect(guide.getByRole('region', { name: 'Against the tournament lists' })).toHaveCount(0);
});
