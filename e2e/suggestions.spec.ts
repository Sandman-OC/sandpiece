// The Suggestions panel's journey, from the card-play suggestions part of the
// coaching plan: off by default, turned on in Play's setup or the top bar, it
// shows beside the board the computer's likely deck types and the player's
// top 3 plays from Pro's search of the player's own seat, edges the card the
// top play uses, clears when the player moves, and marks the game in
// Replays. On an iPhone held sideways a Plays button opens it, covering no card.
import { expect, test, type Locator, type Page } from '@playwright/test';

test.setTimeout(5 * 60_000);
test.use({ actionTimeout: 15_000 });

// The first plays come from the search's first update, sent after 1.5 seconds
// of searching; a slow browser takes longer to reach it.
const PLAYS_TIMEOUT = 60_000;

async function send(page: Page, button: Locator) {
  const game = page.locator('.game');
  const before = await game.getAttribute('data-snapshot');
  await button.click();
  await expect(game).not.toHaveAttribute('data-snapshot', before!);
}

/** Starts a game against Rocks.D.Xebec's tournament lists, which split into three deck types. */
async function startAgainstRocks(page: Page, seed: string, suggestions: boolean) {
  await page.goto('/?pace=0#play');
  const setupSwitch = page.getByRole('switch', { name: /Suggestions/ });
  await expect(setupSwitch).not.toBeChecked();
  await page.getByLabel("The computer's deck").selectOption('field');
  await expect(page.getByRole('combobox', { name: 'Leader', exact: true })).toHaveValue('OP17-039');
  if (suggestions) await setupSwitch.check();
  await page.getByLabel('Seed').fill(seed);
  await page.getByRole('button', { name: 'Start game' }).click();
}

/** Keeps the opening hand and starts the game, reaching the player's first main phase. */
async function reachFirstTurn(page: Page) {
  await send(page, page.locator('button[data-move="keepHand"]'));
  await send(page, page.locator('button[data-move="startGame"]'));
  await expect(page.getByTestId('status')).toHaveText(/^Turn 1 · Your first turn · Main phase · Your move/);
}

async function concede(page: Page) {
  await page.getByRole('button', { name: 'Concede…' }).click();
  await send(page, page.getByRole('group', { name: 'Concede this game?' }).getByRole('button', { name: 'Concede' }));
}

test('Suggestions start off; on, they show deck types and three plays from Pro, edge the top play, clear on a move and mark the replay', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'iphone-webkit', 'The phone opens the panel from its Plays button; the test below covers it.');
  await page.goto('/?pace=0#play');
  await page.evaluate(() => localStorage.clear());

  // A game with Suggestions off shows no panel, and its replay is not marked.
  await startAgainstRocks(page, 'suggest-off', false);
  await reachFirstTurn(page);
  const topSwitch = page.locator('.topbar').getByRole('switch', { name: 'Suggestions' });
  await expect(topSwitch).not.toBeChecked();
  await expect(page.getByTestId('plays')).toHaveCount(0);
  await concede(page);

  await page.getByRole('button', { name: 'New game' }).first().click();
  // This seed's opening hand holds at least three different plays on the first
  // turn; a card played into another slot is the same play, so some hands hold fewer.
  await startAgainstRocks(page, 'suggest-shot', true);
  const plays = page.getByTestId('plays');
  await expect(plays).toContainText("Sandpiece's Pro's view, not a proven best.");
  // The computer's likely deck types for its Leader, before any of its cards is seen.
  await expect(plays.getByRole('heading', { name: /^Their deck: Rocks\.D\.Xebec · \d+ lists$/ })).toBeVisible();
  await expect(plays.getByTestId('deck-type')).toHaveCount(3);
  await expect(plays.getByTestId('deck-type').first()).toHaveText(/\d+ lists.*\d+%/);
  await expect(plays.getByText('Confirmed', { exact: true })).toHaveCount(0);

  await reachFirstTurn(page);
  const listed = plays.getByTestId('play');
  await expect(listed).toHaveCount(3, { timeout: PLAYS_TIMEOUT });
  await expect(listed.first()).toContainText(/(Best in \d+ of \d+ guesses|Wins in every guess|Not yet weighed in a guess)/);
  // Review finding: the plays and the card zoom left the game log only its
  // heading. It keeps room for its 8em row (board.css), several lines.
  expect((await page.getByRole('region', { name: 'Game log' }).boundingBox())!.height).toBeGreaterThanOrEqual(100);

  // The card the top play uses is edged, unless the top play uses no card, such as ending the turn.
  const top = await page.evaluate(() => document.querySelector('[data-testid="play"] .play-move')?.textContent ?? '');
  await expect(page.locator('.card[data-suggested]')).toHaveCount(/^End /.test(top) ? 0 : 1);

  // The top bar's switch turns the panel off and on again mid-game.
  await expect(topSwitch).toBeChecked();
  await topSwitch.uncheck();
  await expect(plays).toHaveCount(0);
  await expect(page.locator('.card[data-suggested]')).toHaveCount(0);
  await topSwitch.check();
  await expect(listed).toHaveCount(3, { timeout: PLAYS_TIMEOUT });

  // A move clears the plays for the position before it.
  await send(page, page.locator('button[data-move="endTurn"]'));
  await expect(listed).toHaveCount(0);
  await concede(page);

  await page.goto('/#replays');
  const rows = page.locator('.replay-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).getByTestId('replay-suggested')).toHaveText('With suggestions');
  await expect(rows.nth(1).getByTestId('replay-suggested')).toHaveCount(0);
});

