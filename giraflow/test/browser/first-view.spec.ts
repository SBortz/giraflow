import { text } from '../helpers.js';
import { choose, expect, list, panel, test } from './fixtures.js';

const FILE = 'shop.giraflow.json';
const shop = {
  name: 'Shop',
  timeline: [
    { type: 'actor', name: 'Customer', tick: 10, readsView: [], sendsCommand: 'Order' },
    { type: 'command', name: 'Order', tick: 20 },
    { type: 'event', name: 'Ordered', tick: 30, producedBy: 'Order-20' },
  ],
};

test('the timeline opens in space, whatever somebody has chosen in an older version', async ({ page, open }) => {
  await open({ [FILE]: text(shop) });
  await expect(page.locator('.canvas canvas')).toBeVisible();
  await page.evaluate(() => (localStorage['giraflow-timeline-view'] = 'horizontal'));
  await page.reload();
  await expect(page.locator('.canvas canvas')).toBeVisible();
});

test('whoever hears the page gets every element, and can open it', async ({ page, open }) => {
  await open({ [FILE]: text(shop) });
  await expect(page.getByRole('region', { name: 'All elements' }).getByRole('listitem')).toHaveText([/Actor\s+Customer/, /Command\s+Order/, /Event\s+Ordered/]);
  await choose(page, 'Ordered');
  await expect(panel(page)).toContainText('Ordered @30');
  await expect(list(page).last()).toHaveAttribute('aria-current', 'step');
});

test('a browser that cannot show it gets a list', async ({ page, open }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open({ [FILE]: text(shop) });
  await expect(page.getByText('cannot show the timeline in space')).toBeVisible();
  await list(page).nth(1).click();
  await expect(panel(page)).toContainText('Order @20');
  await page.keyboard.press('ArrowRight');
  await expect(panel(page)).toContainText('Ordered @30');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
});

test('the page is dark if the address says so, and does not follow the system', async ({ page, open }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'dark' });
  await open({ [FILE]: text(shop) });
  await expect(page.locator('.canvas canvas')).toBeVisible();
  expect(await background()).toBe('rgb(248, 249, 251)');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(`${new URL(page.url()).origin}/?theme=dark`);
  await expect(page.locator('.canvas canvas')).toBeVisible();
  expect(await background()).toBe('rgb(5, 7, 12)');
  // It stays like that in the other views
  await page.getByRole('button', { name: 'JSON' }).or(page.getByRole('link', { name: 'JSON' })).first().click();
  await expect(page.locator('.cm-content')).toBeVisible();
  expect(await background()).toBe('rgb(5, 7, 12)');
});
