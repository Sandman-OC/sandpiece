// The matchup arena's journey, as the approved plan for coaching and matchup
// tools asks (part matchup-arena): the computer is dealt one of a chosen
// Leader's tournament lists, the list is named on the game-over dialog and
// in the replay but never during the game, Restart this seed deals the same
// list, and the Replays page counts the games in Your matchups.
import { expect, test, type Locator, type Page } from '@playwright/test';

test.setTimeout(4 * 60_000);
test.use({ actionTimeout: 15_000 });

async function send(page: Page, button: Locator) {
  const game = page.locator('.game');
  const before = await game.getAttribute('data-snapshot');
  await button.click();
  await expect(game).not.toHaveAttribute('data-snapshot', before!);
}

async function keepAndConcede(page: Page) {
  await send(page, page.locator('button[data-move="keepHand"]'));
  await expect(page.locator('button[data-move="endTurn"], button[data-move="startGame"]').first()).toBeVisible();
  // Not named while the game is played.
  await expect(page.getByTestId('dealt-list')).toHaveCount(0);
  await page.getByRole('button', { name: 'Concede…' }).click();
  await send(page, page.getByRole('group', { name: 'Concede this game?' }).getByRole('button', { name: 'Concede' }));
}

test("the computer plays a Leader's tournament list, named once the game is over and in its replay, and Your matchups counts it", async ({
  page,
}) => {
  await page.goto('/?pace=0#play');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/?pace=0#play');
  await page.getByLabel("The computer's deck").selectOption('field');
  // The most played Leader comes first, with its list count.
  const leader = page.getByRole('combobox', { name: 'Leader', exact: true });
  await expect(leader.locator('option').first()).toHaveText(/^Rocks\.D\.Xebec \(OP17-039\), \d+ lists$/);
  await page.getByRole('combobox', { name: 'Deck type' }).selectOption({ index: 1 });
  await page.getByRole('radio', { name: /flex cards swapped/ }).check();
  await page.getByLabel('Seed').fill('matchup-e2e');
  await page.getByRole('button', { name: 'Start game' }).click();

  await keepAndConcede(page);
  const gameOver = page.getByRole('dialog', { name: 'Game over' });
  const named = gameOver.getByTestId('dealt-list');
  await expect(named).toHaveText(/^The computer played a Rocks\.D\.Xebec list from .+, \d{4}-\d{2}-\d{2}: .+ of \d+ players\. Swapped in for this game: .+\.$/);
  const first = await named.textContent();
  await expect(page.locator('.field-theirs [data-zone="leader"] [data-card-id]')).toHaveAttribute('data-card-id', 'OP17-039');

  await gameOver.getByRole('button', { name: 'Restart this seed' }).click();
  await keepAndConcede(page);
  await expect(gameOver.getByTestId('dealt-list')).toHaveText(first!);

  await gameOver.getByRole('button', { name: 'Watch replay' }).click();
  await expect(page.getByRole('navigation', { name: 'Replay controls' }).getByTestId('dealt-list')).toHaveText(first!);

  await page.goto('/#replays');
  const table = page.getByRole('table', { name: 'Your matchups' });
  await expect(table.getByRole('columnheader')).toHaveText(["Computer's Leader", 'Easy', 'All']);
  await expect(table.locator('tr[data-leader="OP17-039"] td')).toHaveText(['0–2', '0–2']);
});
