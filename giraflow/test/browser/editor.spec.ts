import { order, text } from '../helpers.js';
import { editor, expect, tab, test, write } from './fixtures.js';

const shipped = { type: 'event', name: 'OrderShipped', tick: 50, producedBy: 'ShipOrder-40' };
const placed = { ...order.timeline[0], system: 'Shop' };
const right = { ...order, timeline: [placed, ...order.timeline.slice(1), shipped] };

test('the editor lists and underlines what cannot be right, and goes there', async ({ page, open }) => {
  await open({ 'order.giraflow.json': text(right) });
  await tab(page, 'Editor');
  await expect(editor(page)).toContainText('OrderShipped');
  await expect(page.getByRole('status')).toHaveCount(0);

  await write(page, text(right).replace('"ShipOrder-40"', '"ShipOrder-30"'));
  await expect(page.getByRole('status')).toContainText('Hints (2)');
  await expect(page.locator('.cm-lintRange-warning').first()).toHaveText('"ShipOrder"');
  await page.getByRole('button', { name: /Did you mean "ShipOrder-40"/ }).click();
  await page.keyboard.type('"ShipOrder-40"');
  await expect(page.getByRole('status')).toHaveCount(0);

  await write(page, text(right).replace('"sourcedFrom"', '"sourceFrom"'));
  await expect(page.getByRole('status')).toContainText('Does not fit the format (2)');
  await expect(page.getByRole('status')).toContainText('"sourceFrom" is not known here');
  await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled();

  await write(page, '{ "name": "x" "timeline": [] }');
  await expect(page.getByRole('status')).toContainText('This is not valid JSON yet');
  await expect(page.locator('.cm-lintRange-error, .cm-lintPoint-error')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
});
