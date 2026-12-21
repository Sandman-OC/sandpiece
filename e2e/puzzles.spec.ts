// The lethal puzzles journey from the approved plan's puzzle mode: pick a
// starter puzzle, play the winning turn on the board while the opponent
// answers on its own, and see it marked solved; end the turn instead and
// the puzzle fails and shows its answer line. Runs at desktop size and on an
// iPhone held sideways.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { hold } from './touch.ts';

test.setTimeout(3 * 60_000);
test.use({ actionTimeout: 20_000 });

// Clicks a button that sends a move, then waits for the board's next snapshot.
async function send(page: Page, target: Locator) {
  const game = page.locator('.game');
  const before = await game.getAttribute('data-snapshot');
  await target.click();
  await expect(game).not.toHaveAttribute('data-snapshot', before!);
}

// Waits until the opponent has answered and the move is the player's again.
async function yourMove(page: Page) {
  await expect(page.getByTestId('status')).toContainText('Your move', { timeout: 30_000 });
}

async function openPuzzle(page: Page, title: string) {
  await page.goto('/?pace=0#puzzles');
  const item = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: title }) });
  await item.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByTestId('puzzle-title')).toHaveText(title);
  await yourMove(page);
}

// Selects one of the player's cards, then attacks the opponent's Leader with it.
async function attackLeader(page: Page, attacker: Locator) {
  await attacker.click();
  await send(page, page.locator('.field-theirs [data-zone="leader"] .card.target'));
  await yourMove(page);
}

test('a starter puzzle is won on the board against the opponent\'s answers', async ({ page, isMobile }) => {
  await openPuzzle(page, 'Swords drawn');
  // The puzzle shows the opponent's hand: one counter card, which reads in
  // full like any other card on the board.
  const counter = page.locator('.hand-theirs [data-card-id="ST01-011"]');
  await expect(counter).toBeVisible();
  if (isMobile) {
    await hold(page, counter);
    const held = page.getByRole('dialog', { name: 'Enlarged card' });
    await expect(held.getByRole('heading')).toHaveText('Brook');
    await held.getByRole('button', { name: 'Close' }).click();
  } else {
    await counter.hover();
    await expect(page.getByRole('region', { name: 'Card zoom' }).getByRole('heading')).toHaveText('Brook');
  }
  await expect(page.getByTestId('their-life')).toContainText('1');

  // The opponent takes the Leader's hit and keeps its counter for the next
  // attack, which would win: Nico Robin's attack is countered.
  await attackLeader(page, page.locator('.field-mine [data-zone="leader"] .card'));
  await expect(page.getByTestId('their-life')).toContainText('0');
  await expect(page.locator('.hand-theirs [data-card-id]')).toHaveCount(1);

  await attackLeader(page, page.locator('.field-mine [data-card-id="ST01-008"]'));
  await expect(page.locator('.hand-theirs [data-card-id]')).toHaveCount(0);
  await expect(page.getByTestId('their-life')).toContainText('0');

  // The last DON!! on the Leader lifts every Character, so the 4000 one now hits.
  await page.locator('.field-mine [data-zone="leader"] .card').click();
  await send(page, page.getByRole('button', { name: /Attach DON!!/ }));
  await yourMove(page);
  await page.locator('.field-mine [data-card-id="ST01-009"]').click();
  await page.locator('.field-theirs [data-zone="leader"] .card.target').click();

  const result = page.getByRole('dialog', { name: 'Puzzle solved' });
  await expect(result).toBeVisible({ timeout: 30_000 });
  await expect(result.getByTestId('puzzle-result')).toHaveText('You won this turn.');

  await result.getByRole('button', { name: 'Puzzles' }).click();
  const item = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Swords drawn' }) });
  await expect(item.getByTestId('solved-mark')).toBeVisible();
});

test('ending the turn fails a puzzle, and its hint and answer are there on request', async ({ page }) => {
  await openPuzzle(page, 'Swords drawn');
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByTestId('puzzle-hint')).toContainText('DON!!');
  await page.getByRole('dialog', { name: 'Hint' }).getByRole('button', { name: 'Close' }).click();

  await send(page, page.getByRole('button', { name: 'End turn' }));
  const result = page.getByRole('dialog', { name: 'Puzzle failed' });
  await expect(result.getByTestId('puzzle-result')).toHaveText('The turn ended without a win.');

  await result.getByRole('button', { name: 'Show the answer' }).click();
  const line = page.getByTestId('answer-line');
  await expect(line).toBeVisible({ timeout: 60_000 });
  await expect(line.locator('li').first()).toHaveText(/^Attack with /);
  await expect(line).toContainText('Attach DON!!');

  // Trying again starts the puzzle over, on the player's move.
  await page.getByRole('dialog', { name: 'Answer' }).getByRole('button', { name: 'Try it' }).click();
  await yourMove(page);
  await expect(page.getByTestId('their-life')).toContainText('1');
  await expect(page.locator('.hand-theirs [data-card-id="ST01-011"]')).toBeVisible();
});

test('the puzzle controls fit the screen without scrolling sideways', async ({ page }) => {
  await openPuzzle(page, 'What Nami finds');
  const width = page.viewportSize()!.width;
  for (const name of ['Hint', 'Answer', 'Restart', 'Puzzles']) {
    const box = (await page.locator('.topbar').getByRole('button', { name, exact: true }).boundingBox())!;
    expect(box.x + box.width, `${name} sits inside the screen`).toBeLessThanOrEqual(width);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});
