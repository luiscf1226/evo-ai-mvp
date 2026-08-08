import { chromium } from 'playwright';
import path from 'node:path';

const browser = await chromium.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});

await page.goto('http://localhost:8090/frontend-review-part-1/index.html', {
  waitUntil: 'networkidle',
});
const allCards = await page.locator('.card').count();
if (allCards !== 51) throw new Error(`Expected 51 cards, found ${allCards}`);

await page.locator('.shot').evaluateAll((images) =>
  images.forEach((image) => {
    image.loading = 'eager';
  }),
);
await page.waitForFunction(() =>
  [...document.querySelectorAll('.shot')].every((image) => image.complete),
);
const failedImages = await page
  .locator('.shot')
  .evaluateAll((images) =>
    images
      .filter((image) => !image.complete || image.naturalWidth !== 430)
      .map((image) => image.getAttribute('src')),
  );
if (failedImages.length) throw new Error(`Failed images: ${failedImages.join(', ')}`);

await page.getByRole('button', { name: 'Onboarding', exact: true }).click();
if ((await page.locator('.card').count()) !== 13)
  throw new Error('Onboarding filter count mismatch');
await page.getByRole('button', { name: 'All', exact: true }).click();
await page.getByRole('searchbox', { name: 'Search screens' }).fill('/privacy-settings');
if ((await page.locator('.card').count()) !== 3) throw new Error('Route search count mismatch');
await page.getByRole('searchbox', { name: 'Search screens' }).fill('');

await page.locator('.shot').first().click();
await page.getByRole('dialog').waitFor();
await page.getByRole('textbox', { name: 'Review notes' }).fill('QA note');
await page.getByRole('button', { name: 'Close' }).click();
if (errors.length) throw new Error(`Console errors: ${errors.join(' | ')}`);

await page.screenshot({
  path: path.resolve('frontend-review-part-1/review-board-preview.png'),
  fullPage: true,
  animations: 'disabled',
});
console.log('review QA passed: 51 images, filters, search, lightbox and notes');
await browser.close();
