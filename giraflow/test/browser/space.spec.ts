import { order, text } from '../helpers.js';
import { expect, tab, test } from './fixtures.js';

test('the timeline in space: arrow keys, details, references and the filter', async ({ page, open }) => {
  const second = [
    { type: 'event', name: 'OrderShipped', tick: 50, producedBy: 'ShipOrder-40', system: 'Post' },
    { type: 'state', name: 'Parcels', tick: 60, sourcedFrom: ['OrderShipped'] },
  ];
  await open({ 'order.giraflow.json': text({ ...order, timeline: [...order.timeline, ...second] }) });
  await page.getByRole('button', { name: '3D' }).click();
  const stage = page.getByRole('img', { name: 'The timeline in space' });
  await expect(stage.locator('canvas')).toBeVisible();
  await expect(page.getByText('Click a card to follow its path')).toBeVisible();
  // Something is drawn: many colours, not one
  const picture = await stage.locator('canvas').screenshot();
  expect(picture.length).toBeGreaterThan(8000);

  const panel = page.locator('.ht-detail-panel');
  await page.keyboard.press('ArrowRight');
  await expect(panel).toContainText('OrderPlaced');
  await page.keyboard.press('ArrowRight');
  await expect(panel).toContainText('Orders');
  await tab(page, 'Info');
  await tab(page, 'Timeline');
  await expect(stage.locator('canvas')).toBeVisible();

  await page.getByRole('button', { name: 'Filter' }).click();
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByText('3 of 6 elements')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await panel.getByRole('button', { name: 'ShipOrder-40' }).click();
  await expect(panel).toContainText('ShipOrder @40');
});