test('on an iPhone held sideways the Plays button opens the suggestions over the board, covering no card', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone-webkit', 'The Plays button is the phone layout’s.');
  await page.goto('/?pace=0#play');
  await page.evaluate(() => localStorage.clear());
  // Review finding: the switch and the Plays button took the status line's
  // room and pushed the player's side down the screen. The top bar is as tall
  // with Suggestions on as with them off, on the same deal and turn.
  const topbar = page.locator('.topbar');
  await startAgainstRocks(page, 'suggest-phone', false);
  await reachFirstTurn(page);
  const without = (await topbar.boundingBox())!.height;
  await concede(page);
  await page.getByRole('button', { name: 'New game' }).first().tap();
  await startAgainstRocks(page, 'suggest-phone', true);
  await reachFirstTurn(page);
  const button = page.getByRole('button', { name: 'Plays', exact: true });
  await expect(button).toBeVisible();
  // Plays takes the Log button's place, and the switch moves to the side panel.
  await expect(page.getByRole('button', { name: 'Log', exact: true })).toBeHidden();
  await expect(topbar.getByRole('switch', { name: 'Suggestions' })).toBeHidden();
  expect((await topbar.boundingBox())!.height).toBe(without);
  // The button covers no card on the board.
  const box = (await button.boundingBox())!;
  for (const card of await page.locator('.table .card').all()) {
    const c = await card.boundingBox();
    if (!c) continue;
    const overlaps = box.x < c.x + c.width && c.x < box.x + box.width && box.y < c.y + c.height && c.y < box.y + box.height;
    expect(overlaps, 'the Plays button covers a card').toBe(false);
  }
  const plays = page.getByTestId('plays');
  await expect(plays).toBeHidden();
  await button.tap();
  await expect(plays).toBeVisible();
  await expect(plays.getByTestId('play')).toHaveCount(3, { timeout: PLAYS_TIMEOUT });
  // The game log stays below the plays, as the Log button would have shown it.
  await expect(page.getByRole('region', { name: 'Game log' })).toBeVisible();
  const panel = page.getByRole('complementary', { name: 'Suggested plays, card and game log' });
  // Review finding: with Log's button gone, Plays must still show a card
  // picked in the log. The computer's turn leaves its cards in the log.
  await panel.getByRole('button', { name: 'Close' }).tap();
  await send(page, page.locator('button[data-move="endTurn"]'));
  await expect(page.getByTestId('status')).toHaveText(/^Turn 3 · Your second turn · Main phase · Your move/, { timeout: 60_000 });
  // Review finding: a card tapped on the board stayed in the zoom, pushing
  // the plays out of the Plays view. Opening Plays drops it.
  await page.locator('.side.theirs [data-zone="leader"] .card').tap();
  await button.tap();
  await expect(page.getByRole('region', { name: 'Card zoom' })).toBeHidden();
  await panel.locator('button.log-entry').last().tap();
  await expect(page.getByRole('region', { name: 'Card zoom' }).getByRole('heading')).not.toBeEmpty();
  await expect(plays).toBeVisible();
  // Review finding: with the zoom open the plays scrolled below the panel's fold.
  await expect(plays.getByTestId('play').first()).toBeInViewport({ timeout: PLAYS_TIMEOUT });
  await expect(page.getByRole('region', { name: 'Game log' })).toBeVisible();
  // The panel's own switch turns Suggestions off, and the Log button comes back.
  await panel.getByRole('switch', { name: 'Suggestions' }).tap();
  await expect(plays).toHaveCount(0);
  await expect(button).toBeHidden();
  await expect(page.getByRole('button', { name: 'Log', exact: true })).toBeVisible();
  await page.getByRole('complementary', { name: 'Card and game log' }).getByRole('button', { name: 'Close' }).tap();
  await expect(page.getByRole('region', { name: 'Game log' })).toBeHidden();
});

test('a bot worker that fails in a game below Pro stops only the suggestions, and the game plays on', async ({ page }, info) => {
  test.skip(info.project.name === 'iphone-webkit', 'The fault is the same on any screen; the desktop panel shows it without a button.');
  // Review finding: a fault in the workers serving only the panel ended the game.
  // Every bot worker the page starts fails as it loads.
  await page.addInitScript(() => {
    const Real = window.Worker;
    window.Worker = class extends Real {
      constructor(url: string | URL, options?: WorkerOptions) {
        if (options?.name !== 'sandpiece-bot') super(url, options);
        else super(URL.createObjectURL(new Blob(['throw new Error("test fault")'], { type: 'text/javascript' })), options);
      }
    };
  });
  await page.goto('/?pace=0#play');
  await page.evaluate(() => localStorage.clear());
  await startAgainstRocks(page, 'suggest-shot', true);
  await reachFirstTurn(page);
  const plays = page.getByTestId('plays');
  await expect(plays.getByRole('alert')).toContainText(/^The search stopped with an error: .*test fault/);
  // The panel says so after the next snapshots too, and the computer plays its turn.
  await send(page, page.locator('button[data-move="endTurn"]'));
  await expect(page.getByTestId('status')).toHaveText(/^Turn 3 · Your second turn · Main phase · Your move/, { timeout: 60_000 });
  await expect(page.getByText(/The game stopped/)).toHaveCount(0);
  await expect(plays.getByRole('alert')).toContainText('test fault');
  await expect(plays.getByTestId('deck-type')).toHaveCount(3);
});
