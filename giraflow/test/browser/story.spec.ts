import { order, text } from '../helpers.js';
import { choose, expect, test } from './fixtures.js';

const FILE = 'order.giraflow.json';
const shipped = { type: 'event', name: 'OrderShipped', tick: 50, producedBy: 'ShipOrder-40', note: 'The parcel is gone.' };
const model = text({ ...order, timeline: [...order.timeline, shipped] });

test('the story, from the beginning and from what is marked', async ({ page, open }) => {
  await open({ [FILE]: model });
  await expect(page.getByText('Click a card')).toBeVisible();

  await page.getByRole('button', { name: 'Story' }).click();
  const story = page.getByRole('region', { name: 'Story' });
  await expect(story).toContainText('OrderPlaced.');
  await expect(story).toContainText('1 / 5');
  // It goes on by itself, without hurry
  await expect(story).toContainText('2 / 5', { timeout: 8000 });
  // Whoever turns the pages sets the pace
  await page.keyboard.press('ArrowRight');
  await expect(story).toContainText('3 / 5');
  await expect(story.getByRole('button', { name: 'Go on' })).toBeVisible();
  // What it is about is large, with what has led to it
  await expect(page.locator('.stage .thing')).toHaveCount(2);
  await expect(page.locator('.thing.now')).toContainText('Worker');
  await page.keyboard.press('ArrowLeft');
  await expect(story).toContainText('2 / 5');
  await page.keyboard.press('End');
  await expect(story).toContainText('The parcel is gone.');
  await expect(story).toContainText('5 / 5');
  await page.keyboard.press('Escape');
  await expect(story).toHaveCount(0);

  // From the middle
  await choose(page, 'Worker');
  await page.getByRole('button', { name: 'Story' }).click();
  await expect(story).toContainText('3 / 5');
});

test('whoever moves the timeline in space pauses the story', async ({ page, open }) => {
  await open({ [FILE]: model });
  await expect(page.getByText('Click a card')).toBeVisible();
  await page.getByRole('button', { name: 'Story' }).click();
  const story = page.getByRole('region', { name: 'Story' });
  await expect(story.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.mouse.move(300, 300);
  await page.mouse.wheel(0, 200);
  await expect(story.getByRole('button', { name: 'Go on' })).toBeVisible();
});
