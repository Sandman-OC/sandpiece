// The approved plan's iPhone part: the board, the card browser and the deck
// builder on an iPhone held sideways, played by tapping (pick a card, then
// its move or its target) and read by pressing and holding a card, the app
// installable from Safari's Share menu, and its sections menu clear of the
// status bar once installed. Runs in the iphone-webkit project only; the other
// journeys run there too.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { hold, openFilters } from './touch.ts';

test.beforeEach(({ isMobile }) => {
  test.skip(!isMobile, 'The iPhone journeys run at an iPhone size only.');
});

// Taps a button that sends a move and waits for the game's answer.
async function send(page: Page, button: Locator) {
  const game = page.locator('.game');
  const before = await game.getAttribute('data-snapshot');
  await button.tap();
  await expect(game).not.toHaveAttribute('data-snapshot', before!);
}

async function visible(locator: Locator): Promise<boolean> {
  return (await locator.count()) > 0 && (await locator.first().isVisible());
}

/** Fails unless the element lies wholly inside the window. */
async function expectOnScreen(page: Page, locator: Locator) {
  const box = (await locator.boundingBox())!;
  const { width, height } = page.viewportSize()!;
  expect(box, 'the element is drawn').not.toBeNull();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(height + 0.5);
}

/**
 * Fails unless both sides, the given part of the middle strip and the
 * player's whole hand lie on screen with nothing to scroll in the page or the table.
 */
async function expectBoardFits(page: Page, middle: Locator) {
  for (const part of [
    page.locator('.field-theirs [data-zone="leader"]'),
    page.locator('.field-theirs [data-zone="character"]').last(),
    page.locator('.field-mine [data-zone="leader"]'),
    page.locator('.field-mine [data-zone="character"]').last(),
    page.getByTestId('my-don'),
    page.getByTestId('their-life'),
    middle,
    page.locator('.hand-mine .card').first(),
    page.locator('.hand-mine .card').last(),
  ]) {
    await expectOnScreen(page, part);
  }
  const overflow = await page.evaluate(() => {
    const el = document.scrollingElement!;
    const table = document.querySelector('.table')!;
    return { page: el.scrollHeight - el.clientHeight, table: table.scrollHeight - table.clientHeight };
  });
  expect(overflow).toEqual({ page: 0, table: 0 });
}

