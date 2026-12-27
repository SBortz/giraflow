import { order, text } from '../helpers.js';
import { expect, tab, test } from './fixtures.js';

test('the timeline in space: arrow keys, details, references and the filter', async ({ page, open }) => {
  const second = [
    { type: 'event', name: 'OrderShipped', tick: 50, producedBy: 'ShipOrder-40', system: 'Post' },
    { type: 'state', name: 'Parcels', tick: 60, sourcedFrom: ['OrderShipped'] },
  ];
  await open({ 'order.giraflow.json': text({ ...order, timeline: [...order.timeline, ...second] }) });
  await page.getByRole('button', { name: '3D' }).click();
  const stage = page.getByRole('img', { name: 'The timeline in space' });
  await expect(stage.locator('canvas')).toBeVisible();
  await expect(page.getByText('Click a card to follow its path')).toBeVisible();
  // Something is drawn: an empty stage makes a small picture
  await expect.poll(async () => (await stage.locator('canvas').screenshot()).length).toBeGreaterThan(20_000);

  const panel = page.locator('.ht-detail-panel');
  await page.keyboard.press('ArrowRight');
  await expect(panel).toContainText('OrderPlaced');
  await page.keyboard.press('ArrowRight');
  await expect(panel).toContainText('Orders');
  await tab(page, 'Info');
  await tab(page, 'Timeline');
  await expect(stage.locator('canvas')).toBeVisible();

  await page.getByRole('button', { name: 'Filter' }).click();
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByText('3 of 6 elements')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await panel.getByRole('button', { name: 'ShipOrder-40' }).click();
  await expect(panel).toContainText('ShipOrder @40');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

  test('one finger taps and moves, two zoom, and nothing else happens by accident', async ({ page, open }) => {
    await open({ 'order.giraflow.json': text(order) });
    await page.getByRole('button', { name: '3D' }).click();
    const canvas = page.getByRole('img', { name: 'The timeline in space' }).locator('canvas');
    await expect(page.getByText('Tap a card')).toBeVisible();
    await page.waitForTimeout(500);

    // Where a card is, says the cursor of a mouse
    const box = (await canvas.boundingBox())!;
    let card: { x: number; y: number } | undefined;
    for (let y = box.y + 100; !card && y < box.y + box.height - 60; y += 12) {
      for (let x = 40; !card && x < 350; x += 30) {
        await page.mouse.move(x, y);
        if ((await canvas.evaluate(el => el.style.cursor)) === 'pointer') card = { x: x + 4, y: y + 4 };
      }
    }
    expect(card).toBeDefined();

    const client = await page.context().newCDPSession(page);
    const touch = (type: string, ...points: { x: number; y: number }[]) =>
      client.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: points.map((p, id) => ({ ...p, id })) });
    const { x, y } = card!;
    const panel = page.locator('.ht-detail-panel');
    const picture = async () => (await canvas.screenshot()).toString('base64');

    // Two fingers on the card, apart, and lifted one after the other
    const before = await picture();
    await touch('touchStart', { x, y });
    await touch('touchStart', { x, y }, { x: x + 40, y: y + 40 });
    for (let i = 1; i <= 6; i++) await touch('touchMove', { x, y }, { x: x + 40 + i * 15, y: y + 40 + i * 15 });
    await touch('touchEnd', { x, y });
    await touch('touchEnd');
    await page.waitForTimeout(300);
    expect((await picture()) === before).toBe(false);
    await expect(panel).toHaveCount(0);

    // Moving is no tap either
    await page.getByRole('button', { name: 'Fit' }).click();
    await page.waitForTimeout(900);
    await touch('touchStart', { x, y });
    for (let i = 1; i <= 5; i++) await touch('touchMove', { x: x - i * 12, y });
    await touch('touchEnd');
    await expect(panel).toHaveCount(0);

    await page.reload();
    await expect(page.getByText('Tap a card')).toBeVisible();
    await page.waitForTimeout(500);
    await touch('touchStart', { x, y });
    await touch('touchMove', { x: x + 6, y: y + 3 }); // a finger is never still
    await touch('touchEnd');
    await expect(panel).toBeVisible();
    // The path can still be seen above the details
    expect((await panel.boundingBox())!.y).toBeGreaterThan(300);
  });
});

test('wireframes stand on the device they are made for', async ({ page, open }) => {
  const actor = { ...order.timeline[2], wireframes: ['wireframes/a.html', 'wireframes/b.html', 'wireframes/missing.html'] };
  const html = (name: string, meta: string) => `<!DOCTYPE html><html><head>${meta}</head><body><h1>${name}</h1></body></html>`;
  await open({
    'order.giraflow.json': text({ ...order, timeline: [order.timeline[1], actor] }),
    'order.giraflow/wireframes/a.html': html('On the phone', '<meta name="viewport" content="width=390">'),
    'order.giraflow/wireframes/b.html': html('Somewhere', ''),
  });
  await page.getByText('Worker').first().click();
  const frame = page.locator('iframe').first();
  await expect(frame).toHaveCSS('width', '390px');
  await page.getByRole('button', { name: 'As on a tablet' }).first().click();
  await expect(frame).toHaveCSS('width', '768px');
  await page.getByRole('button', { name: 'As wide as there is room' }).first().click();
  await expect(frame).not.toHaveCSS('width', '768px');

  await page.getByRole('button', { name: '3D' }).click();
  const screens = page.locator('.canvas iframe');
  await expect(screens).toHaveCount(2);
  await expect(page.frameLocator('.canvas iframe').first().getByText('On the phone')).toBeVisible();
  const sizes = await screens.evaluateAll(all => all.map(el => (el as HTMLElement).offsetWidth));
  expect(sizes).toEqual([390, 1280]);
});
