import * as fs from 'node:fs';
import * as path from 'node:path';
import { order, replaceFile, text } from '../helpers.js';
import { editor, expect, tab, test, write } from './fixtures.js';

const FILE = 'order.giraflow.json';
const named = (name: string) => text({ ...order, name });

test('unsaved text survives another tab and can still be saved', async ({ page, open }) => {
  const { read } = await open({ [FILE]: text(order) });
  await tab(page, 'Editor');
  const save = page.getByRole('button', { name: 'Save' });
  await expect(save).toBeDisabled();

  await write(page, '{ "name":"Mine",  "timeline": [] }');
  await tab(page, 'Info');
  await expect(page.getByRole('heading', { name: 'Mine' })).toBeVisible();
  await tab(page, 'Editor');
  await expect(editor(page)).toContainText('Mine');
  await expect(page.getByText('Unsaved changes')).toBeVisible();

  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+S');
  await expect(page.getByText('Saved!')).toBeVisible();
  expect(read(FILE)).toBe('{ "name":"Mine",  "timeline": [] }');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('asks before unsaved text is lost', async ({ page, open }) => {
  await open({ [FILE]: text(order), 'second.giraflow.json': named('Second') });
  await tab(page, 'Editor');
  await write(page, named('Mine'));

  const asked: string[] = [];
  page.on('dialog', async dialog => {
    asked.push(dialog.type());
    await (asked.length === 1 ? dialog.dismiss() : dialog.accept());
  });
  const files = page.getByRole('combobox');
  await files.selectOption('second.giraflow.json');
  await expect(files).toHaveValue(FILE);
  await expect(editor(page)).toContainText('Mine');

  await page.reload();
  expect(asked).toEqual(['confirm', 'beforeunload']);
  await files.selectOption('second.giraflow.json');
  await expect(files).toHaveValue('second.giraflow.json');
  await expect(editor(page)).toContainText('Second');

  // Undo must not bring the first file into the second
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(editor(page)).toContainText('Second');
  expect(asked).toHaveLength(2);
});

test('a change from outside is shown, and never replaces unsaved text', async ({ page, open }) => {
  const { folder, read } = await open({ [FILE]: text(order) });
  await tab(page, 'Editor');
  replaceFile(path.join(folder, FILE), named('Outside 1'));
  await expect(editor(page)).toContainText('Outside 1');

  await write(page, named('Mine'));
  replaceFile(path.join(folder, FILE), named('Outside 2'));
  const notice = page.getByText('The file was changed elsewhere');
  await expect(notice).toBeVisible();
  await expect(editor(page)).toContainText('Mine');
  await page.getByRole('button', { name: 'Keep mine' }).click();
  await expect(notice).toBeHidden();
  expect(read(FILE)).toBe(named('Outside 2'));
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved!')).toBeVisible();
  expect(read(FILE)).toBe(named('Mine'));

  await write(page, named('Mine again'));
  replaceFile(path.join(folder, FILE), named('Outside 3'));
  await page.getByRole('button', { name: 'Load the file, discard mine' }).click();
  await expect(editor(page)).toContainText('Outside 3');
  await expect(page.getByText('Unsaved changes')).toBeHidden();
});

test('a broken file can be repaired in the editor', async ({ page, open }) => {
  const { read } = await open({ [FILE]: '{ "name": "Order", ' });
  await expect(page.getByText('This model cannot be shown yet')).toBeVisible();
  await page.getByRole('button', { name: 'Open it in the editor' }).click();
  await expect(editor(page)).toContainText('"Order"');
  await write(page, text(order));
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved!')).toBeVisible();
  expect(read(FILE)).toBe(text(order));
  await tab(page, 'Timeline');
  await expect(page.getByText('ShipOrder').first()).toBeVisible();
});

test('goes on after the connection was lost', async ({ page, open }) => {
  const { folder, stop, start } = await open({ [FILE]: text(order) });
  await tab(page, 'Info');
  await stop();
  await expect(page.getByText('Connection lost')).toBeVisible();
  fs.writeFileSync(path.join(folder, FILE), named('Meanwhile'));
  await start();
  await expect(page.getByRole('heading', { name: 'Meanwhile' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Connection lost')).toBeHidden();
});

test('an empty folder says what to do, and New creates a model', async ({ page, open }) => {
  const { read } = await open({});
  await expect(page.getByText('No model here yet')).toBeVisible();
  await page.getByRole('button', { name: 'New' }).click();
  await page.keyboard.type('Küche');
  await page.keyboard.press('Enter');
  await expect(page.getByText('DoSomething').first()).toBeVisible();
  expect(JSON.parse(read('küche.giraflow.json')).name).toBe('Küche');

  await page.getByRole('button', { name: 'New' }).click();
  await page.getByLabel('Name').fill('Küche');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('already exists');
});

test('wireframes: unsaved text stays, and scripts in them do not run', async ({ page, open }) => {
  const [state, actor] = [order.timeline[1], { ...order.timeline[2], wireframes: ['wireframes/a.html'] }];
  const html = `<!DOCTYPE html><html><head></head><body><h1>Old</h1><p id="out"></p><script>document.getElementById('out').textContent = 'running';
    fetch('/api/model', { method: 'POST', body: '{}' }).then(() => 'reached', () => 'blocked')
      .then(result => { document.getElementById('out').textContent = result; });
  </script></body></html>`;
  const { read } = await open({
    [FILE]: text({ name: 'W', timeline: [state, actor] }),
    'order.giraflow/wireframes/a.html': html,
  });
  const frame = page.frameLocator('iframe').first();
  await page.getByText('Worker').first().click();
  await expect(frame.getByText('Old')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(frame.locator('#out')).toBeEmpty();

  await page.locator('.toggle-switch').first().click();
  await write(page, html.replace('Old', 'Mine'));
  await tab(page, 'Info');
  await tab(page, 'Timeline');
  await page.getByText('Worker').first().click();
  await expect(frame.getByText('Mine')).toBeVisible();
  expect(read('order.giraflow/wireframes/a.html')).toBe(html);

  await page.locator('.toggle-switch').first().click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved!')).toBeVisible();
  expect(read('order.giraflow/wireframes/a.html')).toBe(html.replace('Old', 'Mine'));
});
