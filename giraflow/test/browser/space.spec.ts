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

test('the sketched elements show values too, although they are ready later', async ({ page, open }) => {
  const actor = { type: 'actor', name: 'Guest', tick: 2, readsView: 'Menu', sendsCommand: 'Order', wireframes: ['a.html'] };
  const timeline = [
    { type: 'state', name: 'Menu', tick: 1, sourcedFrom: [], example: { open: true } },
    actor,
    { type: 'command', name: 'Order', tick: 3, example: { burgers: 3 } },
  ];
  await open({
    'm.giraflow.json': text({ name: 'M', timeline }),
    'm.giraflow/a.html': `<!DOCTYPE html><html><head><script type="module" src="/lib/wired-elements.js"></script></head>
      <body><wired-input data-input="burgers"></wired-input><wired-checkbox data-show="open"></wired-checkbox></body></html>`,
  });
  const frame = page.frameLocator('#tick-2 iframe');
  await expect(frame.locator('wired-input input')).toHaveValue('3');
  await expect.poll(() => frame.locator('wired-checkbox').evaluate(el => (el as HTMLInputElement).checked)).toBe(true);
});

test('however far somebody turns it, they stay in front of the timeline', async ({ page, open }) => {
  const guest = (tick: number) => ({ type: 'actor', name: `Guest${tick}`, tick, readsView: [], wireframes: ['a.html'] });
  await open({
    'm.giraflow.json': text({ name: 'M', timeline: [guest(1), guest(2), guest(3)] }),
    'm.giraflow/a.html': '<!DOCTYPE html><html><head><meta name="viewport" content="width=390"></head><body>Hello</body></html>',
  });
  await page.getByRole('button', { name: '3D' }).click();
  const screens = page.locator('.canvas iframe');
  await expect(screens).toHaveCount(3);
  // From behind, the first one would be on the right
  const lefts = async () => Promise.all([0, 1, 2].map(async i => (await screens.nth(i).boundingBox())!.x));
  const isInOrder = async () => {
    const [a, b, c] = await lefts();
    return a < b && b < c;
  };
  await expect.poll(isInOrder).toBe(true);
  const cube = (await page.getByRole('button', { name: 'Turn the timeline' }).boundingBox())!;
  const [x, y] = [cube.x + 25, cube.y + 25];
  // Half a turn to each side would be 260 pixels
  for (const [dx, dy] of [[-260, 0], [520, 0], [0, 300], [0, -600]]) {
    const before = String(await lefts());
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => String(await lefts())).not.toBe(before);
    expect(await isInOrder(), `${dx}, ${dy}`).toBe(true);
  }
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

    // The cube turns with one finger, and a tap on it leads to the next angle
    const pad = page.getByRole('button', { name: 'Turn the timeline' });
    const cube = (await pad.boundingBox())!;
    const [px, py] = [cube.x + 25, cube.y + 25];
    let last = await picture();
    await touch('touchStart', { x: px, y: py });
    for (let i = 1; i <= 5; i++) await touch('touchMove', { x: px - i * 20, y: py });
    await touch('touchEnd');
    // However long this computer needs to draw
    await expect.poll(async () => (await picture()) === last, { message: 'dragged the cube' }).toBe(false);
    await page.waitForTimeout(500);
    last = await picture();
    await page.touchscreen.tap(px, py);
    await expect.poll(async () => (await picture()) === last, { message: 'tapped the cube', timeout: 10_000 }).toBe(false);
    await page.waitForTimeout(900);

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

test('a wireframe shows the state of the model, and which button sends the command', async ({ page, open }) => {
  const todos = (tick: number, example: unknown) => ({ type: 'state', name: 'Todos', tick, sourcedFrom: [], example });
  const user = (tick: number, sendsCommand: string) => ({
    type: 'actor', name: 'User', tick, readsView: 'Todos', sendsCommand, wireframes: ['wireframes/todos.html'],
  });
  const timeline = [
    todos(1, []),
    user(2, 'AddTodo'),
    { type: 'command', name: 'AddTodo', tick: 3, example: { title: 'Buy milk' } },
    todos(4, [{ id: 't-1', title: 'Buy milk', done: true }, { id: 't-2', title: 'Walk dog', done: false }]),
    user(5, 'FinishTodo'),
    { type: 'command', name: 'FinishTodo', tick: 6, example: { todoId: 't-2' } },
  ];
  await open({
    'todo.giraflow.json': text({ name: 'Todo', timeline }),
    'todo.giraflow/wireframes/todos.html': `<!DOCTYPE html><html><head><meta name="viewport" content="width=390"></head><body>
      <input data-input="title"><button data-command="AddTodo">Add</button>
      <ul><li data-each="."><input type="checkbox" data-show="done" data-command="FinishTodo"><b data-show="title"></b></li></ul>
      <p data-show="count"></p></body></html>`,
  });
  // The same file at two places
  const first = page.frameLocator('#tick-2 iframe');
  const second = page.frameLocator('#tick-5 iframe');
  await expect(first.locator('li')).toHaveCount(0);
  await expect(first.locator('input').first()).toHaveValue('Buy milk');
  await expect(first.getByTitle('Sends AddTodo')).toHaveText('Add');
  await expect(second.locator('li')).toHaveText(['Buy milk', 'Walk dog']);
  await expect(second.getByRole('checkbox').first()).toBeChecked();
  // The entry that the command is about, not the first
  await expect(second.locator('li').nth(1).getByTitle('Sends FinishTodo')).toHaveCount(1);
  await expect(second.locator('li').nth(0).getByTitle('Sends FinishTodo')).toHaveCount(0);
  // What belongs to another command stays empty
  await expect(second.locator('input').first()).toHaveValue('');
  // Something that the view does not have
  await expect(second.getByTitle('"count" is not in the example of the view')).toHaveCount(1);

  await page.getByRole('button', { name: '3D' }).click();
  await expect(page.frameLocator('.canvas iframe').last().locator('li')).toHaveText(['Buy milk', 'Walk dog']);
});

test('one view alone, with all its events and who sees it, and back again', async ({ page, open }) => {
  const placed = (tick: number) => ({ type: 'event', name: 'OrderPlaced', tick, system: 'Shop' });
  const orders = (tick: number) => ({ type: 'state', name: 'Orders', tick, sourcedFrom: ['OrderPlaced'], example: { tick } });
  const worker = { type: 'actor', name: 'Worker', tick: 50, readsView: 'Orders' };
  const other = { type: 'event', name: 'Weather', tick: 15, system: 'Sky' };
  await open({ 'o.giraflow.json': text({ name: 'O', timeline: [placed(10), other, orders(20), placed(30), orders(40), worker] }) });
  await page.getByRole('button', { name: '3D' }).click();
  await expect(page.getByText('Click a card')).toBeVisible();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  const panel = page.locator('.ht-detail-panel');
  await expect(panel).toContainText('Orders @40');
  await panel.getByRole('button', { name: 'Only what made this view, and who sees it' }).click();
  await expect(page.getByText('4 of 6 elements')).toBeVisible();

  // To the place before, and the arrow keys stay among what is shown
  await page.getByTitle('The place before').click();
  await expect(page.getByText('2 of 6 elements')).toBeVisible();
  await expect(panel).toContainText('Orders @20');
  await page.keyboard.press('ArrowLeft');
  await expect(panel).toContainText('OrderPlaced @10');

  // The other timelines show the same
  await page.getByTitle(/^Horizontal/).click();
  await expect(page.locator('.ht-element')).toHaveCount(2);
  await page.getByRole('button', { name: 'Back to everything' }).click();
  await expect(page.locator('.ht-element')).toHaveCount(6);
});
