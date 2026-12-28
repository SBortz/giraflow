import * as path from 'node:path';
import * as fs from 'node:fs';
import { expect, tab, test } from './fixtures.js';

const read = (name: string) => fs.readFileSync(path.resolve('../example-giraflows', name), 'utf-8');
const files = { 'wishlist.giraflow.json': read('coloring-wishlist.giraflow.json') };

test('Back closes what was opened last, and only then leaves', async ({ page, open }) => {
  await open(files);
  await tab(page, 'Info');
  await tab(page, 'Timeline');
  await page.getByRole('button', { name: '3D' }).click();
  await expect(page.getByText('Time runs to the right')).toBeVisible();
  const panel = page.locator('.ht-detail-panel');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(panel).toContainText('Kid');
  await panel.getByRole('button', { name: 'Only what they see and do here' }).click();
  const count = page.getByText(/\d+ of 60 elements/);
  await expect(count).toBeVisible();

  await page.goBack();
  await expect(count).toHaveCount(0);
  await expect(panel).toBeVisible();
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await expect(page.locator('.canvas canvas')).toBeVisible();

  // What was closed with a key takes no step with Back
  await page.keyboard.press('ArrowRight');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('.table-view')).toBeVisible();
});

test('find goes to the element, and the menu does not stay in the way', async ({ page, open }) => {
  await open(files);
  await page.getByRole('button', { name: '3D' }).click();
  await page.getByRole('button', { name: 'Find, filter' }).click();
  await page.keyboard.type('library');
  const results = page.locator('.panel li');
  await expect(results).toHaveCount(2);
  await results.nth(1).getByRole('button').click();
  const panel = page.locator('.ht-detail-panel');
  await expect(panel).toContainText('ColoringPictureLibrary @420');
  await expect(results).toHaveCount(0);
  // Events that come later are named as such
  await expect(panel.getByRole('button', { name: 'ImageViewed (later)' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'ImageApproved', exact: true })).toBeVisible();

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Find, filter' }).click();
  await page.getByRole('button', { name: 'Kid', exact: true }).click();
  await page.locator('.canvas').click({ position: { x: 5, y: 200 } });
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.panel')).toHaveCount(0);
});

test('from a wish to the picture: links lead forward, and the whole way can be shown', async ({ page, open }) => {
  await open(files);
  await page.getByTitle(/^Horizontal/).click();
  await page.getByTitle('SubmitWish @30').click();
  const panel = page.locator('.ht-detail-panel');
  await expect(panel).toContainText('sent by');
  await panel.getByRole('button', { name: 'WishSubmitted' }).click();
  await expect(panel).toContainText('shown in');
  await panel.getByRole('button', { name: 'PendingWishes' }).click();
  await expect(panel).toContainText('PendingWishes @50');

  // The loop leads back to a view that is only shown before
  await page.getByTitle('PromptAdjustedAndRegenerationRequested @266').click();
  await expect(panel.getByRole('button', { name: 'GenerationQueue (only earlier)' })).toBeVisible();

  await page.getByTitle('ColoringPictureLibrary @420').click();
  await panel.getByRole('button', { name: /^The whole way/ }).click();
  await expect(page.getByTitle('SubmitWish @30')).toHaveCount(1);
  await expect(page.getByTitle('RejectWish @100')).toHaveCount(0);
  await expect(page.getByTitle('ViewImage @440')).toHaveCount(1);
});

test('every one of several quick clicks zooms', async ({ page, open }) => {
  await open(files);
  await page.getByRole('button', { name: '3D' }).click();
  await expect(page.getByText('Time runs to the right')).toBeVisible();
  await page.getByRole('button', { name: 'Fit' }).click();
  await page.waitForTimeout(900);
  // The nearer, the fewer chapters there are in sight
  const chapters = page.locator('[aria-label="Chapters"] button');
  await expect(chapters).toHaveCount(6);
  await page.getByTitle('Larger').click();
  await page.waitForTimeout(900);
  expect(await chapters.count()).toBeGreaterThan(3);
  await page.getByRole('button', { name: 'Fit' }).click();
  await page.waitForTimeout(900);
  await page.getByTitle('Larger').evaluate(el => {
    for (let i = 0; i < 8; i++) (el as HTMLElement).click();
  });
  await expect.poll(() => chapters.count()).toBeLessThan(3);
});
