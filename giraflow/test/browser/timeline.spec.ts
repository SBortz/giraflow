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

  for (const name of views) {
    const element = page.getByTitle(`${name} @70`);
    await element.click({ trial: true }); // nothing covers it
  }
  // A card grows a little under the mouse
  await page.mouse.move(0, 0);
  await page.waitForTimeout(200);
  const boxes = await Promise.all(views.map(async name => (await page.getByTitle(`${name} @70`).boundingBox())!));
  expect(new Set(boxes.map(b => Math.round(b.x))).size).toBe(3);
  expect(new Set(boxes.map(b => Math.round(b.y))).size).toBe(1);

  const middle = async (selector: string) => {
    const box = (await page.locator(selector).first().boundingBox())!;
    return Math.round(box.y + box.height / 2);
  };
  await page.setViewportSize({ width: 1280, height: 420 });
  await area.evaluate(el => (el.scrollTop = 250));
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

  await page.locator('.slice-list').getByRole('button', { name: 'Add' }).click();
  const command = scenario('▶ Add');
  await expect(command).toContainText('6 events before');
  await expect(command).toContainText('Added ×6');
  await expect(command.getByText('● Added')).toHaveCount(0);
  await command.getByText('6 events before').click();
  await expect(command.getByText('● Added')).toHaveCount(6);
});

test('references lead to the element, and arrow keys to the next one', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await page.getByTitle(/^Horizontal/).click();
  await page.getByTitle('Cook @80').click();
  const panel = page.locator('.ht-detail-panel');
  await panel.getByRole('button', { name: 'AssemblyBoard' }).click();
  await expect(panel).toContainText('AssemblyBoard @70');
  await page.keyboard.press('ArrowRight');
  await expect(panel).toContainText('OrderBoard @70');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  await page.getByTitle(/^Vertical/).click();
  const active = page.locator('.tl-master-item.active');
  await page.locator('.tl-master-item', { hasText: 'GrillBoard' }).click();
  await page.keyboard.press('ArrowDown');
  await expect(active).toContainText('AssemblyBoard');
  await page.locator('#tick-70-2').getByRole('button', { name: 'Event1', exact: true }).click();
  await expect(active).toContainText('Event1');
});

test('the card that is clicked stays in sight next to its details', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await page.getByTitle(/^Horizontal/).click();
  const area = page.locator('.ht-scroll-area');
  await area.evaluate(el => (el.scrollLeft = 0));
  const card = page.getByTitle('Event4 @4');
  await card.click();
  await expect(page.locator('.ht-detail-panel')).toContainText('Event4');
  const isInSight = async () => {
    const [a, b] = [(await area.boundingBox())!, (await card.boundingBox())!];
    return b.x >= a.x && b.x + b.width <= a.x + a.width;
  };
  await expect.poll(isInSight).toBe(true);
});

test('Fit shows all lanes', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await page.getByTitle(/^Horizontal/).click();
  await page.getByRole('button', { name: 'Fit' }).click();
  const area = page.locator('.ht-scroll-area');
  await expect.poll(() => area.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
});

test('nothing is cut off on a phone', async ({ page, open }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open({ [FILE]: text(board) });
  await page.getByTitle(/^Horizontal/).click();
  const last = (await page.locator('.header-controls').getByRole('button').last().boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(390);
  await page.getByTitle(/^Vertical/).click();
  for (const name of ['Timeline', 'Slices & Scenarios', 'Info', 'Editor', 'How-To']) {
    await tab(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBe(390);
  }
});

test('text can be read: at least 4.5 to 1 on white', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  const contrasts = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return ['event', 'state', 'command', 'success', 'error', 'warning', 'link', 'secondary'].map(name => {
      const hex = style.getPropertyValue(`--text-${name}`).trim();
      const [r, g, b] = [1, 3, 5].map(i => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
    });
  });
  expect(Math.min(...contrasts)).toBeGreaterThan(4.5);
});

test('the filter shows the part of a role, in every kind of the timeline, until another model is opened', async ({ page, open }) => {
  const actor = (name: string, tick: number, role: string) => ({
    type: 'actor', name, tick, role, readsView: `View${tick - 1}`, sendsCommand: `Do${tick + 1}`,
  });
  const part = (tick: number, name: string, role: string) => [
    { type: 'state', name: `View${tick}`, tick, sourcedFrom: [] },
    actor(name, tick + 1, role),
    { type: 'command', name: `Do${tick + 2}`, tick: tick + 2 },
    { type: 'event', name: `Done${tick + 3}`, tick: tick + 3, producedBy: `Do${tick + 2}-${tick + 2}` },
  ];
  const timeline = [...part(10, 'Guest', 'Customer'), ...part(20, 'Cook', 'Kitchen')];
  await open({ [FILE]: text({ name: 'M', timeline }), 'other.giraflow.json': text(board) });
  const list = page.locator('.tl-master-item .tl-name');
  await expect(list).toHaveCount(8);

  await page.getByRole('button', { name: 'Filter' }).click();
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await expect(list).toHaveText(['View20', 'Cook', 'Do22', 'Done23']);
  await expect(page.getByText('4 of 8 elements')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByTitle(/^Horizontal/).click();
  await expect(page.locator('.ht-element')).toHaveCount(4);
  await tab(page, 'Info');
  await tab(page, 'Timeline');
  await expect(page.locator('.ht-element')).toHaveCount(4);

  await page.getByRole('button', { name: 'Kitchen' }).click();
  await page.getByRole('button', { name: 'Show everything' }).click();
  await expect(page.locator('.ht-element')).toHaveCount(8);
  await page.getByRole('button', { name: 'Kitchen' }).click();

  await page.getByRole('combobox').selectOption('other.giraflow.json');
  await expect(page.getByText(`${board.timeline.length} elements`)).toBeVisible();
});

test('a reference to something that is filtered out shows it', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await page.getByRole('button', { name: 'Filter' }).click();
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.tl-master-item')).toHaveCount(4);
  await page.locator('#tick-70').getByRole('button', { name: 'Event1' }).click();
  await expect(page.locator('.tl-master-item.active')).toContainText('Event1');
});

test('lines show what the selected card is connected with', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await page.getByTitle(/^Horizontal/).click();
  await expect(page.locator('.ht-lines > path')).toHaveCount(0);
  await page.getByTitle('Cook @80').click();
  await expect(page.locator('.ht-lines > path.state')).toHaveCount(3);
});
