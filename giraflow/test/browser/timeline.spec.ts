import * as path from 'node:path';
import { replaceFile, text } from '../helpers.js';
import { choose, expect, list, panel, tab, test } from './fixtures.js';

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

for (const name of ['light', 'dark']) test(`text can be read on a ${name} page: at least 4.5 to 1`, async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await page.goto(`${new URL(page.url()).origin}/?theme=${name}`);
  const contrasts = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const brightness = (color: string) => {
      const hex = style.getPropertyValue(color).trim();
      const [r, g, b] = [1, 3, 5].map(i => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
    };
    const card = brightness('--bg-card');
    return ['event', 'state', 'command', 'success', 'error', 'warning', 'link', 'secondary'].map(name => {
      const text = brightness(`--text-${name}`);
      return Math.max(text, card) / Math.min(text, card);
    });
  });
  expect(Math.min(...contrasts)).toBeGreaterThan(4.5);
});

test('elements with the same tick can each be reached, and the place is kept while in another tab', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await choose(page, 'GrillBoard');
  for (const name of ['AssemblyBoard', 'OrderBoard', 'Cook']) {
    await page.keyboard.press('ArrowRight');
    await expect(panel(page)).toContainText(name);
  }
  await page.keyboard.press('ArrowLeft');
  await tab(page, 'Info');
  await tab(page, 'Timeline');
  await expect(page).toHaveURL(/#timeline\/tick-70$/);
});

test('the opened element follows changes of the file', async ({ page, open }) => {
  const { folder } = await open({ [FILE]: text(board) });
  await choose(page, 'Event0');
  const changed = structuredClone(board);
  Object.assign(changed.timeline[0], { example: { fresh: true } });
  replaceFile(path.join(folder, FILE), text(changed));
  await expect(panel(page)).toContainText('"fresh": true');
});

test('references lead to the element', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await choose(page, 'Cook');
  await panel(page).getByRole('button', { name: 'AssemblyBoard' }).click();
  await expect(panel(page)).toContainText('AssemblyBoard @70');
  await panel(page).getByRole('button', { name: 'Event1', exact: true }).click();
  await expect(panel(page)).toContainText('Event1 @1');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
});

test('from Info and from the slices to the place in the timeline', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await tab(page, 'Info');
  await page.getByRole('button', { name: '@80' }).click();
  await expect(page).toHaveURL(/#timeline\/tick-80$/);
  await expect(page.locator('.canvas canvas')).toBeVisible();
  // There, the arrow keys go on
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowRight');
  await expect(panel(page)).toContainText('Cook');
});

test('nothing is cut off on a phone', async ({ page, open }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open({ [FILE]: text(board) });
  await expect(page.locator('.canvas canvas')).toBeVisible();
  const last = (await page.locator('.header-controls').getByRole('button').last().boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(390);
  for (const name of ['Timeline', 'Slices & Scenarios', 'Info', 'JSON', 'How-To']) {
    await tab(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBe(390);
  }
});

test('the filter shows the part of a role, until another model is opened', async ({ page, open }) => {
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
  await expect(list(page)).toHaveCount(8);

  await page.getByRole('button', { name: 'Filter' }).click();
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await expect(list(page)).toHaveText([/View20/, /Cook/, /Do22/, /Done23/]);
  await expect(page.getByText('4 of 8 elements')).toBeVisible();
  await page.keyboard.press('Escape');
  await tab(page, 'Info');
  await tab(page, 'Timeline');
  await expect(list(page)).toHaveCount(4);

  await page.getByRole('button', { name: 'Kitchen' }).click();
  await page.getByRole('button', { name: 'Show everything' }).click();
  await expect(list(page)).toHaveCount(8);
  await page.getByRole('button', { name: 'Kitchen' }).click();

  await page.getByRole('combobox').selectOption('other.giraflow.json');
  await expect(page.getByText(`${board.timeline.length} elements`)).toBeVisible();
});

test('a reference to something that is filtered out shows it', async ({ page, open }) => {
  await open({ [FILE]: text(board) });
  await page.getByRole('button', { name: 'Filter' }).click();
  await page.getByRole('button', { name: 'Kitchen' }).click();
  await page.keyboard.press('Escape');
  await expect(list(page)).toHaveCount(4);
  await choose(page, 'GrillBoard');
  await panel(page).getByRole('button', { name: 'Event1' }).click();
  await expect(panel(page)).toContainText('Event1');
  await expect(list(page)).toHaveCount(board.timeline.length);
});
