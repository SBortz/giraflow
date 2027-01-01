import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import { choose, expect, list, panel, test } from './fixtures.js';

const EMBED = 'http://localhost:4329/embed.html?model=';
const model = {
  name: 'Door',
  timeline: [
    { type: 'actor', name: 'Guest', tick: 1, role: 'Guest', readsView: [], sendsCommand: 'Knock', wireframes: ['wireframes/door.html'] },
    { type: 'command', name: 'Knock', tick: 2, example: { times: 3 } },
    { type: 'event', name: 'Knocked', tick: 3, producedBy: 'Knock-2', example: { times: 3 } },
  ],
};
const door = '<html><body><script type="module" src="/lib/wired-elements.js"></script><wired-button>Knock</wired-button></body></html>';

/** Another server than the one of Giraflow, with a page that has the model in it */
async function elsewhere(isOpen: boolean): Promise<{ address: string; close: () => void }> {
  const server = http.createServer((request, response) => {
    const { port } = server.address() as AddressInfo;
    const address = `http://localhost:${port}/door.giraflow.json`;
    const body = {
      '/door.giraflow.json': JSON.stringify(model),
      '/door.giraflow/wireframes/door.html': door,
      '/': `<!DOCTYPE html><p>Before</p><iframe src="${EMBED}${address}" width="900" height="560"></iframe><p style="height: 3000px">After</p>`,
    }[request.url!];
    response.writeHead(body ? 200 : 404, {
      'Content-Type': request.url!.endsWith('.json') ? 'application/json' : 'text/html',
      ...(isOpen && { 'Access-Control-Allow-Origin': '*' }),
    });
    response.end(body);
  });
  await new Promise<void>(resolve => server.listen(0, 'localhost', resolve));
  return { address: `http://localhost:${(server.address() as AddressInfo).port}`, close: () => server.close() };
}

test('a page elsewhere shows a model, and stays the page that it is', async ({ page }) => {
  const { address, close } = await elsewhere(true);
  await page.goto(address);
  const inside = page.frameLocator('iframe').first();
  await expect(inside.getByRole('heading', { name: 'Door' })).toBeVisible();
  await expect(inside.locator('.timeline-list li')).toHaveCount(3);
  // The wireframe is there, drawn with what only Giraflow has
  const wireframe = inside.frameLocator('.canvas iframe');
  await expect.poll(() => wireframe.locator('wired-button').evaluate(button => button.shadowRoot !== null)).toBe(true);

  // The wheel belongs to the page around it
  await inside.locator('canvas').hover();
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(200);

  // And so does "Back"
  const before = await page.evaluate(() => history.length);
  await inside.locator('.timeline-list button').filter({ hasText: 'Knocked' }).dispatchEvent('click');
  await expect(inside.locator('.ht-detail-panel')).toContainText('produced by');
  expect(await page.evaluate(() => history.length)).toBe(before);
  close();
});

test('opened alone, it is the same', async ({ page }) => {
  const { address, close } = await elsewhere(true);
  await page.goto(`${EMBED}${address}/door.giraflow.json`);
  await expect(list(page)).toHaveCount(3);
  await choose(page, 'Knocked');
  await expect(panel(page)).toContainText('Knocked');
  await expect(page.getByRole('button', { name: 'Editor' })).toHaveCount(0);
  close();
});

test('says why a model cannot be shown', async ({ page }) => {
  const { address, close } = await elsewhere(false);
  await page.goto(`${EMBED}${address}/door.giraflow.json`);
  await expect(page.getByRole('alert')).toContainText('Access-Control-Allow-Origin');
  await page.goto(EMBED);
  await expect(page.getByRole('alert')).toContainText('needs ?model=');
  close();
});
