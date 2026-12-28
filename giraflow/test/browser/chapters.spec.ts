import { order, text } from '../helpers.js';
import { expect, tab, test } from './fixtures.js';

const chapters = [
  { type: 'chapter', name: 'Buying', tick: 5, note: 'Somebody wants something.' },
  { type: 'chapter', name: 'Shipping', tick: 30 },
];
const files = { 'order.giraflow.json': text({ ...order, timeline: [...order.timeline, ...chapters] }) };
const strip = '[aria-label="Chapters"] button';

for (const view of ['In space', 'Horizontal']) {
  test(`chapters stand above the timeline: ${view}`, async ({ page, open }) => {
    await open(files);
    await tab(page, 'Timeline');
    await page.locator(`[title^="${view}"]`).click();
    await expect(page.locator(strip)).toHaveText([/1\s*Buying/, /2\s*Shipping/]);

    await page.getByRole('button', { name: 'Story' }).click();
    const story = page.getByRole('region', { name: 'Story' });
    await page.keyboard.press('Home');
    await expect(story).toContainText('Somebody wants something.');
    await expect(page.locator(strip).first()).toHaveClass(/current/);
    await page.keyboard.press('ArrowRight');
    await expect(story).not.toContainText('Somebody wants something.');

    await page.locator(strip).last().click({ position: { x: 5, y: 5 } });
    await expect(story.getByRole('heading')).toContainText('Shipping');
    await expect(story).toContainText('3 / 4');
  });
}

test('chapters can be closed, and open by themselves for what somebody looks for', async ({ page, open }) => {
  await open(files);
  await tab(page, 'Timeline');
  await page.locator('[title^="Vertical"]').click();
  const items = page.locator('.tl-master-item');
  await expect(items).toHaveCount(4);
  await page.getByRole('button', { name: /Shipping/ }).first().click();
  await expect(items).toHaveCount(2);

  await page.getByRole('button', { name: 'Find, filter' }).click();
  await page.getByPlaceholder('Find by name').fill('ShipOrder');
  await page.keyboard.press('Enter');
  await expect(items).toHaveCount(4);

  await page.getByRole('button', { name: 'Find, filter' }).click();
  await page.getByRole('button', { name: 'Buying', exact: true }).click();
  await expect(items).toHaveCount(2);
});
