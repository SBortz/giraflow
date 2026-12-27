import { order, text } from '../helpers.js';
import { expect, test } from './fixtures.js';

const FILE = 'order.giraflow.json';
const shipped = { type: 'event', name: 'OrderShipped', tick: 50, producedBy: 'ShipOrder-40', note: 'The parcel is gone.' };
const model = text({ ...order, timeline: [...order.timeline, shipped] });

for (const kind of ['Vertical', 'Horizontal', '3D']) {
  test(`the story, from the beginning and from what is marked: ${kind}`, async ({ page, open }) => {
    await open({ [FILE]: model });
    if (kind === '3D') await page.getByRole('button', { name: '3D' }).click();
    else await page.getByTitle(new RegExp(`^${kind}`)).click();
    if (kind === '3D') await expect(page.getByText('Click a card')).toBeVisible();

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
    if (kind !== 'Vertical') {
      // What it is about is large, with what has led to it
      const stage = page.locator('.stage .thing');
      await expect(stage).toHaveCount(2);
      await expect(page.locator('.thing.now')).toContainText('Worker');
    }
    await page.keyboard.press('ArrowLeft');
    await expect(story).toContainText('2 / 5');
    await page.keyboard.press('End');
    await expect(story).toContainText('The parcel is gone.');
    await expect(story).toContainText('5 / 5');
    await page.keyboard.press('Escape');
    await expect(story).toHaveCount(0);

    // From the middle
    if (kind === 'Vertical') await page.locator('.tl-master-item', { hasText: 'Worker' }).click();
    if (kind === 'Horizontal') await page.getByTitle('Worker @30').click();
    if (kind === '3D') {
      await page.getByTitle(/^Vertical/).click();
      await page.locator('.tl-master-item', { hasText: 'Worker' }).click();
      await page.getByRole('button', { name: '3D' }).click();
      await expect(page.getByRole('button', { name: 'Turn the timeline' })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Story' }).click();
    await expect(story).toContainText('3 / 5');
  });
}

test('whoever moves the timeline in space pauses the story', async ({ page, open }) => {
  await open({ [FILE]: model });
  await page.getByRole('button', { name: '3D' }).click();
  await expect(page.getByText('Click a card')).toBeVisible();
  await page.getByRole('button', { name: 'Story' }).click();
  const story = page.getByRole('region', { name: 'Story' });
  await expect(story.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.mouse.move(300, 300);
  await page.mouse.wheel(0, 200);
  await expect(story.getByRole('button', { name: 'Go on' })).toBeVisible();
});
