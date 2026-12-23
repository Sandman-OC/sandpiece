// Whole games against the easy computer, played through the board as a
// person would, to a finish: the approved plan's board journey. Along the way
// it checks that the computer's hand never reaches the page, that the zoom
// reads a card, and that restarting a seed deals the same opening hand.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { STORAGE_KEY } from '../src/deck/storage.ts';
import st03 from '../src/deck/starters/st03.ts';
import { hold } from './touch.ts';

// With the default decks and the moves below, these seeds' games between them
// ask the player for every kind of prompt the goal names but a choice of
// options: effect targets, a pick from the top of the deck, an order for
// cards, a blocker, a counter and a [Trigger]. The computer's choices decide
// which prompts come up, so these seeds change whenever the computer does.
const SEEDS = ['s1', 's2', 's3', 's4'];
const PROMPT_KINDS = [
  /^selectTargets: .* chooses its target/,
  /^selectCards: .* looks at the top/,
  /^orderCards: /,
  /^selectCards: You may block/,
  /^selectCards: You take the Counter step/,
  /^confirm: .*\[Trigger\]/,
];
// A game against the easy computer takes under a hundred clicks; this is a hang guard.
const MAX_STEPS = 1500;

test.setTimeout(12 * 60_000);
test.use({ actionTimeout: 15_000 });

// Clicks a button that sends a move, then waits for the game's answer: every
// move sent brings back at least one snapshot, refused or not.
async function send(page: Page, button: Locator) {
  const game = page.locator('.game');
  const before = await game.getAttribute('data-snapshot');
  await button.click();
  await expect(game).not.toHaveAttribute('data-snapshot', before!);
}

async function visible(locator: Locator): Promise<boolean> {
  return (await locator.count()) > 0 && (await locator.first().isVisible());
}

async function handIds(page: Page): Promise<string[]> {
  return page.locator('.hand-mine [data-card-id]').evaluateAll((cards) => cards.map((c) => c.getAttribute('data-card-id')!));
}

// Answers the engine's prompt the way that exercises the most: use a card
// when one may be used (a blocker, a counter, an effect's target), put a
// card later when ordering, take the first option otherwise.
async function answerPrompt(page: Page, prompt: Locator) {
  const kind = await prompt.getAttribute('data-prompt-kind');
  if (kind === 'orderCards') {
    const later = prompt.getByRole('button', { name: /later$/ }).first();
    if (await later.isEnabled()) await later.click();
    return send(page, prompt.getByRole('button', { name: 'Confirm order' }));
  }
  if (kind === 'selectTargets' || kind === 'selectCards' || kind === 'costPayment') {
    const confirm = prompt.getByRole('button', { name: /^Confirm/ });
    // Cards first; a choice that is not a card (No block) only if no card completes the pick.
    for (const kind of ['card', 'option-chip']) {
      const options = prompt.locator(`.prompt-cards button.${kind}:not([disabled])`);
      for (let i = 0; i < (await options.count()) && !(await confirm.isEnabled()); i++) await options.nth(i).click();
    }
    if (await confirm.isEnabled()) return send(page, confirm);
    return send(page, prompt.getByRole('button', { name: /choose none|no block/i }));
  }
  return send(page, prompt.locator('.prompt-options button').first());
}

// One main-phase move, in the order a simple player would make them: play
// a card, give DON!! to the Leader, attack the Leader, then end the turn.
// Moves the engine refused this turn are not tried again.
async function mainMove(page: Page, tried: Set<string>): Promise<boolean> {
  for (const [area, move] of [
    ['.hand-mine', 'playCard'],
    ['.field-mine [data-zone="leader"]', 'attachDon'],
    ['.field-mine', 'declareAttack'],
  ] as const) {
    const cards = page.locator(`${area} .card.playable`);
    for (let i = 0; i < (await cards.count()); i++) {
      const card = cards.nth(i);
      const key = `${move}:${await card.getAttribute('data-card-id')}:${i}`;
      if (tried.has(key)) continue;
      await card.click();
      const button =
        move === 'declareAttack'
          ? page.locator('.selected-actions button[data-move="declareAttack"]', { hasText: 'Attack the Leader' })
          : page.locator(`.selected-actions button[data-move="${move}"]`);
      tried.add(key);
      if (await visible(button)) {
        await send(page, button.first());
        return true;
      }
      await page.locator('.selected-actions').getByRole('button', { name: 'Cancel' }).click();
    }
  }
  return false;
}

