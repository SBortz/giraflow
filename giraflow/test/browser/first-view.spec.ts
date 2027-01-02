import type { Page } from '@playwright/test';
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

const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const LIGHT = 'rgb(248, 249, 251)', DARK = 'rgb(5, 7, 12)';

test('the address says whether the page is dark, not the system', async ({ page, open }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open({ [FILE]: text(shop) });
  expect(await background(page)).toBe(LIGHT);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(`${new URL(page.url()).origin}/?theme=dark`);
  await expect(page.locator('.canvas canvas')).toBeVisible();
  expect(await background(page)).toBe(DARK);
});

test('a small switch makes the page dark, and it stays like that', async ({ page, open }) => {
  await open({ [FILE]: text(shop) });
  await expect(page.locator('.canvas canvas')).toBeVisible();
  await choose(page, 'Ordered');
  const before = await page.locator('.canvas canvas').screenshot();
  const toggle = page.getByRole('button', { name: 'Dark page' });
  await toggle.click();
  expect(await background(page)).toBe(DARK);
  // The cards are painted again, and what was open stays open
  await expect.poll(async () => (await page.locator('.canvas canvas').screenshot()).equals(before)).toBe(false);
  await expect(panel(page)).toContainText('Ordered @30');
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(await background(page)).toBe(DARK);

  // What somebody chooses counts more than the address they came with
  await page.goto(`${new URL(page.url()).origin}/?theme=dark`);
  await toggle.click();
  expect(await background(page)).toBe(LIGHT);
  await page.reload();
  expect(await background(page)).toBe(LIGHT);
});

test('the text of the JSON changes its colours with the page, and back again', async ({ page, open }) => {
  await open({ [FILE]: text(shop) });
  await page.getByText('JSON', { exact: true }).first().click();
  const colour = () => page.getByText('"Shop"').evaluate(e => getComputedStyle(e).color);
  const before = await colour();
  const toggle = page.getByRole('button', { name: 'Dark page' });
  await toggle.click();
  await expect.poll(colour).not.toBe(before);
  await toggle.click();
  await expect.poll(colour).toBe(before);
});
