import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Page } from '@playwright/test';
import { folderWith, order, replaceFile, text } from '../helpers.js';
import { editor, expect, tab, test, write } from './fixtures.js';

const FILE = 'order.giraflow.json';
const shipped = { type: 'event', name: 'OrderShipped', tick: 50, producedBy: 'ShipOrder-40' };
const more = text({ ...order, timeline: [...order.timeline, shipped] });
const list = (page: Page) => page.locator('.tl-master-item');

/** A real folder on the disk, as if somebody had dropped it on the page */
async function drop(page: Page, folder: string) {
  const client = await page.context().newCDPSession(page);
  const data = { items: [], files: [folder], dragOperationsMask: 1 };
  for (const type of ['dragEnter', 'dragOver', 'drop'] as const) {
    await client.send('Input.dispatchDragEvent', { type, x: 300, y: 300, data });
  }
}

test.beforeEach(({ page }) => page.goto('http://localhost:4329/app'));

test('a folder on this computer: every change by another program is shown', async ({ page }) => {
  const folder = folderWith({ [FILE]: text(order), 'order.giraflow/a.html': '<body>First</body>' });
  const file = path.join(folder, FILE);
  await drop(page, folder);
  await expect(page.getByText(`Watching ${FILE}`)).toBeVisible();
  await expect(list(page)).toHaveCount(4);

  // Written in place
  fs.writeFileSync(file, more);
  await expect(list(page)).toHaveCount(5);
  await expect(page.getByRole('complementary', { name: 'Changes in the file' })).toContainText('OrderShipped');

  // Replaced by a new file, as many programs do
  replaceFile(file, text(order));
  await expect(list(page)).toHaveCount(4);

  // Written slowly: what is there in between is no model
  fs.writeFileSync(file, more.slice(0, 200));
  await page.waitForTimeout(1200);
  await expect(list(page)).toHaveCount(4);
  fs.writeFileSync(file, more);
  await expect(list(page)).toHaveCount(5);
  await expect(page.getByText('The text has an error')).toHaveCount(0);

  // A wireframe
  const withScreen = order.timeline.map(e => (e.type === 'actor' ? { ...e, wireframes: ['a.html'] } : e));
  fs.writeFileSync(file, text({ ...order, timeline: withScreen }));
  const screen = page.frameLocator('iframe').first().locator('body');
  await expect(screen).toContainText('First');
  fs.writeFileSync(path.join(folder, 'order.giraflow/a.html'), '<body>Second</body>');
  await expect(screen).toContainText('Second');

  // Another model
  fs.writeFileSync(path.join(folder, 'shop.giraflow.json'), text({ ...order, name: 'Shop' }));
  await expect(page.getByRole('combobox')).toContainText('shop');
  fs.rmSync(file);
  await expect(page.getByText('is gone. It was deleted or renamed')).toBeVisible();

  await page.getByTitle(/^Close the folder/).click();
  await expect(page.getByRole('combobox')).toHaveValue('kitchen');
});

const screenPage = (body: string) => `<html><head><meta name="viewport" content="width=390"></head><body>${body}</body></html>`;
const withScreens = text({
  ...order,
  timeline: order.timeline.map(e => (e.type === 'actor' ? { ...e, wireframes: ['wireframes/a.html'] } : e)),
});
const SCREEN = 'order.giraflow/wireframes/a.html';

for (const how of ['folder', 'installed version'] as const) {
  test(`a changed wireframe is shown in space and in the story: ${how}`, async ({ page, open }) => {
    const files = { [FILE]: withScreens, [SCREEN]: screenPage('First') };
    const folder = how === 'folder' ? folderWith(files) : (await open(files)).folder;
    if (how === 'folder') await drop(page, folder);
    await expect(page.getByText(`Watching ${FILE}`)).toBeVisible();
    await page.getByRole('button', { name: '3D', exact: true }).click();
    const inSpace = page.frameLocator('.canvas iframe').locator('body');
    await expect(inSpace).toContainText('First');
    fs.writeFileSync(path.join(folder, SCREEN), screenPage('Second'));
    await expect(inSpace).toContainText('Second');

    await page.getByRole('button', { name: 'Story' }).click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    const told = page.frameLocator('.stage .thing iframe').locator('body');
    await expect(told).toContainText('Second');
    replaceFile(path.join(folder, SCREEN), screenPage('Third'));
    await expect(told).toContainText('Third');
  });
}

test('a wireframe with a style sheet and a picture of its own, which change too', async ({ page }) => {
  const picture = '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"/>';
  const folder = folderWith({
    [FILE]: withScreens,
    [SCREEN]: '<html><head><link rel="stylesheet" href="../shared/style.css"></head><body><p>Text</p><img src="logo.svg"><img src="../../secret.svg"></body></html>',
    'order.giraflow/shared/style.css': 'p { color: rgb(255, 0, 0) }',
    'order.giraflow/wireframes/logo.svg': picture,
    'secret.svg': picture,
  });
  await drop(page, folder);
  const frame = page.frameLocator('iframe').first();
  await expect(frame.locator('p')).toHaveCSS('color', 'rgb(255, 0, 0)');
  const widthOf = (n: number) => frame.locator('img').nth(n).evaluate(i => (i as HTMLImageElement).naturalWidth);
  await expect.poll(() => widthOf(0)).toBe(30);
  // Only from the folder of this model
  expect(await widthOf(1)).toBe(0);
  fs.writeFileSync(path.join(folder, 'order.giraflow/shared/style.css'), 'p { color: rgb(0, 0, 255) }');
  await expect(frame.locator('p')).toHaveCSS('color', 'rgb(0, 0, 255)');
});

