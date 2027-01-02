import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.js';

const model = {
  name: 'Door',
  timeline: [
    { type: 'chapter', name: 'Outside', tick: 1 },
    { type: 'actor', name: 'Guest', tick: 1, readsView: [], sendsCommand: 'Knock', wireframes: ['wireframes/door.html'] },
    { type: 'command', name: 'Knock', tick: 2, example: { times: 3 } },
    { type: 'event', name: 'Knocked', tick: 3, producedBy: 'Knock-2', example: { times: 3 } },
    { type: 'chapter', name: 'Inside', tick: 4 },
    { type: 'state', name: 'Bell', tick: 4, sourcedFrom: ['Knocked'], example: { rings: true } },
  ],
};

/** A page that brings a model itself and tells its story */
async function around(page: Page, steered: string, startsAt = 0): Promise<() => void> {
  const html = `<!DOCTYPE html><iframe src="http://localhost:4329/embed.html?${steered}" width="1100" height="320"></iframe><script>
    const said = (window.said = []), frame = document.querySelector('iframe').contentWindow;
    window.say = message => frame.postMessage(message, '*');
    addEventListener('message', ({ data, source }) => {
      if (source !== frame || !data.giraflow) return;
      said.push(data);
      if (data.giraflow === 'ready' && ${startsAt}) say({ giraflow: 'at', tick: ${startsAt}, isPlaying: true });
      if (data.giraflow === 'ready') say({ giraflow: 'show', model: ${JSON.stringify(model)}, wireframes: { 'wireframes/door.html': '<body>A door</body>' } });
    });
  </script>`;
  const server = http.createServer((_, response) => response.writeHead(200, { 'Content-Type': 'text/html' }).end(html));
  await new Promise<void>(resolve => server.listen(0, 'localhost', resolve));
  await page.goto(`http://localhost:${(server.address() as AddressInfo).port}`);
  return () => server.close();
}
const said = (page: Page) => page.evaluate(() => (window as any).said);
const say = (page: Page, message: unknown) => page.evaluate(m => (window as any).say(m), message);

test('a page around it tells the story, and hears what somebody chooses in the timeline', async ({ page }) => {
  const close = await around(page, 'steered');
  const inside = page.frameLocator('iframe');
  const now = inside.locator('nav [aria-current=step]');
  await expect(inside.getByRole('button', { name: 'Step 1: Guest' })).toHaveAttribute('aria-current', 'step');
  // It does not go on by itself
  await page.waitForTimeout(5000);
  await expect(now).toHaveAccessibleName('Step 1: Guest');

  await say(page, { giraflow: 'at', tick: 3, name: 'Knocked' });
  await expect(now).toHaveAccessibleName('Step 3: Knocked');
  // What comes from there does not go back there
  expect(await said(page)).toEqual([{ giraflow: 'ready' }]);

  await inside.getByRole('button', { name: 'The step before' }).click();
  await inside.getByRole('button', { name: 'Chapter 2: Inside' }).click();
  await inside.getByRole('button', { name: 'Pause' }).click();
  await inside.getByRole('button', { name: 'Go on' }).click();
  await expect.poll(async () => (await said(page)).slice(1)).toEqual([
    { giraflow: 'go', tick: 2, name: 'Knock' },
    { giraflow: 'go', tick: 4, name: 'Bell' },
    { giraflow: 'pause' },
    // It was the last step, so it begins again
    { giraflow: 'go', tick: 1, name: 'Guest' },
    { giraflow: 'play' },
  ]);
  await say(page, { giraflow: 'at', tick: 4, isPlaying: false });
  await expect(inside.getByRole('button', { name: 'Go on' })).toBeVisible();
  close();
});

test('a model that the page brings itself can also be shown without being steered', async ({ page }) => {
  const close = await around(page, '');
  await expect(page.frameLocator('iframe').getByRole('heading', { name: 'Door' })).toBeVisible();
  close();
});

test('the page may say where the story is before the model is there', async ({ page }) => {
  const close = await around(page, 'steered', 2);
  await expect(page.frameLocator('iframe').locator('nav [aria-current=step]')).toHaveAccessibleName('Step 2: Knock');
  close();
});