test('the board fits an iPhone held sideways and plays by tapping and holding', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.goto('/?pace=0#play');
  // The seed fixes the deal: with the default decks the player goes first and
  // the opening hand starts with Radical Beam!! (OP01-029).
  await page.getByLabel('Seed').fill('s9');
  await page.getByRole('button', { name: 'Start game' }).tap();
  const keep = page.locator('button[data-move="keepHand"]');
  await expect(keep).toBeVisible();

  // Both sides, the middle strip and the whole hand are on screen with nothing
  // to scroll, and the side panel waits behind the Log button.
  await expectBoardFits(page, keep);
  await expect(page.getByRole('region', { name: 'Card zoom' })).toBeHidden();

  // Pressing and holding a card shows it enlarged with its text; a tap closes it.
  const held = page.getByRole('dialog', { name: 'Enlarged card' });
  await hold(page, page.locator('.hand-mine .card').first());
  await expect(held.getByRole('heading')).toHaveText('Radical Beam!!');
  await expect(held).toContainText('OP01-029');
  await held.tap({ position: { x: 5, y: 5 } });
  await expect(held).toBeHidden();

  await send(page, keep);
  await send(page, page.locator('button[data-move="startGame"]'));
  await expect(page.getByTestId('status')).toHaveText(/^Turn 1 · Your first turn · Main phase · Your move/);
  // The main phase's longer status line leaves the board as whole as at the opening hand.
  await expectBoardFits(page, page.locator('button[data-move="endTurn"]'));

  // A tap picks a card and shows its moves; holding a card reads it without picking it.
  const playableId = await page.locator('.hand-mine .card.playable').first().getAttribute('data-card-id');
  const playable = page.locator(`.hand-mine .card[data-card-id="${playableId}"]`).first();
  const moves = page.locator('.selected-actions');
  await playable.tap();
  await expect(moves).toBeVisible();
  await expect(playable).toHaveAttribute('aria-pressed', 'true');
  await moves.getByRole('button', { name: 'Cancel' }).tap();
  await expect(moves).toBeHidden();
  await hold(page, playable);
  await expect(held).toBeVisible();
  await expect(moves).toBeHidden();
  await held.getByRole('button', { name: 'Close' }).tap();
  await expect(held).toBeHidden();

  // The Log button opens the side panel with the game log over the board. The
  // top bar leaves the seed out for the status line, so the panel shows it.
  await page.getByRole('button', { name: 'Log' }).tap();
  const panel = page.getByRole('complementary', { name: 'Card and game log' });
  await expect(panel.getByRole('region', { name: 'Game log' })).toContainText('Decks shuffled.');
  await expect(panel.getByText('Seed s9')).toBeVisible();
  await expectOnScreen(page, panel.getByRole('button', { name: 'Close' }));
  await panel.getByRole('button', { name: 'Close' }).tap();
  await expect(panel).toBeHidden();

  // The first player may not attack on turn 1; end it and let the computer
  // play its turn, declining whatever it asks of the player.
  await send(page, page.locator('button[data-move="endTurn"]'));
  const prompt = page.getByRole('region', { name: 'Your decision' });
  for (let i = 0; i < 60; i++) {
    // End turn shows again only on the player's next turn. Reading the status
    // line first could see the computer's turn just before that snapshot
    // lands, and the player's turn would then be ended by mistake.
    if (await visible(page.locator('button[data-move="endTurn"]'))) break;
    if (await visible(prompt)) {
      // A prompt opens over the computer's side and stays wholly on screen.
      await expectOnScreen(page, prompt);
      const none = prompt.getByRole('button', { name: /choose none|no block/i });
      await send(page, (await visible(none)) ? none : prompt.locator('.prompt-options button').first());
    } else {
      await page.waitForTimeout(100);
    }
  }
  await expect(page.getByTestId('status')).toHaveText(/^Turn 3 · Your second turn · Main phase · Your move/);

  // Tap the Leader to pick it: the computer's cards it can attack are edged
  // in red, and a tap on the computer's Leader attacks it.
  const leader = page.locator('.field-mine [data-zone="leader"] .card');
  await leader.tap();
  const target = page.locator('.field-theirs [data-zone="leader"] .card.target');
  await expect(target).toBeVisible();
  await send(page, target);
  await expect(leader).toHaveAttribute('aria-label', /, rested$/);
});

// While the computer played, the status line ran to three lines beside the
// seed and pushed the player's hand partly below the screen. Its moves come a
// second apart here, so the board can be read while it plays.
test("the player's hand stays on screen while the computer plays its turn", async ({ page }) => {
  await page.goto('/?pace=1000#play');
  // Eight letters, as long as a seed the app picks.
  await page.getByLabel('Seed').fill('ua1fuccz');
  await page.getByRole('button', { name: 'Start game' }).tap();
  await send(page, page.locator('button[data-move="keepHand"]'));
  await send(page, page.locator('button[data-move="startGame"]'));
  await send(page, page.locator('button[data-move="endTurn"]'));
  await expect(page.getByTestId('status')).toHaveText("Turn 2 · The computer's first turn · Main phase · The computer is playing");
  await expectBoardFits(page, page.getByRole('region', { name: 'Actions' }));
});

// A puzzle that shows the opponent's hand face up drew each card there almost
// twice as tall as a card back, and the player's hand ended below the screen.
// Kept as short as a back, a card shows its drawn cost and name: its picture
// would show only a strip, as it did in a replay with all cards shown.
test("a puzzle that shows the opponent's hand face up leaves the player's hand on screen", async ({ page }) => {
  await page.goto('/?pace=0#puzzles');
  const item = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'What Nami finds' }) });
  await item.getByRole('button', { name: 'Play' }).tap();
  await expect(page.getByTestId('status')).toHaveText('Turn 7 · Your fourth turn · Main phase · Your move');
  const counter = page.locator('.hand-theirs [data-card-id="ST01-009"]');
  await expect(counter.locator('.face-name')).toHaveText('Nefeltari Vivi');
  await expect(counter.locator('.face-name')).toBeVisible();
  await expect(counter.locator('img')).toBeHidden();
  await expectBoardFits(page, page.locator('button[data-move="endTurn"]'));
});

