import { order, text } from '../helpers.js';
import { editor, expect, tab, test, write } from './fixtures.js';

test.beforeEach(async ({ page }) => {
  await page.goto('http://localhost:4329/app');
  await tab(page, 'Editor');
});

test('begins with the smallest example, and says what the symbols mean', async ({ page }) => {
  await expect(page.getByRole('combobox')).toHaveValue('kitchen');
  await tab(page, 'Timeline');
  await expect(page.locator('.timeline-header')).toContainText(/○ Actor\s*▶ Command\s*● Event\s*◆ View/);
  await page.mouse.wheel(0, 2000);
  await tab(page, 'How-To');
  await expect(page.getByRole('heading', { name: 'How to use Giraflow' })).toBeInViewport();
  await expect(page.getByText('"Not more patties than were ordered"')).toBeVisible();
});

test('elements without an example do not stop the views', async ({ page }) => {
  await write(page, text(order));
  await tab(page, 'Slices & Scenarios');
  await page.locator('.slice-list').getByRole('button', { name: 'ShipOrder' }).click();
  await expect(page.getByRole('heading', { name: 'ShipOrder' })).toBeVisible();
  await tab(page, 'Info');
  await expect(page.getByRole('heading', { name: 'Order', exact: true })).toBeVisible();
});

test('text with an error is kept, and the page still works after a reload', async ({ page }) => {
  for (const broken of ['{"name":"x","timelin":[]}', '{"name": ']) {
    await write(page, broken);
    await page.reload();
    await expect(editor(page)).toContainText(broken);
    await tab(page, 'Timeline');
    await expect(page.getByText('This model cannot be shown yet')).toBeVisible();
    await page.getByRole('button', { name: 'Open it in the editor' }).click();
  }
  await write(page, text(order));
  await tab(page, 'Timeline');
  await expect(page.getByText('ShipOrder').first()).toBeVisible();
});

test('a model that a view cannot show only stops this view, until it is right again', async ({ page, errors }) => {
  const scenarios = [{ name: 'S', steps: [{ given: [null], then: 1 }] }];
  const specifications = [{ name: 'Orders', type: 'state', scenarios }];
  await write(page, text({ ...order, specifications }));
  await tab(page, 'Slices & Scenarios');
  await expect(page.getByText('This view cannot show the model')).toBeVisible();
  await tab(page, 'Info');
  await expect(page.getByRole('heading', { name: 'Order', exact: true })).toBeVisible();
  await tab(page, 'Editor');
  await write(page, text(order));
  await tab(page, 'Slices & Scenarios');
  await page.locator('.slice-list').getByRole('button', { name: 'ShipOrder' }).click();
  await expect(page.getByRole('heading', { name: 'ShipOrder' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('whoever changes an example gets a copy, which can be deleted', async ({ page }) => {
  const models = page.getByRole('combobox');
  const example = await models.inputValue();
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('"owner": "me",');
  await expect(editor(page)).toContainText('{"owner": "me",');
  await expect(models).toHaveValue(/^session-/);

  await models.selectOption(example);
  await expect(editor(page)).not.toContainText('"owner"');
  await models.selectOption({ index: 0 });
  await expect(editor(page)).toContainText('"owner": "me"');

  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(models).not.toHaveValue(/^session-/);
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);
});

test('two tabs do not delete the models of each other', async ({ page, context }) => {
  const second = await context.newPage();
  await second.goto('http://localhost:4329/app');
  await tab(second, 'Editor');
  await write(page, text({ ...order, name: 'From the first' }));
  await write(second, text({ ...order, name: 'From the second' }));
  for (const tabPage of [page, second]) {
    await expect(tabPage.locator('optgroup').first().locator('option')).toHaveText([
      'From the first',
      'From the second',
    ]);
  }
});

test('an edited example from an older version is not lost', async ({ page }) => {
  await page.evaluate(raw => {
    const id = 'shopping';
    localStorage.setItem(
      'giraflow-public-session',
      JSON.stringify({ selectedExampleId: id, currentExampleFolder: id, currentRawJson: raw, currentView: 'editor', editedWireframes: {} })
    );
  }, text({ ...order, name: 'Old work' }));
  await page.reload();
  await expect(editor(page)).toContainText('Old work');
  await expect(page.getByRole('combobox')).toHaveValue(/^session-/);
});

test('wireframes of the examples show the sketched elements', async ({ page }) => {
  await page.getByRole('combobox').selectOption('shopping');
  await tab(page, 'Timeline');
  await page.locator('.tl-item.actor, .timeline-item.actor, [class*="actor"]').first().click();
  const frame = page.frameLocator('iframe').first();
  await expect(frame.locator('wired-button, wired-card, wired-input').first()).toBeVisible();
  const defined = await frame.locator('body').evaluate(() => !!customElements.get('wired-button'));
  expect(defined).toBe(true);
});
