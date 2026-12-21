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
  for (const part of [
    page.locator('.field-theirs [data-zone="leader"]'),
    page.locator('.field-theirs [data-zone="character"]').last(),
    page.locator('.field-mine [data-zone="leader"]'),
    page.locator('.field-mine [data-zone="character"]').last(),
    page.getByTestId('my-don'),
    page.getByTestId('their-life'),
    keep,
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

  // The Log button opens the side panel with the game log over the board.
  await page.getByRole('button', { name: 'Log' }).tap();
  const panel = page.getByRole('complementary', { name: 'Card and game log' });
  await expect(panel.getByRole('region', { name: 'Game log' })).toContainText('Decks shuffled.');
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
      ...['Play', 'Cards', 'Decks'].map((name) => menu.getByRole('link', { name })),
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
