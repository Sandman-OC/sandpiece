// The approved replay plan's journey: a short game against the computer is
// kept, its replay opens from the game-over dialog, and the replay bar steps
// through it on a read-only board, on a computer and on an iPhone held
// sideways. Also from the plan: the list's facts, Show all cards, download
// and open a replay file, delete, and a replay a later version cannot finish.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.setTimeout(4 * 60_000);
test.use({ actionTimeout: 15_000 });

async function send(page: Page, button: Locator) {
  const game = page.locator('.game');
  const before = await game.getAttribute('data-snapshot');
  await button.click();
  await expect(game).not.toHaveAttribute('data-snapshot', before!);
}

/** Plays from the deal to the player's turn `turns`, ending each turn and declining every prompt, then concedes. */
async function shortGame(page: Page, seed: string, turns: number) {
  await page.goto('/?pace=0#play');
  await page.getByLabel('Seed').fill(seed);
  await page.getByRole('button', { name: 'Start game' }).click();
  await send(page, page.locator('button[data-move="keepHand"]'));
  const prompt = page.getByRole('region', { name: 'Your decision' });
  const next = page.locator('button[data-move="endTurn"], button[data-move="startGame"]');
  const status = page.getByTestId('status');
  for (;;) {
    await expect(prompt.or(next.first())).toBeVisible();
    if (new RegExp(`^Turn ${turns} · Your`).test((await status.textContent()) ?? '')) break;
    // A pick is declined; a question such as a [Trigger] takes its first answer.
    const decline = prompt.getByRole('button', { name: /choose none|no block/i }).or(prompt.locator('.prompt-options button'));
    await send(page, (await prompt.isVisible()) ? decline.first() : next.first());
  }
  await page.getByRole('button', { name: 'Concede…' }).click();
  await send(page, page.getByRole('group', { name: 'Concede this game?' }).getByRole('button', { name: 'Concede' }));
  await expect(page.getByRole('dialog', { name: 'Game over' })).toBeVisible();
}

async function stepCount(page: Page): Promise<{ at: number; of: number }> {
  const text = (await page.getByTestId('replay-step').textContent()) ?? '';
  const [, at, of] = text.match(/^Step (\d+) of (\d+)$/) ?? [];
  return { at: Number(at), of: Number(of) };
}

