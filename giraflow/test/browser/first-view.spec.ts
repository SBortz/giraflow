import { text } from '../helpers.js';
import { expect, test } from './fixtures.js';

const FILE = 'shop.giraflow.json';
const shop = {
  name: 'Shop',
  timeline: [
    { type: 'actor', name: 'Customer', tick: 10, readsView: [], sendsCommand: 'Order' },
    { type: 'command', name: 'Order', tick: 20 },
    { type: 'event', name: 'Ordered', tick: 30, producedBy: 'Order-20' },
  ],
};
test.use({ view: null });

test('the timeline opens in space, and what somebody chooses instead stays', async ({ page, open }) => {
  await open({ [FILE]: text(shop) });
  await expect(page.locator('.canvas canvas')).toBeVisible();
  await page.getByTitle(/^Vertical/).click();
  await expect(page.locator('.tl-master-item')).toHaveCount(3);
  await page.reload();
  await expect(page.locator('.tl-master-item')).toHaveCount(3);
});

test('whoever had only opened an older version sees it in space too, and whoever had chosen horizontal keeps that', async ({ page, open }) => {
  await open({ [FILE]: text(shop) });
  await page.evaluate(() => (localStorage['giraflow-timeline-orientation'] = 'vertical'));
  await page.reload();
  await expect(page.locator('.canvas canvas')).toBeVisible();
  await page.evaluate(() => (localStorage['giraflow-timeline-orientation'] = 'horizontal'));
  await page.reload();
  await expect(page.locator('.ht-scroll-area')).toBeVisible();
});

test('a browser that cannot show it gets the vertical timeline', async ({ page, open }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open({ [FILE]: text(shop) });
  await expect(page.locator('.tl-master-item')).toHaveCount(3);
  // Whoever wants it all the same is told why it does not work
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(page.getByText('cannot show the timeline in space')).toBeVisible();
});
