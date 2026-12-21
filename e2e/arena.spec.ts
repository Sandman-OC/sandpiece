// The bot arena journey from the approved plan: a mod's bot is offered beside
// the built-in levels, a seeded pair of games is played between two bots,
// and their wins and win rate are shown.
import { expect, test } from '@playwright/test';

test.setTimeout(4 * 60_000);

test('the arena plays seeded games between a mod bot and a built-in level', async ({ page }) => {
  await page.goto('/#arena');
  const botA = page.getByLabel('Bot A');
  await expect(botA.locator('optgroup[label="Starter puzzles"] option')).toHaveText(['Attack first', 'Random']);
  await botA.selectOption({ label: 'Random' });
  await page.getByLabel('Bot B').selectOption({ label: 'Easy' });
  await page.getByLabel('Games').fill('2');
  await page.getByLabel('Seed').fill('journey');
  await page.getByRole('button', { name: 'Play the games' }).click();

  await expect(page.getByTestId('arena-progress')).toHaveText('2 of 2 games played.', { timeout: 180_000 });
  const score = page.getByTestId('arena-score');
  const wins = await score.locator('strong').allTextContents();
  const undecided = Number((await score.locator('.muted').textContent())!.replace(/\D/g, ''));
  expect(wins.map(Number).reduce((x, y) => x + y, 0) + undecided).toBe(2);
  if (undecided < 2) await expect(page.getByTestId('arena-rate')).toContainText('Random wins');

  await page.getByText('Every game').click();
  await expect(page.locator('.arena-games tbody tr')).toHaveCount(2);
});
