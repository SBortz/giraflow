import * as fs from 'node:fs';
import * as path from 'node:path';
import { order, replaceFile, text } from '../helpers.js';
import { choose, expect, list, panel, tab, test, write } from './fixtures.js';

const FILE = 'order.giraflow.json';
const shipped = { type: 'event', name: 'OrderShipped', tick: 50, producedBy: 'ShipOrder-40' };
const withShipped = { ...order, timeline: [...order.timeline, shipped] };

test('what somebody else changes is listed and marked, and the timeline goes there', async ({ page, open }) => {
  const { folder } = await open({ [FILE]: text(order) });
  const feed = page.getByRole('complementary', { name: 'Changes in the file' });
  await expect(feed).toHaveCount(0);

  replaceFile(path.join(folder, FILE), text(withShipped));
  await expect(feed.getByRole('button', { name: /OrderShipped/ })).toContainText('+');
  await expect(list(page).last()).toContainText('OrderShipped');

  const changed = structuredClone(withShipped);
  Object.assign(changed.timeline[1], { example: { open: 1 } });
  changed.timeline.splice(0, 1);
  replaceFile(path.join(folder, FILE), text(changed));
  await expect(feed.getByRole('button', { name: /Orders/ })).toContainText('example');
  await expect(feed.getByRole('button', { name: /OrderPlaced/ })).toBeDisabled();

  // From another tab to the element
  await tab(page, 'Info');
  await feed.getByRole('button', { name: /OrderShipped/ }).click();
  await expect(panel(page)).toContainText('OrderShipped');
});

test('nobody is taken away from what they read, or without wanting to', async ({ page, open }) => {
  const { folder } = await open({ [FILE]: text(order) });
  await choose(page, 'OrderPlaced');
  replaceFile(path.join(folder, FILE), text(withShipped));
  await expect(list(page)).toHaveCount(5);
  await page.waitForTimeout(400);
  await expect(panel(page)).toContainText('OrderPlaced');

  await page.keyboard.press('Escape');
  await page.getByLabel('Follow').uncheck();
  await page.waitForTimeout(900);
  const picture = async () => (await page.locator('.canvas iframe, .canvas canvas').first().screenshot()).length;
  await page.getByRole('button', { name: 'Fit' }).click();
  await page.waitForTimeout(900);
  expect(await picture()).toBeGreaterThan(0);

  // By choice
  await page.getByRole('complementary').getByRole('button', { name: /OrderShipped/ }).first().click();
  await expect(panel(page)).toContainText('OrderShipped');
});

test('own changes and another model are nothing new, a wireframe is', async ({ page, open }) => {
  const worker = { ...order.timeline[2], wireframes: ['wireframes/a.html'] };
  const timeline = [...order.timeline.slice(0, 2), worker, order.timeline[3]];
  const { folder } = await open({
    [FILE]: text({ ...order, timeline }),
    'other.giraflow.json': text(withShipped),
    'order.giraflow/wireframes/a.html': '<p>One</p>',
  });
  const feed = page.getByRole('complementary', { name: 'Changes in the file' });
  await tab(page, 'Editor');
  await write(page, text({ ...order, timeline: [...timeline, shipped] }));
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved!')).toBeVisible();
  await page.getByRole('combobox').selectOption('other.giraflow.json');
  await page.waitForTimeout(500); // nobody is as fast as a test
  await page.getByRole('combobox').selectOption(FILE);
  await page.waitForTimeout(500);
  await expect(feed).toHaveCount(0);

  fs.writeFileSync(path.join(folder, 'order.giraflow/wireframes/a.html'), '<p>Two</p>');
  await expect(feed.getByRole('button', { name: /Worker/ })).toContainText('wireframe');
});