test('the card browser and deck builder fit an iPhone held sideways', async ({ page }) => {
  await page.goto('/#cards');
  const browser = page.getByRole('region', { name: 'Card browser' });
  // The filters fold behind a button so the cards start near the top.
  await expect(browser.getByRole('button', { name: 'Filters' })).toBeVisible();
  await expect(browser.getByRole('group', { name: 'Colour' })).toBeHidden();
  await openFilters(browser);
  await expect(browser.getByRole('group', { name: 'Colour' })).toBeVisible();
  await browser.getByText('Red', { exact: true }).tap();
  await expect(browser.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
  await browser.getByRole('searchbox', { name: 'Search cards' }).fill('OP01-016');
  await browser.getByRole('button', { name: 'OP01-016 Nami' }).tap();
  const detail = page.getByRole('dialog', { name: 'OP01-016 Nami' });
  // The card's name opens in view, beside its picture.
  await expect(detail.getByRole('heading', { name: 'Nami' })).toBeInViewport();
  await expectOnScreen(page, detail.getByRole('button', { name: 'Close' }));
  await detail.getByRole('button', { name: 'Close' }).tap();

  // The deck builder's three columns sit side by side, each scrolling on its own.
  await page.goto('/#decks');
  await page.getByRole('button', { name: 'New deck' }).tap();
  const decks = page.getByRole('complementary', { name: 'Decks' });
  const deck = page.getByRole('region', { name: 'Deck' });
  const cards = page.getByRole('region', { name: 'Cards to add' });
  const [a, b, c] = await Promise.all([decks.boundingBox(), deck.boundingBox(), cards.boundingBox()]);
  expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x);
  expect(b!.x + b!.width).toBeLessThanOrEqual(c!.x);
  for (const column of [decks, deck, cards]) await expectOnScreen(page, column);

  await cards.getByRole('searchbox', { name: 'Search cards' }).fill('ST01-001');
  await cards.getByRole('button', { name: 'Set as Leader' }).tap();
  await expect(deck).toContainText('ST01-001 Monkey.D.Luffy');
  await cards.getByRole('searchbox', { name: 'Search cards' }).fill('ST01-012');
  await cards.getByRole('button', { name: 'Add ST01-012', exact: true }).tap();
  await cards.getByRole('button', { name: 'Add ST01-012', exact: true }).tap();
  await expect(page.getByTestId('deck-count')).toHaveText('2 / 50 cards');
  // The deck's own column scrolls to its card list; the page and the other columns stay put.
  const plus = deck.getByRole('button', { name: 'Add one ST01-012' });
  await plus.scrollIntoViewIfNeeded();
  await plus.tap();
  await expect(page.getByTestId('deck-count')).toHaveText('3 / 50 cards');
  expect(await cards.boundingBox()).toEqual(c);
  expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0);
});

test('the app can be added to the home screen from Safari', async ({ page, request }) => {
  await page.goto('/');
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
  const touchIconHref = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');

  const manifest = await (await request.get(manifestHref!)).json();
  expect(manifest).toMatchObject({ name: 'Sandpiece', display: 'standalone', orientation: 'landscape', start_url: './' });

  // Every icon is a PNG of the size it claims; iOS takes the 180 by 180 touch icon.
  const icons: [string, number][] = [
    [touchIconHref!, 180],
    ...manifest.icons.filter((i: { type: string }) => i.type === 'image/png').map((i: { src: string; sizes: string }) => [`/${i.src}`, Number(i.sizes.split('x')[0])]),
  ];
  expect(icons.map(([, size]) => size).sort((x, y) => x - y)).toEqual([180, 192, 512, 512]);
  for (const [href, size] of icons) {
    const response = await request.get(href);
    expect(response.headers()['content-type']).toBe('image/png');
    const png = await response.body();
    // A PNG's width and height are the big-endian words at bytes 16 and 20.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], href).toEqual([size, size]);
  }
});