// Plays one game on the board to its finish and returns the prompts the player answered.
async function playGame(page: Page, isMobile: boolean, seed: string) {
  // A fresh load: going to the same address from a game would keep the game.
  await page.goto('about:blank');
  await page.goto('/?pace=0#play');
  await page.getByLabel('Seed').fill(seed);
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByTestId('seed')).toHaveText(seed);

  const keep = page.locator('button[data-move="keepHand"]');
  await expect(keep).toBeVisible();
  const openingHand = await handIds(page);
  expect(openingHand).toHaveLength(5);

  // The card zoom reads the card under the pointer, or on a phone the card
  // pressed and held.
  const first = page.locator('.hand-mine .card').first();
  if (isMobile) {
    await hold(page, first);
    const held = page.getByRole('dialog', { name: 'Enlarged card' });
    await expect(held.getByRole('heading')).not.toBeEmpty();
    await held.getByRole('button', { name: 'Close' }).click();
    await expect(held).toBeHidden();
  } else {
    await first.hover();
    await expect(page.getByRole('region', { name: 'Card zoom' }).getByRole('heading')).not.toBeEmpty();
  }

  const gameOver = page.getByRole('dialog', { name: 'Game over' });
  const prompt = page.getByRole('region', { name: 'Your decision' });
  let tried = new Set<string>();
  let turn = '';
  let steps = 0;
  const answered = new Set<string>();
  for (; steps < MAX_STEPS; steps++) {
    if (await visible(gameOver)) break;
    // The computer's hand is drawn as backs only: no card id reaches the page.
    expect(await page.locator('.hand-theirs [data-card-id]').count()).toBe(0);
    const status = (await page.getByTestId('status').textContent()) ?? '';
    if (status !== turn) {
      turn = status;
      tried = new Set();
    }
    if (await visible(prompt)) {
      answered.add(`${await prompt.getAttribute('data-prompt-kind')}: ${await prompt.getByRole('heading').textContent()}`);
      await answerPrompt(page, prompt);
    } else if (await visible(page.locator('button[data-move="keepHand"]'))) {
      await send(page, page.locator('button[data-move="keepHand"]'));
    } else if (await visible(page.locator('button[data-move="startGame"]'))) {
      await send(page, page.locator('button[data-move="startGame"]'));
    } else if (await visible(page.locator('button[data-move="endTurn"]'))) {
      if (!(await mainMove(page, tried))) await send(page, page.locator('button[data-move="endTurn"]'));
    } else {
      // The computer is moving; wait until the player has something to do.
      await expect(page.locator('section[aria-label="Your decision"], button[data-move], .game-over').first()).toBeVisible();
    }
  }
  await expect(gameOver).toBeVisible();
  await expect(gameOver.getByRole('heading')).toHaveText(/^(You win|The computer wins)$/);
  await expect(gameOver.getByTestId('finish-reason')).toHaveText(/^(You|The computer) took damage with no Life left\.$/);
  // The log names the players "You" and "The computer", and logs each battle's result.
  // The phone hides the sidebar log, so it is read by class; textContent reads hidden text too.
  const log = page.locator('.log');
  expect(await log.textContent()).not.toMatch(/\b(Player|Computer)\b/);
  expect(await log.locator('.log-result').count()).toBeGreaterThan(0);
  console.log(`${seed} finished in ${steps} steps: ${await gameOver.getByRole('heading').textContent()}`);
  return { answered: [...answered], openingHand };
}

test('whole games against the easy computer play to a finish', async ({ page, isMobile }) => {
  const answered: string[] = [];
  let openingHand: string[] = [];
  for (const seed of SEEDS) {
    if (PROMPT_KINDS.every((kind) => answered.some((p) => kind.test(p)))) break;
    const game = await playGame(page, isMobile, seed);
    answered.push(...game.answered);
    openingHand = game.openingHand;
  }
  for (const expected of PROMPT_KINDS) {
    expect(answered.some((p) => expected.test(p)), `a prompt matching ${expected} was answered`).toBe(true);
  }

  // Restarting the seed deals the same opening hand again.
  await page.getByRole('dialog', { name: 'Game over' }).getByRole('button', { name: 'Restart this seed' }).click();
  await expect(page.locator('button[data-move="keepHand"]')).toBeVisible();
  expect(await handIds(page)).toEqual(openingHand);
});

