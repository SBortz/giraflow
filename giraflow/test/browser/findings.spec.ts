import { text } from '../helpers.js';
import { choose, expect, panel, tab, test } from './fixtures.js';

const door = (view: object) => ({
  name: 'Door',
  timeline: [
    { type: 'event', name: 'Rang', tick: 1, system: 'Bell', example: { ring: 'R-1', door: 'North' } },
    { type: 'state', name: 'Waiting', tick: 2, sourcedFrom: ['Rang'], example: view },
    { type: 'actor', name: 'Guard', tick: 3, readsView: ['Waiting'], sendsCommand: 'Open', wireframes: ['guard.html'] },
    { type: 'command', name: 'Open', tick: 4, example: { ring: 'R-1' } },
    { type: 'event', name: 'Opened', tick: 5, producedBy: 'Open-4', example: { ring: 'R-1' } },
  ],
});
const page1 = '<meta name="viewport" content="width=390"><p data-show="door"></p><button data-command="Open">Open</button>';
const model = 'door.giraflow.json';

test('the timeline lists what is to check, leads there, and says what it is', async ({ page, open }) => {
  const { folder } = await open({ [model]: text(door({ door: 'North' })), 'door.giraflow/guard.html': page1 });
  // Only the wireframe tells that the guard does not see it
  await page.getByRole('button', { name: '1 to check' }).click();
  await expect(page.getByRole('heading', { name: 'Information Completeness Check (1)' })).toBeVisible();
  await page.getByRole('button', { name: /How does Guard know "ring"/ }).click();
  await expect(panel(page)).toContainText('Open @4');
  await expect(panel(page)).toContainText('How does Guard know "ring"?');
  await choose(page, 'Waiting');
  await expect(panel(page)).not.toContainText('Information Completeness Check');

  // As soon as it is there, there is nothing to check any more
  const { writeFileSync } = await import('node:fs');
  writeFileSync(`${folder}/${model}`, text(door({ door: 'North', ring: 'R-1' })));
  await expect(page.getByRole('button', { name: /to check/ })).toHaveCount(0);

  const wrong = door({ door: 'North', ring: 'R-1' });
  Object.assign(wrong.timeline[1], { colour: 'green', sourcedFrom: ['Rung'] });
  writeFileSync(`${folder}/${model}`, text(wrong));
  await page.getByRole('button', { name: /to check/ }).click();
  await expect(page.getByRole('heading', { name: 'Does not fit the format (1)' })).toBeVisible();
  await expect(page.getByRole('button', { name: /There is no event "Rung"/ })).toBeVisible();

  // What is not about a card is shown in the text
  writeFileSync(`${folder}/${model}`, '{ "name": ');
  await page.getByRole('button', { name: /not valid JSON/ }).click();
  await expect(page.locator('.cm-editor')).toBeVisible();
});

test('the story and the examples are not disturbed by it', async ({ page, open }) => {
  await open({ [model]: text(door({ door: 'North' })), 'door.giraflow/guard.html': page1 });
  await expect(page.getByRole('button', { name: '1 to check' })).toBeVisible();
  await page.getByRole('button', { name: 'Story', exact: true }).click();
  await expect(page.getByRole('button', { name: /to check/ })).toHaveCount(0);
  await page.goto('http://localhost:4329/app');
  await expect(page.getByRole('combobox')).toHaveValue('kitchen');
  await page.waitForTimeout(1500);
  await expect(page.getByRole('button', { name: /to check/ })).toHaveCount(0);
  await tab(page, 'Editor');
  await expect(page.getByRole('status')).toHaveCount(0);
});
