// The approved replay plan's second part: an OPTCGSim combat log opened on
// the Replays page, picked or dropped, lists its games and steps through one
// on Sandpiece's board, on a computer and on an iPhone held sideways. The log
// is the real one in test/fixtures (two games: a quit in turn 1, and a
// 13-turn game whose file ends on the winning hit).
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const LOG = new URL('../test/fixtures/optcgsim-solo-1.42c.log', import.meta.url);

/** The replay bar fits the screen and covers no card. */
async function expectBarClear(page: Page) {
  const bar = page.getByRole('navigation', { name: 'Replay controls' });
  const viewport = page.viewportSize()!;
  const barBox = (await bar.boundingBox())!;
  expect(barBox.y + barBox.height).toBeLessThanOrEqual(viewport.height + 0.5);
  const cards = await page.locator('.table .card').evaluateAll((all) => all.map((c) => c.getBoundingClientRect().toJSON()));
  for (const box of cards) {
    const clear = box.bottom <= barBox.y + 0.5 || box.top >= barBox.y + barBox.height - 0.5;
    expect(clear, `a card at ${JSON.stringify(box)} overlaps the replay bar at ${JSON.stringify(barBox)}`).toBe(true);
  }
}

test('an OPTCGSim log lists its games and steps through one on the board', async ({ page }) => {
  await page.goto('/#replays');
  await page.getByLabel('OPTCGSim log', { exact: true }).setInputFiles({
    name: 'combat.log',
    mimeType: 'text/plain',
    buffer: await readFile(LOG),
  });
  const games = page.getByRole('list', { name: 'Games in the OPTCGSim log' }).getByRole('listitem');
  await expect(games).toHaveCount(2);
  await expect(games.nth(0)).toContainText(/Rocks\.D\. ?Xebec vs Rocks\.D\. ?Xebec/);
  await expect(games.nth(0)).toContainText('You quit in turn 1');
  await expect(games.nth(0)).toContainText('1 turn');
  await expect(games.nth(1)).toContainText('You won: a hit with no Life left (worked out from Life)');
  await expect(games.nth(1)).toContainText('13 turns');

  await games.nth(1).getByRole('link').click();
  await expect(page).toHaveURL(/#replays\/optcgsim-2$/);
  const step = page.getByTestId('replay-step');
  const status = page.getByTestId('status');
  const bar = page.getByRole('navigation', { name: 'Replay controls' });
  await expect(step).toHaveText('Step 0 of 260');
  await expect(status).toHaveText('Setup · Replay');
  await expect(page.locator('.card.playable, button[data-move]')).toHaveCount(0);

  // Turn 3 is your second turn: the readable lines come one step at a time, the newest marked.
  await bar.getByRole('button', { name: 'Turn on' }).click();
  await bar.getByRole('button', { name: 'Turn on' }).click();
  await bar.getByRole('button', { name: 'Turn on' }).click();
  await expect(status).toHaveText(/^Turn 3 · Your second turn · /);
  const newest = page.locator('.log li.log-newest');
  await expect(newest).toHaveText(/You: Draw 1 Card/);
  // Through the battle to its result: the arrow from the attacker, then the powers and Attack Fails.
  for (let i = 0; i < 3; i++) await bar.getByRole('button', { name: 'Move on' }).click();
  await expect(newest).toHaveText('You: Rocks D. Xebec attacking Rocks D. Xebec');
  await expect(page.getByTestId('battle-arrow')).toBeVisible();
  for (let i = 0; i < 9; i++) await bar.getByRole('button', { name: 'Move on' }).click();
  await expect(newest).toHaveText('Attack Fails');
  await expect(page.getByTestId('battle-arrow')).toHaveCount(0);
  await bar.getByRole('button', { name: 'Move on' }).click();
  await expect(newest).toHaveText('You: Deploy Stussy');
  await expect(page.getByRole('region', { name: 'Your side' }).locator('[data-zone="character"] [data-card-id="OP17-054"]')).toHaveCount(1);
  await expect(page.getByTestId('my-don')).toHaveAccessibleName('Your DON!!: 0 active, 3 rested, 7 in the DON!! deck');

  await bar.getByRole('button', { name: 'End' }).click();
  await expect(step).toHaveText('Step 260 of 260');
  await expect(status).toHaveText('Turn 13 · Game over');
  await expect(page.getByTestId('their-life')).toHaveAccessibleName("The opponent's Life: 0");
  await expect(page.getByRole('dialog', { name: 'Game over' })).toHaveCount(0);

  // A Solo v Self log lets you see both hands; Show all cards opens the opponent's Life too.
  await bar.getByRole('button', { name: 'Turn back' }).click();
  await bar.getByRole('button', { name: 'Turn back' }).click();
  await expect(status).toHaveText(/^Turn 12 · The opponent's 6th turn · /);
  await bar.getByRole('switch', { name: 'Show all cards' }).check();
  await page.getByTestId('their-life').click();
  const life = page.getByRole('dialog', { name: "The opponent's Life" });
  await expect(life.locator('[data-card-id]')).not.toHaveCount(0);
  await life.getByRole('button', { name: 'Close' }).click();
  await expectBarClear(page);

  // The log stays open for the tab: back to the list, and the games are still there.
  await page.getByRole('link', { name: 'All replays' }).click();
  await expect(games).toHaveCount(2);
});

test('a dropped log opens, and a file that is not an OPTCGSim log is refused', async ({ page }) => {
  await page.goto('/#replays');
  const drop = async (name: string, text: string) => {
    const transfer = await page.evaluateHandle(
      ([n, t]) => {
        const data = new DataTransfer();
        data.items.add(new File([t], n, { type: 'text/plain' }));
        return data;
      },
      [name, text] as const,
    );
    await page.locator('main.replays').dispatchEvent('dragover', { dataTransfer: transfer });
    await page.locator('main.replays').dispatchEvent('drop', { dataTransfer: transfer });
  };
  await drop('notes.log', 'Just some notes.\n');
  await expect(page.getByRole('alert')).toHaveText('This file is not an OPTCGSim combat log.');
  await drop('combat.log', await readFile(LOG, 'utf8'));
  await expect(page.getByRole('list', { name: 'Games in the OPTCGSim log' }).getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

// Part optcgsim-review of the approved coaching plan: an OPTCGSim game gets
// the review's rule checks, with Previous and Next flagged and what the log
// showed. The real log flags none of your choices; in a copy whose turn 7
// battle line gives your Stussy 4000 power, not 5000, its attack is flagged.
test("an OPTCGSim game's review flags your attack into more power and finds it with Next flagged", async ({ page, isMobile }) => {
  const real = await readFile(LOG, 'utf8');
  const lines = real.split('\n');
  expect(lines[777]).toContain('[5000] vs');
  lines[777] = lines[777]!.replace('[5000] vs', '[4000] vs');
  const open = async (text: string) => {
    await page.goto('/#replays');
    await page.getByLabel('OPTCGSim log', { exact: true }).setInputFiles({ name: 'combat.log', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await page.getByRole('list', { name: 'Games in the OPTCGSim log' }).getByRole('listitem').nth(1).getByRole('link').click();
    await expect(page.getByTestId('replay-step')).toHaveText('Step 0 of 260');
    // A phone's side panel, where the review sits, opens from the Log button.
    if (isMobile) await page.getByRole('button', { name: 'Log' }).click();
  };
  const panel = page.getByRole('region', { name: 'Review' });

  await open(real);
  await expect(panel.getByTestId('review-summary')).toHaveText('Nothing flagged');
  await expect(panel.getByRole('button', { name: 'Next flagged' })).toHaveCount(0);

  await open(lines.join('\n'));
  await expect(panel.getByTestId('review-summary')).toHaveText('Flagged 1: 1 attack into more power');
  await expect(panel.getByTestId('review-note')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Next flagged' }).click();
  await expect(page.locator('.log li.log-newest')).toHaveText('You: Stussy attacking Rocks D. Xebec');
  await expect(page.getByTestId('status')).toHaveText(/^Turn 7 · /);
  await expect(panel.getByTestId('review-note')).toHaveText(
    "Flagged You attacked into a card with more power, so the attack could not land. Miss Buckingham Stussy had 4000 power against Rocks.D.Xebec's 5000 before the opponent answered; the log's battle line reads 4000 vs 7000.",
  );
  await expect(panel.getByRole('button', { name: 'Next flagged' })).toBeDisabled();
  await expect(panel.getByRole('button', { name: 'Previous flagged' })).toBeDisabled();
  // You hold nine cards here, and the card on top of your trash has a long
  // name, which once wrapped to five lines and pushed your hand under the bar.
  // On a phone the review opens over the board from Log, so it is closed first.
  await expect(page.locator('.hand-mine .card')).toHaveCount(9);
  await expect(page.getByRole('button', { name: 'Your trash: 4 cards' })).toContainText("There's No Authority in the World That Lasts Forever!!!");
  if (isMobile) await page.locator('.sidebar-close').click();
  await expectBarClear(page);
});
