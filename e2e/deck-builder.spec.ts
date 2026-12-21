// The approved plan's deck builder journey: build a deck from a Leader plus
// 50 cards and see it judged legal, see why it stops being legal, export it
// as a text list, import a list, and find the decks again after a reload.
// Legality follows the set a card comes from under the official Standard and
// Extra regulations, as asked after the plan.
// The card browser part checks the filters and the detail view with its
// alternate arts on a card whose data the catalog tests own (OP01-016 Nami).
// As asked later, sets show by their code (OP-01), never by release date.
import { expect, test, type Page } from '@playwright/test';
import { openFilters } from './touch.ts';

async function addCopies(page: Page, cardId: string, copies: number) {
  const add = page.getByRole('region', { name: 'Cards to add' }).getByRole('button', { name: `Add ${cardId}`, exact: true });
  for (let i = 0; i < copies; i++) await add.click();
}

test('the card browser filters cards and shows a card with its alternate arts', async ({ page }) => {
  await page.goto('/#cards');
  const browser = page.getByRole('region', { name: 'Card browser' });
  await browser.getByRole('searchbox', { name: 'Search cards' }).fill('Nami');
  await openFilters(browser);
  await browser.getByText('Red', { exact: true }).click();
  await browser.getByText('Character', { exact: true }).click();
  await browser.getByLabel('Cost from').selectOption('1');
  await browser.getByLabel('Cost to').selectOption('1');
  await browser.getByLabel('Set').selectOption('OP01');
  await expect(browser.getByTestId('result-count')).toHaveText('1 card');
  await browser.getByLabel('Released to').selectOption({ label: 'OP-01' });
  await expect(browser.getByTestId('result-count')).toHaveText('1 card');
  await browser.getByLabel('Released from').selectOption({ label: 'ST-05' });
  await expect(browser.getByTestId('result-count')).toHaveText('0 cards');
  await browser.getByLabel('Released from').selectOption({ label: 'OP-01' });
  await expect(browser.getByRole('button', { name: 'OP01-016 Nami' })).toContainText('OP-01');

  await browser.getByRole('button', { name: 'OP01-016 Nami' }).click();
  const detail = page.getByRole('dialog', { name: 'OP01-016 Nami' });
  await expect(detail).toContainText('Character');
  await expect(detail).toContainText('+2,000');
  await expect(detail).toContainText('Straw Hat Crew');
  await expect(detail).toContainText('OP-01 BOOSTER PACK -ROMANCE DAWN-');
  await expect(detail).not.toContainText('Released');
  await expect(detail).not.toContainText('2022');
  const printings = detail.getByRole('region', { name: 'Printings' });
  await printings.getByRole('button', { name: 'Alternate Art' }).first().click();
  await expect(detail).toContainText('OP01-016_p1 · Alternate Art');
  await detail.getByRole('button', { name: 'Close' }).click();
  await expect(detail).toBeHidden();
});

test('a deck is built, judged, exported, imported and kept after a reload', async ({ page }) => {
  await page.goto('/#decks');

  // Starter decks are there from the start. ST-30 is from Block 5, legal in
  // Standard; ST-01 is from Block 1, which Standard has left out since April 2026.
  const decks = page.getByRole('complementary', { name: 'Decks' });
  await decks.getByRole('button', { name: 'ST-30 EX Luffy & Ace' }).click();
  await expect(page.getByTestId('legality-status')).toHaveText('Legal in Standard');
  await decks.getByRole('button', { name: 'ST-01 Straw Hat Crew' }).click();
  await expect(page.getByTestId('legality-status')).toHaveText('Not legal in Standard');
  const legality = page.getByRole('region', { name: 'Legality' });
  await expect(legality).toContainText('ST-01 (Block 1): ST01-001');
  await expect(legality.locator('.set-code')).toHaveText(['ST-01']);
  await expect(page.getByTestId('standard-sets')).toBeVisible();
  await page.getByLabel('Regulation').selectOption('extra');
  await expect(page.getByTestId('legality-status')).toHaveText('Legal in Extra');

  // Build: a Leader, then 50 cards of its colour.
  await page.getByRole('button', { name: 'New deck' }).click();
  await page.getByLabel('Deck name').fill('Red test deck');
  await page.getByLabel('Regulation').selectOption('extra');
  const cards = page.getByRole('region', { name: 'Cards to add' });
  await cards.getByRole('searchbox', { name: 'Search cards' }).fill('ST01-001');
  await cards.getByRole('button', { name: 'Set as Leader' }).click();
  await expect(page.getByRole('region', { name: 'Deck' })).toContainText('ST01-001 Monkey.D.Luffy');
  await expect(page.getByTestId('legality-status')).toHaveText('Not legal in Extra');
  await expect(page.getByRole('region', { name: 'Legality' })).toContainText('The deck has 0 cards besides the Leader; add 50.');

  await cards.getByRole('searchbox', { name: 'Search cards' }).fill('');
  await openFilters(cards);
  await cards.getByLabel('Set').selectOption('ST01');
  for (const id of ['ST01-002', 'ST01-003', 'ST01-004', 'ST01-005', 'ST01-006', 'ST01-007', 'ST01-008', 'ST01-009', 'ST01-010', 'ST01-011', 'ST01-012', 'ST01-013']) {
    await addCopies(page, id, 4);
  }
  await addCopies(page, 'ST01-014', 2);
  await expect(page.getByTestId('deck-count')).toHaveText('50 / 50 cards');
  await expect(page.getByTestId('legality-status')).toHaveText('Legal in Extra');

  // One copy too many of a card, and the deck says why it is not legal.
  await addCopies(page, 'ST01-002', 1);
  await expect(page.getByTestId('legality-status')).toHaveText('Not legal in Extra');
  await expect(legality).toContainText('More than 4 copies: ST01-002 (5).');
  await expect(legality).toContainText('The deck has 51 cards besides the Leader; remove 1.');
  await page.getByRole('button', { name: 'Remove one ST01-002' }).click();
  await expect(page.getByTestId('legality-status')).toHaveText('Legal in Extra');

  // Export as text.
  await page.getByRole('button', { name: 'Export list' }).click();
  const exported = await page.getByRole('textbox', { name: 'Deck list' }).inputValue();
  expect(exported.split('\n')).toEqual([
    '1xST01-001',
    ...['002', '003', '004', '005', '006', '007', '008', '009', '010', '011', '012', '013'].map((n) => `4xST01-${n}`),
    '2xST01-014',
  ]);

  // Import: the exported list with an off-colour card swapped in and a typo.
  await page.getByRole('button', { name: 'Import list' }).click();
  const importer = page.getByRole('region', { name: 'Import a deck list' });
  await importer.getByLabel('Deck name').fill('Imported list');
  await importer.getByLabel('Deck list').fill(exported.replace('2xST01-014', '1xST01-014\n1xST02-002\n1xOP99-999'));
  await importer.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByLabel('Deck name')).toHaveValue('Imported list');
  await expect(page.getByTestId('deck-count')).toHaveText('50 / 50 cards');
  await expect(legality).toContainText("Not in the Leader's colours (red): ST02-002.");
  await expect(page.getByRole('region', { name: 'Lines not imported' })).toContainText('Line 16 1xOP99-999: No card OP99-999 in the card pool.');

  // Both decks are saved in the browser.
  await page.reload();
  await expect(decks.getByRole('button', { name: /Red test deck/ })).toBeVisible();
  await decks.getByRole('button', { name: /Imported list/ }).click();
  await expect(page.getByRole('region', { name: 'Legality' })).toContainText('ST02-002');
});
