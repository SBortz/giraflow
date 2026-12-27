import * as path from 'node:path';
import { replaceFile, text } from '../helpers.js';
import { expect, tab, test } from './fixtures.js';

const FILE = 'board.giraflow.json';
const views = ['GrillBoard', 'AssemblyBoard', 'OrderBoard'];
const board = {
  name: 'Board',
  timeline: [
    ...Array.from({ length: 12 }, (_, i) => ({ type: 'event', name: `Event${i}`, tick: i, system: `System ${i % 5}` })),
    ...views.map(name => ({ type: 'state', name, tick: 70, sourcedFrom: ['Event1'], example: { orders: 1 } })),
    { type: 'actor', name: 'Cook', tick: 80, readsView: views, role: 'Kitchen' },
    ...Array.from({ length: 12 }, (_, i) => ({ type: 'command', name: `Command${i}`, tick: 90 + i })),
  ],
};

test('horizontal: elements with the same tick stand side by side, and lanes keep their names', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await page.getByTitle(/^Horizontal/).click();
  const area = page.locator('.ht-scroll-area');
  await area.evaluate(el => (el.scrollLeft = 2300));

  const boxes = [];
  for (const name of views) {
    const element = page.getByTitle(`${name} @70`);
    await element.click({ trial: true }); // nothing covers it
    boxes.push((await element.boundingBox())!);
  }
  expect(new Set(boxes.map(b => Math.round(b.x))).size).toBe(3);
  expect(new Set(boxes.map(b => Math.round(b.y))).size).toBe(1);

  const middle = async (selector: string) => {
    const box = (await page.locator(selector).first().boundingBox())!;
    return Math.round(box.y + box.height / 2);
  };
  await area.evaluate(el => (el.scrollTop = 400));
  expect(await middle('.ht-lane-label.center')).toBe(await middle('.ht-element.state'));
  expect((await page.locator('.ht-lane-label').first().boundingBox())!.x).toBe(0);
});

test('horizontal: the opened element follows changes of the file', async ({ page, open }) => {
  const { folder } = await open({ [FILE]: text(board) });
  await page.getByTitle(/^Horizontal/).click();
  await page.getByTitle('Event0 @0').click();
  const changed = structuredClone(board);
  Object.assign(changed.timeline[0], { example: { fresh: true } });
  replaceFile(path.join(folder, FILE), text(changed));
  await expect(page.locator('.ht-detail-panel')).toContainText('"fresh": true');
});

test('vertical: each element can be reached, and the place is kept while in another tab', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  const inList = page.locator('.tl-master-item', { hasText: 'OrderBoard' });
  await inList.click();
  await expect(inList).toHaveClass(/active/);
  await expect(page.locator('.tl-master-item.active')).toHaveCount(1);
  await expect(page.locator('#tick-70-3')).toBeInViewport();
  await expect(page.locator('#tick-70-3')).toContainText('OrderBoard');

  await tab(page, 'Info');
  await tab(page, 'Timeline');
  await expect(page).toHaveURL(/#timeline\/tick-70$/);
  await expect(page.locator('.tl-master-item.active')).toContainText('@70');
});

test('slices: scenarios without steps, several events, and many events before a command', async ({ page, open }) => {
  const timeline = [
    ...Array.from({ length: 6 }, (_, i) => ({ type: 'event', name: 'Added', tick: i })),
    { type: 'state', name: 'List', tick: 10, sourcedFrom: ['Added'], example: { count: 6 } },
    { type: 'command', name: 'Add', tick: 20 },
  ];
  const scenarios = [{ name: 'Only the start', initialState: { count: 0 }, steps: [] }];
  const specifications = [{ name: 'List', type: 'state', scenarios }];
  await open({ [FILE]: text({ name: 'M', timeline, specifications }) });
  await tab(page, 'Slices & Scenarios');
  const scenario = (name: string) => page.locator('.scenario', { hasText: name });
  await expect(scenario('Only the start')).toContainText('"count": 0');
  await expect(scenario('Timeline Scenario').first().getByText('● Added')).toHaveCount(6);

  const command = scenario('▶ Add');
  await expect(command).toContainText('6 events before');
  await expect(command).toContainText('Added ×6');
  await expect(command.getByText('● Added')).toHaveCount(0);
  await command.getByText('6 events before').click();
  await expect(command.getByText('● Added')).toHaveCount(6);
});