test("a starter deck and the player's saved deck can be chosen for a game", async ({ page }) => {
  // The ST-03 list saved as the deck builder saves a deck.
  const entries = [...st03.matchAll(/(\d+)x(\S+)/g)].map(([, count, cardId]) => ({ cardId: cardId!, count: Number(count) }));
  const leader = entries.find((e) => e.cardId === 'ST03-001')!;
  const saved = { id: 'deck-e2e', name: 'My Crocodile deck', leader: leader.cardId, main: entries.filter((e) => e !== leader) };
  await page.addInitScript(([key, deck]) => localStorage.setItem(key, JSON.stringify([deck])), [STORAGE_KEY, saved] as const);
  await page.goto('/?pace=0#play');
  await page.getByLabel('Your deck').selectOption({ label: 'ST-01 Straw Hat Crew' });
  await page.getByLabel("The computer's deck").selectOption({ label: 'My Crocodile deck' });
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.locator('button[data-move="keepHand"]')).toBeVisible();
  await expect(page.locator('.field-mine [data-zone="leader"] [data-card-id]')).toHaveAttribute('data-card-id', 'ST01-001');
  await expect(page.locator('.field-theirs [data-zone="leader"] [data-card-id]')).toHaveAttribute('data-card-id', 'ST03-001');
});

// SAND-20's findings on the board: the turn line names whose own turn it is
// and says why a first turn has no attacks (rule 6-5-6-1), and a player may
// concede at any time (rule 1-2-3).
test("going second, the player's first turn is labelled and explains why it has no attacks, and conceding ends the game", async ({
  page,
}) => {
  await page.goto('/?pace=0#play');
  await page.getByLabel('Seed').fill('rules-1');
  await page.getByRole('radio', { name: 'Second' }).check();
  await page.getByRole('button', { name: 'Start game' }).click();
  await send(page, page.locator('button[data-move="keepHand"]'));
  await expect(page.locator('button[data-move="endTurn"]')).toBeVisible();
  await expect(page.getByTestId('status')).toHaveText('Turn 2 · Your first turn · Main phase · Your move');
  await expect(page.getByTestId('first-turn')).toHaveText(/^No attacks on your first turn/);

  await page.getByRole('button', { name: 'Concede…' }).click();
  await send(page, page.getByRole('group', { name: 'Concede this game?' }).getByRole('button', { name: 'Concede' }));
  const gameOver = page.getByRole('dialog', { name: 'Game over' });
  await expect(gameOver.getByRole('heading')).toHaveText('The computer wins');
  await expect(gameOver.getByTestId('finish-reason')).toHaveText('You conceded.');
});

