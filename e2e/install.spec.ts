// The install guide asked for phone users: the home page links to it, and it
// gives the steps for an iPhone in Safari and for Android in Chrome, each with
// its picture, says what the Home Screen app does about the password, and
// reads on a phone held upright or sideways.
import { expect, test, type Page } from '@playwright/test';

async function openGuide(page: Page) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Install on your phone' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Install on your phone' })).toBeVisible();
}

test('the home page links to the install guide, with steps and pictures for iPhone and Android', async ({ page }) => {
  await openGuide(page);
  await expect(page).toHaveURL(/#install$/);

  const iphone = page.getByRole('region', { name: 'iPhone, in Safari' });
  await expect(iphone.getByRole('listitem').locator('p')).toHaveText([
    'Tap ••• beside the address bar, then tap Share.',
    'Scroll down the list and tap Add to Home Screen.',
    'Leave Open as Web App on, then tap Add.',
  ]);
  await expect(iphone.getByRole('listitem').getByRole('img')).toHaveCount(3);

  const android = page.getByRole('region', { name: 'Android, in Chrome' });
  await expect(android.getByRole('listitem').locator('p')).toHaveText([
    'Tap ⋮ beside the address bar.',
    'Tap Add to home screen.',
    'Tap Install.',
  ]);
  await expect(android.getByRole('listitem').getByRole('img')).toHaveCount(3);

  for (const picture of await page.getByRole('img').all()) await expect(picture).toBeVisible();

  await expect(page.getByRole('region', { name: 'The password' })).toContainText(
    'it asks for the password once, the first time you open it',
  );
});

// A phone held upright is 393 by 852 CSS pixels on an iPhone 15. The drawings'
// smallest labels are 13 of their 200 units across, so at 140 pixels wide
// they show at about 9 pixels.
for (const size of [
  { name: "at the browser's own size" },
  { name: 'on a phone held upright', viewport: { width: 393, height: 852 } },
]) {
  test(`the install guide fits the window with readable pictures ${size.name}`, async ({ page }) => {
    if (size.viewport) await page.setViewportSize(size.viewport);
    await openGuide(page);
    const { width } = page.viewportSize()!;
    const sideways = await page.evaluate(() =>
      [document.scrollingElement!, document.querySelector('main')!].map((el) => el.scrollWidth - el.clientWidth),
    );
    expect(sideways, 'nothing scrolls sideways').toEqual([0, 0]);
    const pictures = await page.getByRole('img').all();
    expect(pictures).toHaveLength(6);
    for (const picture of pictures) {
      const box = (await picture.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
      expect(box.width).toBeGreaterThanOrEqual(140);
    }
  });
}