/** The replay bar fits the screen, shows each button's whole label and covers no card. */
async function expectBarClear(page: Page, isMobile: boolean) {
  const bar = page.getByRole('navigation', { name: 'Replay controls' });
  const viewport = page.viewportSize()!;
  const barBox = (await bar.boundingBox())!;
  expect(barBox.y + barBox.height).toBeLessThanOrEqual(viewport.height + 0.5);
  expect(barBox.x + barBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
  const cards = await page.locator('.table .card').evaluateAll((all) => all.map((c) => c.getBoundingClientRect().toJSON()));
  for (const box of cards) {
    const clear = box.bottom <= barBox.y + 0.5 || box.top >= barBox.y + barBox.height - 0.5;
    expect(clear, `a card at ${JSON.stringify(box)} overlaps the replay bar at ${JSON.stringify(barBox)}`).toBe(true);
  }
  if (isMobile) {
    const whole = await bar.getByRole('button').evaluateAll((all) => all.map((b) => b.scrollWidth <= b.clientWidth + 1));
    expect(whole.every(Boolean), 'every replay button shows its whole label').toBe(true);
  }
}

test('a short game is kept, and its replay opens from the game-over dialog and steps through it', async ({ page, isMobile }) => {
  await shortGame(page, 'replay-e2e', 3);
  await page.getByRole('dialog', { name: 'Game over' }).getByRole('button', { name: 'Watch replay' }).click();
  await expect(page).toHaveURL(/#replays\/.+/);

  const status = page.getByTestId('status');
  const bar = page.getByRole('navigation', { name: 'Replay controls' });
  await expect(page.getByTestId('replay-step')).toHaveText(/^Step 0 of \d+$/);
  const { of: last } = await stepCount(page);
  // The deal, two opening hands, three turns ended or started and the concession.
  expect(last).toBeGreaterThan(5);
  // The board takes no moves: nothing is playable and no move button is drawn.
  await expect(page.locator('.card.playable, button[data-move]')).toHaveCount(0);

  // The phone hides the sidebar log, so the log is read by class.
  const newest = page.locator('.log li.log-newest');
  await bar.getByRole('button', { name: 'Move on' }).click();
  await expect(page.getByTestId('replay-step')).toHaveText(`Step 1 of ${last}`);
  await expect(newest.first()).toBeAttached();
  await expect(newest.first()).toContainText('You keep your opening hand.');

  await bar.getByRole('button', { name: 'Turn on' }).click();
  await expect(status).toHaveText(/^Turn 1 · Your first turn · .+ · Replay$/);
  await bar.getByRole('button', { name: 'Turn on' }).click();
  await expect(status).toHaveText(/^Turn 2 · The computer's first turn · .+ · Replay$/);
  const turn2 = (await stepCount(page)).at;
  await bar.getByRole('button', { name: 'Move on' }).click();
  await bar.getByRole('button', { name: 'Turn back' }).click();
  await expect(page.getByTestId('replay-step')).toHaveText(`Step ${turn2} of ${last}`);
  await bar.getByRole('button', { name: 'Move back' }).click();
  await expect(status).toHaveText(/^Turn 1 · /);

  await bar.getByRole('button', { name: 'End' }).click();
  await expect(page.getByTestId('replay-step')).toHaveText(`Step ${last} of ${last}`);
  await expect(status).toHaveText('Turn 3 · Game over');
  await expect(newest.last()).toContainText('You concede.');
  if (isMobile) {
    // The phone's log opens at the newest line.
    await page.getByRole('button', { name: 'Log' }).click();
    await expect(newest.last()).toBeInViewport();
    await page.locator('.sidebar-close').click();
  }
  await expect(page.getByRole('dialog', { name: 'Game over' })).toHaveCount(0);

  // As the player saw it, then with all cards: the computer's hand face up and its Life open to read.
  await expect(page.locator('.hand-theirs [data-card-id]')).toHaveCount(0);
  await bar.getByRole('switch', { name: 'Show all cards' }).check();
  expect(await page.locator('.hand-theirs [data-card-id]').count()).toBeGreaterThan(0);
  // Kept as short as a card back, each card shows its drawn cost and name in
  // place of its picture, of which only a strip of art would show.
  const shown = page.locator('.hand-theirs [data-card-id]').first();
  await expect(shown.locator('.face-cost')).toHaveText(/^\d+$/);
  await expect(shown.locator('.face-name')).toBeVisible();
  await expect(page.locator('.hand-theirs [data-card-id] img:visible')).toHaveCount(0);
  await expectBarClear(page, isMobile);
  await page.getByTestId('their-life').click();
  const life = page.getByRole('dialog', { name: "The computer's Life" });
  expect(await life.locator('[data-card-id]').count()).toBe(5);
  await life.getByRole('button', { name: 'Close' }).click();
  await bar.getByRole('switch', { name: 'Show all cards' }).uncheck();
  await expect(page.locator('.hand-theirs [data-card-id]')).toHaveCount(0);

  // The trash still opens.
  await page.getByRole('button', { name: /^Your trash/ }).click();
  await expect(page.getByRole('dialog', { name: 'Your trash' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Your trash' }).getByRole('button', { name: 'Close' }).click();

  await bar.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('replay-step')).toHaveText(`Step 0 of ${last}`);

  await expectBarClear(page, isMobile);

  // The list names the game.
  await page.getByRole('link', { name: 'All replays' }).click();
  const row = page.locator('.replay-row').first();
  await expect(row).toContainText('vs');
  await expect(row).toContainText('Easy');
  await expect(row).toContainText('The computer won');
  await expect(row).toContainText('3 turns');

  // Download it, delete it, and open the file again.
  const [file] = await Promise.all([page.waitForEvent('download'), row.getByRole('button', { name: 'Download' }).click()]);
  expect(file.suggestedFilename()).toMatch(/^sandpiece-replay-\d{4}-\d\d-\d\d-\d{4}\.json$/);
  const path = await file.path();
  await row.getByRole('button', { name: 'Delete…' }).click();
  await row.getByRole('group', { name: 'Delete this replay?' }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('.replay-row')).toHaveCount(0);
  await page.getByLabel('Replay file').setInputFiles(path);
  await expect(page.getByTestId('replay-step')).toHaveText(`Step 0 of ${last}`);
  expect(JSON.parse(await readFile(path, 'utf8')).commands).toHaveLength(last);
});

test('a replay with a move this version refuses stops there and says it came from an older version', async ({ page }) => {
  await shortGame(page, 'replay-e2e-old', 1);
  const saved = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('sandpiece:replay:'))!;
    return JSON.parse(localStorage.getItem(key)!);
  });
  // The player's opening-hand decision a second time, as move 4.
  const keep = saved.commands.find((c: { type: string }) => c.type === 'keepHand');
  saved.commands.splice(3, 0, keep);
  saved.id = 'older';
  saved.version = '0.0.9 (an older build)';
  await page.goto('/#replays');
  await page.getByLabel('Replay file').setInputFiles({ name: 'older.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) });
  await expect(page.getByTestId('replay-step')).toHaveText('Step 0 of 3');
  await expect(page.getByRole('navigation', { name: 'Replay controls' }).getByRole('alert')).toHaveText(
    'This replay came from an older version of Sandpiece (0.0.9 (an older build)). This version refuses its move 4, so the replay stops at step 3.',
  );
  await page.getByRole('button', { name: 'End' }).click();
  await expect(page.getByTestId('replay-step')).toHaveText('Step 3 of 3');
});

// A hand longer than a computer window's row of cards once wrapped to a second
// row under the replay bar. Here both seats of the review fixture's match only
// end their turns, so at the end you hold 20 cards and the computer 20.
test('a long hand keeps to one row above the replay bar', async ({ page, isMobile }) => {
  const record = JSON.parse(await readFile(new URL('../test/fixtures/replay-poor-attack.json', import.meta.url), 'utf8'));
  record.id = 'long-hand';
  record.result = null;
  record.commands = [
    { type: 'keepHand', seat: 'south' },
    { type: 'keepHand', seat: 'north' },
    { type: 'startGame', seat: 'south' },
    ...Array.from({ length: 30 }, (_, i) => ({ type: 'endTurn', seat: i % 2 ? 'north' : 'south' })),
  ];
  await page.goto('/#replays');
  await page.getByLabel('Replay file').setInputFiles({ name: 'long.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(record)) });
  const bar = page.getByRole('navigation', { name: 'Replay controls' });
  await bar.getByRole('button', { name: 'End' }).click();
  await expect(page.getByTestId('replay-step')).toHaveText('Step 33 of 33');
  await expect(page.locator('.hand-mine .card')).toHaveCount(20);
  await bar.getByRole('switch', { name: 'Show all cards' }).check();
  await expect(page.locator('.hand-theirs [data-card-id]')).toHaveCount(20);
  await expectBarClear(page, isMobile);
  // A phone's hand scrolls sideways instead (board.css).
  if (isMobile) return;
  const table = (await page.locator('.table').boundingBox())!;
  for (const hand of ['.hand-mine', '.hand-theirs']) {
    const boxes = await page.locator(`${hand} .card`).evaluateAll((all) => all.map((c) => c.getBoundingClientRect().toJSON()));
    for (const box of boxes) {
      expect(box.top, `every card of ${hand} is on one row`).toBeCloseTo(boxes[0].top, 0);
      expect(box.left, `a card of ${hand} at ${JSON.stringify(box)} is inside the table`).toBeGreaterThanOrEqual(table.x - 0.5);
      expect(box.right, `a card of ${hand} at ${JSON.stringify(box)} is inside the table`).toBeLessThanOrEqual(table.x + table.width + 0.5);
    }
  }
});

// The coaching plan's replay-review part: a fixture replay with one attack
// into a stronger card (test/fixtures/replay-poor-attack.json, see
// test/review.test.ts) is reviewed on the page's bot workers; the poor attack
// is flagged and found with Next flagged, Show all cards changes nothing the
// review says, the review stays with the replay after a reload, its file
// carries it, and a stopped review keeps what it did.
test('a replay is reviewed move by move, its poor attack flagged, and the review is kept', async ({ page, isMobile }) => {
  const fixture = await readFile(new URL('../test/fixtures/replay-poor-attack.json', import.meta.url), 'utf8');
  await page.goto('/?reviewsteps=30#replays');
  await page.getByLabel('Replay file').setInputFiles({ name: 'poor.json', mimeType: 'application/json', buffer: Buffer.from(fixture) });
  await expect(page.getByTestId('replay-step')).toHaveText(/^Step 0 of \d+$/);
  const bar = page.getByRole('navigation', { name: 'Replay controls' });
  const panel = page.getByRole('region', { name: 'Review' });
  // A phone's side panel, where the review sits, opens from the Log button.
  const openPanel = async () => {
    if (isMobile) await page.getByRole('button', { name: 'Log' }).click();
  };
  await openPanel();
  await panel.getByRole('button', { name: 'Review…' }).click();
  await panel.getByRole('button', { name: /^Quick review/ }).click();
  const summary = panel.getByTestId('review-summary');
  await expect(panel.getByRole('button', { name: 'Review again…' })).toBeVisible({ timeout: 120_000 });
  await expect(summary).toHaveText(/^Best \d+, Close \d+, Costly \d+; 1 missed a rule check$/);

  await panel.getByRole('button', { name: 'Next flagged' }).click();
  const note = panel.getByTestId('review-note');
  // Flagged moves come in game order; the poor attack is on turn 3, before any other.
  await expect(note).toContainText('You attacked into a card with more power');
  const seen = await note.textContent();
  if (isMobile) await page.locator('.sidebar-close').click();
  await bar.getByRole('switch', { name: 'Show all cards' }).check();
  await openPanel();
  await expect(note).toHaveText(seen!);
  if (isMobile) await page.locator('.sidebar-close').click();
  await bar.getByRole('switch', { name: 'Show all cards' }).uncheck();
  await expectBarClear(page, isMobile);

  await openPanel();
  const marks = await summary.textContent();
  await page.reload();
  await expect(page.getByTestId('replay-step')).toHaveText(/^Step 0 of \d+$/);
  await openPanel();
  await expect(summary).toHaveText(marks!);

  await page.goto('/#replays');
  const row = page.locator('.replay-row').first();
  const [file] = await Promise.all([page.waitForEvent('download'), row.getByRole('button', { name: 'Download' }).click()]);
  const shared = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(shared.format).toBe(2);
  expect(shared.review.moves.length).toBe(shared.review.total);

  // A deep review stopped part way keeps the decisions it reviewed and offers to go on.
  await page.goto('/?reviewsteps=2400#replays/poor-attack');
  await openPanel();
  await panel.getByRole('button', { name: 'Review again…' }).click();
  await panel.getByRole('button', { name: /^Deep review/ }).click();
  await expect(panel.getByTestId('review-progress')).toHaveText(/Deep review: [1-9]\d* of \d+ decisions/, { timeout: 120_000 });
  await panel.getByRole('button', { name: 'Stop' }).click();
  await expect(summary).toContainText(/\(\d+ of \d+ reviewed\)/);
  await panel.getByRole('button', { name: 'Review again…' }).click();
  await expect(panel.getByRole('button', { name: /^Continue deep review/ })).toBeVisible();
});