// The battle display picked after studying how OPTCGSim shows an attack: an
// arrow from the attacker to its target with both powers on badges, the step
// named in large type, and the battle's result in the log once it is over.
test("the computer's attack draws an arrow with both powers and names the step, and the log gives its result", async ({ page }) => {
  await page.goto('/?pace=0#play');
  await page.getByLabel('Seed').fill('s1');
  await page.getByRole('button', { name: 'Start game' }).click();
  await send(page, page.locator('button[data-move="keepHand"]'));
  const prompt = page.getByRole('region', { name: 'Your decision' });
  // End each turn until the computer attacks and asks for the player's counter.
  // After a turn ends, either the computer's attack prompt or the next turn's button appears.
  const next = page.locator('button[data-move="endTurn"], button[data-move="startGame"]');
  for (let turn = 0; turn < 10; turn++) {
    await expect(prompt.or(next.first())).toBeVisible();
    if (await visible(prompt)) break;
    await send(page, next.first());
  }
  await expect(prompt.getByRole('heading')).toHaveText(/^You (take the Counter step|may block the attack)\.$/);
  const step = page.getByTestId('battle-step');
  await expect(step).toHaveText(/^(Counter step|Block step)$/);
  expect(await step.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThan(
    await prompt.getByRole('heading').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
  );
  const powers = await page.getByTestId('battle').locator('.battle-power').allTextContents();
  expect(powers).toHaveLength(2);
  const arrow = page.getByTestId('battle-arrow');
  await expect(arrow.locator('line')).toHaveCount(1);
  expect(await arrow.locator('.arrow-badge text').allTextContents()).toEqual(powers);

  const results = page.locator('.log .log-result');
  const before = await results.count();
  while (await visible(prompt)) await send(page, prompt.getByRole('button', { name: /choose none|no block/i }).first());
  await expect(results).toHaveCount(before + 1);
  await expect(results.last()).toHaveText(
    new RegExp(`^.+ ${powers[0]} vs .+ ${powers[1]} · (attack fails|\\d damage|K\\.O\\.|no K\\.O\\.)$`),
  );
});

// Pro splits its guesses across bot workers that the page starts, because
// Safari cannot start a worker inside a worker (WebKit bug 322883); with one
// processor it searches in the game's worker. Either way its moves arrive.
// Returns the scripts of the workers the page started and, for each bot
// worker, how many answers it sent on its port during the computer's turn.
async function playProFirstTurn(page: Page, processors?: number) {
  await page.addInitScript((processors) => {
    if (processors !== undefined) Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => processors });
    const started: string[] = [];
    (window as unknown as { workersStarted: string[] }).workersStarted = started;
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        started.push(new URL(url, location.href).href);
      }
    };
  }, processors);
  await page.goto('/?pace=0#play');
  await page.getByLabel('Seed').fill('s1');
  await page.getByLabel('Computer level').selectOption('pro');
  await page.getByRole('radio', { name: 'Second' }).check();
  await page.getByRole('button', { name: 'Start game' }).click();
  // The computer goes first and decides on its redraw first, which pro
  // searches for up to a quarter of its 30 seconds.
  await expect(page.locator('button[data-move="keepHand"]')).toBeVisible({ timeout: 60_000 });
  const started = await page.evaluate(() => (window as unknown as { workersStarted: string[] }).workersStarted);
  await expect.poll(() => page.workers().length).toBe(started.length);
  // A bot worker answers the game's worker only through its port.
  const bots = page.workers().filter((w) => started.indexOf(w.url()) > 0);
  for (const bot of bots) {
    await bot.evaluate(() => {
      const scope = self as unknown as { answers: number };
      scope.answers = 0;
      const send = MessagePort.prototype.postMessage;
      MessagePort.prototype.postMessage = function (this: MessagePort, ...args: Parameters<MessagePort['postMessage']>) {
        scope.answers++;
        return send.apply(this, args);
      } as MessagePort['postMessage'];
    });
  }
  await send(page, page.locator('button[data-move="keepHand"]'));
  // The computer goes first: its turn is over once the player's turn starts.
  await expect(page.getByTestId('status')).toHaveText(/^Turn 2 · Your first turn/, { timeout: 5 * 60_000 });
  await expect(page.locator('.log li')).not.toHaveCount(0);
  return {
    processors: await page.evaluate(() => navigator.hardwareConcurrency),
    started,
    answers: await Promise.all(bots.map((bot) => bot.evaluate(() => (self as unknown as { answers: number }).answers))),
  };
}

test('pro splits its search across one bot worker per spare processor, all started by the page, and plays its turn', async ({ page }) => {
  test.setTimeout(6 * 60_000);
  const { processors, started, answers } = await playProFirstTurn(page);
  test.skip(processors < 3, 'This device has too few processors to split the search.');
  const bots = Math.min(12, processors - 1);
  // The game's worker first, then the bot workers, all from one script.
  expect(started).toHaveLength(bots + 1);
  expect(new Set(started.slice(1)).size).toBe(1);
  expect(started[1]).not.toBe(started[0]);
  expect(page.workers()).toHaveLength(bots + 1);
  // Every bot worker answered its share of the computer's search.
  expect(answers).toHaveLength(bots);
  for (const n of answers) expect(n).toBeGreaterThan(0);
});

test('pro on a device with one processor starts no bot workers and plays its turn', async ({ page }) => {
  test.setTimeout(6 * 60_000);
  const { processors, started } = await playProFirstTurn(page, 1);
  expect(processors).toBe(1);
  expect(started).toHaveLength(1);
  expect(page.workers()).toHaveLength(1);
});