// The Home Screen app is reported to draw the status bar over the top menu.
// The app asks for the full screen with the status bar drawn over the page
// (viewport-fit=cover, black-translucent), so the page must keep its own
// content out of the safe area. Playwright's WebKit has no status bar or
// Dynamic Island, so the built stylesheet's env(safe-area-inset-*) values are
// replaced by those of an iPhone 15 Pro, in points: upright, the status bar
// takes the top 59; sideways, the Dynamic Island takes 59 on the left.
for (const screen of [
  { held: 'upright', width: 393, height: 852, top: 59, right: 0, bottom: 34, left: 0 },
  { held: 'sideways', width: 852, height: 393, top: 0, right: 59, bottom: 21, left: 59 },
]) {
  test(`the sections menu stays clear of the status bar and the Dynamic Island held ${screen.held}`, async ({ page }) => {
    await page.setViewportSize({ width: screen.width, height: screen.height });
    await page.route(/\.css$/, async (route) => {
      const response = await route.fetch();
      const css = (await response.text()).replace(
        /env\(safe-area-inset-(top|right|bottom|left)\)/g,
        (_, side: 'top' | 'right' | 'bottom' | 'left') => `${screen[side]}px`,
      );
      await route.fulfill({ response, body: css });
    });
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: 'Sections' });
    const items = [
      page.getByRole('link', { name: 'Sandpiece' }),
      ...['Play', 'Puzzles', 'Arena', 'Replays', 'Cards', 'Decks'].map((name) => menu.getByRole('link', { name, exact: true })),
    ];
    for (const item of items) {
      await expectOnScreen(page, item);
      const box = (await item.boundingBox())!;
      expect(box.y, 'below the status bar').toBeGreaterThanOrEqual(screen.top);
      expect(box.x, 'right of the Dynamic Island').toBeGreaterThanOrEqual(screen.left);
      expect(box.x + box.width).toBeLessThanOrEqual(screen.width - screen.right);
    }
  });
}

/** What a face-up card's drawn face shows of its name, read in the page. */
interface DrawnName {
  name: string;
  /** The name's box lies within the card, inside its border. */
  inside: boolean;
  /** The name's box meets no power or DON!! badge. */
  clearOfBadges: boolean;
  /** The card type above the name fits the card's width. */
  typeFits: boolean;
  /** Whole lines only: the box never shows part of a line, and cuts off no part of a line it shows. */
  wholeLines: boolean;
  /** A word drawn on two lines, or the whole name when a line is wider than the card. */
  brokenWord: string | null;
  /** The name has more lines than are shown, so the last one shown ends in an ellipsis. */
  shortened: boolean;
}

/** Reads the drawn face of every face-up card on both sides of the board and in the player's hand. */
async function drawnNames(page: Page): Promise<DrawnName[]> {
  return page.evaluate(() => {
    const faces = [...document.querySelectorAll<HTMLElement>(':is(.field-mine, .field-theirs, .hand-mine) .card-face')];
    return faces
      .filter((face) => !face.hidden)
      .map((face) => {
        const card = face.parentElement!;
        const name = face.querySelector<HTMLElement>('.face-name')!;
        const type = face.querySelector<HTMLElement>('.face-type')!;
        const box = name.getBoundingClientRect();
        const cardBox = card.getBoundingClientRect();
        const border = getComputedStyle(card);
        const inside =
          box.left >= cardBox.left + parseFloat(border.borderLeftWidth) - 0.5 &&
          box.right <= cardBox.right - parseFloat(border.borderRightWidth) + 0.5 &&
          box.top >= cardBox.top + parseFloat(border.borderTopWidth) - 0.5 &&
          box.bottom <= cardBox.bottom - parseFloat(border.borderBottomWidth) + 0.5;
        const badges = [...card.querySelectorAll(':scope > .card-power, :scope > .card-don')].map((b) => b.getBoundingClientRect());
        const clearOfBadges = badges.every(
          (b) => box.right <= b.left || b.right <= box.left || box.bottom <= b.top || b.bottom <= box.top,
        );
        const style = getComputedStyle(name);
        const linesBottom = box.bottom - parseFloat(style.paddingBottom);
        const lines = (linesBottom - box.top) / parseFloat(style.lineHeight);
        // A word's text box spans the font's full height, tails included; a
        // line is shown when the middle of its text lies above the lines' end.
        const shown = (r: DOMRect) => r.width > 0 && (r.top + r.bottom) / 2 < linesBottom;
        const clips = style.overflowY !== 'visible';
        let tailsCut = false;
        let brokenWord = name.scrollWidth > name.clientWidth ? name.textContent : null;
        // Each word's letters sit on one of the lines shown. Words end at
        // spaces and after hyphens, and at the breaks the name allows between
        // its parts, which split its text.
        const text = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
        for (let node = text.nextNode() as Text | null; node && !brokenWord; node = text.nextNode() as Text | null) {
          for (const word of node.data.matchAll(/[^\s-]+-?/g)) {
            const range = document.createRange();
            range.setStart(node, word.index);
            range.setEnd(node, word.index + word[0].length);
            const rects = [...range.getClientRects()].filter(shown);
            if (new Set(rects.map((r) => Math.round(r.top))).size > 1) brokenWord = word[0];
            if (clips && rects.some((r) => r.bottom > box.bottom + 0.5)) tailsCut = true;
          }
        }
        return {
          name: name.textContent!,
          inside,
          clearOfBadges,
          typeFits: type.scrollWidth <= type.clientWidth,
          wholeLines: Math.abs(lines - Math.round(lines)) < 0.05 && !tailsCut,
          brokenWord,
          shortened: name.scrollHeight > name.clientHeight + 1,
        };
      });
  });
}

