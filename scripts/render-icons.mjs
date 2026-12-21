// Draws the app icons in public/icons from icon.svg with Playwright's
// Chromium: the home screen and install pictures the manifest and
// index.html name. Run `node scripts/render-icons.mjs` after editing the SVG,
// then look at the pictures before committing them (see .card-content-allow).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const dir = new URL('../public/icons/', import.meta.url);
const svg = readFileSync(new URL('icon.svg', dir), 'utf8');
// 180 is the size iOS asks for its home screen; 192 and 512 are the manifest's.
const sizes = { 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512 };

const browser = await chromium.launch();
try {
  for (const [name, size] of Object.entries(sizes)) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.screenshot({ path: fileURLToPath(new URL(name, dir)) });
    await page.close();
  }
} finally {
  await browser.close();
}
