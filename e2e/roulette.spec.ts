// The deck roulette journey from the approved coaching plan's deck-roulette
// part: in the arena's Decks mode, pick decks, play a seeded game pair with
// one level in both seats, and read the grid and the ranking.
import { expect, test } from '@playwright/test';

test.setTimeout(6 * 60_000);

test('the deck roulette plays picked decks against each other and ranks them', async ({ page }) => {
  await page.goto('/#arena');
  await page.getByRole('button', { name: 'Decks' }).click();
  // The gauntlet is picked to begin with.
  await expect(page.getByTestId('roulette-picked')).toHaveText('8 decks picked.');
  await page.getByRole('button', { name: 'Clear the picks' }).click();
  await expect(page.getByTestId('roulette-picked')).toHaveText('Pick at least two decks.');
  await page.getByLabel(/^Red aggro/).check();
  await page.getByLabel(/^Blue control/).check();
  await expect(page.getByTestId('roulette-picked')).toHaveText('2 decks picked.');
  await expect(page.getByLabel('Pilot')).toHaveValue('medium');
  await expect(page.getByLabel('Pilot').locator('option')).toHaveText(['Medium', 'Hard']);
  await page.getByLabel('Games').fill('2');
  await page.getByLabel('Seed').fill('journey');
  await page.getByRole('button', { name: 'Play the games' }).click();

  await expect(page.getByTestId('arena-progress')).toHaveText('2 of 2 games played.', { timeout: 300_000 });
  await expect(page.getByText('Bot results show how decks do with a bot piloting them')).toBeVisible();
  const ranking = page.getByTestId('roulette-ranking').locator('tbody tr');
  await expect(ranking).toHaveCount(2);
  const won = (await ranking.locator('td:nth-child(3)').allTextContents()).map(Number);
  const lost = (await ranking.locator('td:nth-child(4)').allTextContents()).map(Number);
  // Two games between two decks: each deck's wins are the other's losses.
  expect(won[0]! + won[1]!).toBeLessThanOrEqual(2);
  expect([won[0], won[1]]).toEqual([lost[1], lost[0]]);
  await expect(page.getByTestId('roulette-grid').locator('tbody tr')).toHaveCount(2);

  await page.getByText('Every game').click();
  await expect(page.locator('details .arena-games tbody tr')).toHaveCount(2);
});
