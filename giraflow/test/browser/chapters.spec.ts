import { order, text } from '../helpers.js';
import { expect, list, test } from './fixtures.js';

const chapters = [
  { type: 'chapter', name: 'Buying', tick: 5, note: 'Somebody wants something.' },
  { type: 'chapter', name: 'Shipping', tick: 30 },
];
const files = { 'order.giraflow.json': text({ ...order, timeline: [...order.timeline, ...chapters] }) };
const strip = '[aria-label="Chapters"] button';

test('chapters stand above the timeline, and the story begins with them', async ({ page, open }) => {
  await open(files);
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

test('the filter shows only a chapter', async ({ page, open }) => {
  await open(files);
  await page.getByRole('button', { name: 'Find, filter' }).click();
  await page.getByRole('button', { name: 'Shipping', exact: true }).first().click();
  await expect(list(page)).toHaveText([/Worker/, /ShipOrder/]);
  await expect(page.locator(strip)).toHaveText([/2\s*Shipping/]);
});