test('an empty folder waits for the first model', async ({ page }) => {
  const folder = folderWith({});
  await drop(page, folder);
  await expect(page.getByText('As soon as there is one')).toBeVisible();
  fs.writeFileSync(path.join(folder, FILE), text(order));
  await expect(list(page)).toHaveCount(4);
});

test('a picture as a wireframe, and a new one in its place', async ({ page }) => {
  const picture = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="${color}"/></svg>`;
  const timeline = order.timeline.map(e => (e.type === 'actor' ? { ...e, wireframes: ['a.svg'] } : e));
  const folder = folderWith({ [FILE]: text({ ...order, timeline }), 'order.giraflow/a.svg': picture('red') });
  await drop(page, folder);
  const image = page.locator('.wireframe-image img');
  await expect.poll(() => image.evaluate(i => (i as HTMLImageElement).naturalWidth)).toBe(40);
  const before = await image.getAttribute('src');
  fs.writeFileSync(path.join(folder, 'order.giraflow/a.svg'), picture('blue').replaceAll('40', '50'));
  await expect.poll(() => image.evaluate(i => (i as HTMLImageElement).naturalWidth)).toBe(50);
  expect(await image.getAttribute('src')).not.toBe(before);
});

test.describe('with the private folder of the browser, which needs no permission', () => {
  const put = (page: Page, name: string, content: string) =>
    page.evaluate(async ([name, content]) => {
      const root = await navigator.storage.getDirectory();
      const stream = await (await (await root.getDirectoryHandle('work', { create: true })).getFileHandle(name, { create: true })).createWritable();
      await stream.write(content);
      await stream.close();
    }, [name, content]);
  const get = (page: Page, name: string) =>
    page.evaluate(async name => {
      const path = name.split('/');
      let folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('work');
      for (const part of path.slice(0, -1)) folder = await folder.getDirectoryHandle(part);
      return (await (await folder.getFileHandle(path.at(-1)!)).getFile()).text();
    }, name);

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('work', { create: true });
    });
    await page.reload();
    await put(page, FILE, text(order).replace(/\n/g, '\r\n'));
    await page.getByRole('button', { name: 'Talk to your AI' }).click();
    await page.getByRole('button', { name: 'Choose a folder' }).click();
    await expect(page.getByText('Giraflow watches “work”')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(list(page)).toHaveCount(4);
  });

  test('saves, keeps line ends, and asks if both have changed something', async ({ page }) => {
    await tab(page, 'Editor');
    await write(page, more);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => get(page, FILE)).toBe(more.replace(/\n/g, '\r\n'));
    await expect(page.getByText('The file was changed elsewhere')).toHaveCount(0);

    await write(page, text({ ...order, name: 'Mine' }));
    await put(page, FILE, text({ ...order, name: 'Theirs' }));
    await expect(page.getByText('The file was changed elsewhere')).toBeVisible();
    await page.getByRole('button', { name: 'Load the file, discard mine' }).click();
    await expect(editor(page)).toContainText('Theirs');
  });

  test('leads to the first model of an AI, step by step', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByTitle(/^Close the folder/).click();
    await page.evaluate(async file => (await (await navigator.storage.getDirectory()).getDirectoryHandle('work')).removeEntry(file), FILE);
    await page.getByRole('button', { name: 'Show me how' }).click();
    const dialog = page.getByRole('dialog', { name: 'Talk to your AI' });
    await expect(dialog).toContainText('Nothing leaves your computer');
    await expect(dialog.locator('.now')).toContainText('Choose a folder');
    await dialog.getByRole('button', { name: 'Choose a folder' }).click();
    await expect(dialog.locator('.now')).toContainText('Say this to your AI, in the folder “work”');
    await dialog.getByRole('button', { name: 'Copy' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/giraflow-ai-instructions.md');
    await expect(dialog.locator('.now')).toContainText('Waiting for the first change');

    // Now the AI writes. Whoever comes back sees the model
    await put(page, FILE, text(order));
    await expect(dialog).toBeHidden();
    await expect(list(page)).toHaveCount(4);

    // And it gets to know what does not fit
    const feedback = () => get(page, 'order.giraflow/feedback.md').catch(() => '');
    await expect.poll(feedback).toContain('OrderPlaced @10: Where does this event come from?');
    await put(page, FILE, '{ "name": ');
    await expect.poll(feedback).toContain('This is no JSON');
    expect(JSON.parse(await get(page, 'order.giraflow/slices.json'))).toBeTruthy();
    await expect(page.getByRole('button', { name: 'Show me how' })).toHaveCount(0);
  });

  test('creates models, and opens the folder again after a reload', async ({ page }) => {
    await page.getByTitle('Create a new model').click();
    await page.getByPlaceholder('Online Shop').fill('Mein Café');
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(page.getByRole('combobox')).toHaveValue('mein-café.giraflow.json');
    expect(JSON.parse(await get(page, 'mein-café.giraflow.json')).name).toBe('Mein Café');
    await page.reload();
    await expect(page.getByRole('combobox')).toContainText('mein-café');
  });
});

test('a browser that cannot do it says what does', async ({ page }) => {
  await page.addInitScript(() => delete window.showDirectoryPicker);
  // As from the landing page
  await page.goto('http://localhost:4329/giraflow.schema.json');
  await page.goto('http://localhost:4329/app#start');
  await expect(page.getByText('This browser cannot watch a folder')).toBeVisible();
});