/** Fails unless every face-up card's name sits in whole words and lines inside its card, clear of its badges. */
async function expectNamesFit(page: Page): Promise<DrawnName[]> {
  const names = await drawnNames(page);
  for (const drawn of names) {
    expect(drawn.inside, `${drawn.name} lies inside its card`).toBe(true);
    expect(drawn.clearOfBadges, `${drawn.name} stays clear of the power badge`).toBe(true);
    expect(drawn.typeFits, `${drawn.name}'s card type fits its card`).toBe(true);
    expect(drawn.wholeLines, `${drawn.name} shows whole lines`).toBe(true);
    expect(drawn.brokenWord, `${drawn.name} keeps each word on one line`).toBeNull();
  }
  return names;
}

// The published site, on an iPhone held sideways, drew Roronoa Zoro's second
// line under his power badge and cut names in hand mid-word with no ellipsis
// ("Monkey.D.L", "Characte"). A card shows its drawn face while its picture
// loads or when it cannot, so pictures are blocked here, and service workers
// with them, as a worker could fetch a picture past the block.
test.describe('card names on the drawn faces', () => {
  test.use({ serviceWorkers: 'block' });

  test.beforeEach(async ({ page }) => {
    await page.route('**/*', (route) => (route.request().resourceType() === 'image' ? route.abort() : route.continue()));
  });

  // In the main phase the cards that can be picked are drawn as buttons,
  // 4px smaller inside their border than the cards of the opening hand.
  async function toMainPhase(page: Page) {
    await send(page, page.locator('button[data-move="keepHand"]'));
    await send(page, page.locator('button[data-move="startGame"]'));
    await expect(page.getByTestId('status')).toHaveText(/^Turn 1 · Your first turn · Main phase · Your move/);
  }

  test("the published site's deal draws each name whole and clear of its badge", async ({ page }) => {
    await page.goto('/?pace=0#play');
    // With the default decks this seed deals the published site's game:
    // Roronoa Zoro against Nami, with an Event, Sai, Monkey.D.Luffy, Usopp and
    // Bartolomeo in hand.
    await page.getByLabel('Seed').fill('ua1fuccz');
    await page.getByRole('button', { name: 'Start game' }).tap();
    await expect(page.locator('button[data-move="keepHand"]')).toBeVisible();
    for (const phase of ['opening hand', 'main phase']) {
      if (phase === 'main phase') await toMainPhase(page);
      const names = await expectNamesFit(page);
      const whole = names.filter((n) => !n.shortened).map((n) => n.name);
      expect(whole, `in the ${phase}`).toEqual(expect.arrayContaining(['Roronoa Zoro', 'Nami', 'Monkey.D.Luffy', 'Bartolomeo']));
      expect(names.map((n) => n.name), `in the ${phase}`).toContain("There's No Way You Could Defeat Me!!");
    }
  });

  test('a Leader name too long for its card ends in an ellipsis and reads in full when held', async ({ page }) => {
    await page.goto('/?pace=0#play');
    await page.getByLabel('Your deck').selectOption('leader');
    await page.getByLabel("The computer's deck").selectOption('leader');
    const leaders = page.getByRole('combobox', { name: /^Leader/ });
    await leaders.nth(0).selectOption('OP14-060');
    await leaders.nth(1).selectOption('OP10-099');
    await page.getByLabel('Seed').fill('long1');
    await page.getByRole('button', { name: 'Start game' }).tap();
    await toMainPhase(page);
    // On a 46px card Eustass"Captain"Kid needs three lines and two fit above
    // the badge; Donquixote Doflamingo fits on two once its type is narrowed.
    const names = await expectNamesFit(page);
    expect(names.filter((n) => n.shortened).map((n) => n.name)).toContain('Eustass"Captain"Kid');
    expect(names.filter((n) => !n.shortened).map((n) => n.name)).toContain('Donquixote Doflamingo');
    const held = page.getByRole('dialog', { name: 'Enlarged card' });
    await hold(page, page.locator('.field-theirs [data-zone="leader"] .card'));
    await expect(held.getByRole('heading')).toHaveText('Eustass"Captain"Kid');
  });
});
