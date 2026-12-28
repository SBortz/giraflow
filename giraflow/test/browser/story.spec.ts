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

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });

  test('a large button starts the story, and a swipe turns the page', async ({ page, open }) => {
    await open({ [FILE]: model });
    await page.getByRole('button', { name: 'Play the story' }).tap();
    const story = page.getByRole('region', { name: 'Story' });
    await expect(story).toContainText('1 / 5');
    await expect(page.getByRole('button', { name: 'Play the story' })).toHaveCount(0);

    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...touchPoints: { x: number; y: number }[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints });
    const swipe = async (x: number, y: number) => {
      await touch('touchStart', { x: 200, y: 400 });
      for (let i = 1; i <= 4; i++) await touch('touchMove', { x: 200 + (x * i) / 4, y: 400 + (y * i) / 4 });
      await touch('touchEnd');
    };
    await swipe(-120, 10);
    await expect(story).toContainText('2 / 5');
    await swipe(-120, 0);
    await expect(story).toContainText('3 / 5');
    await swipe(120, 0);
    await expect(story).toContainText('2 / 5');
    // It waits now, and up, down or a tap turns no page
    await swipe(20, 150);
    await swipe(-20, 0);
    await expect(story.getByRole('button', { name: 'Go on' })).toBeVisible();
    await page.waitForTimeout(600);
    await expect(story).toContainText('2 / 5');

    // Afterwards one finger moves the timeline again
    await story.getByRole('button', { name: 'End the story' }).tap();
    await page.waitForTimeout(1200);
    const canvas = page.locator('.canvas canvas');
    const before = await canvas.screenshot();
    await swipe(-150, 0);
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  });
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
