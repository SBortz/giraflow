import * as fs from 'node:fs';
import { order, text } from '../helpers.js';
import { expect, tab, test } from './fixtures.js';

// "Nothing leaves your computer" is a promise, so it is checked here

const views = ['Slices & Scenarios', 'Info', 'Editor', 'How-To', 'Timeline'];

/** The rules that the web server sends with the page */
const rules: { source: string; headers: { key: string; value: string }[] }[] = JSON.parse(fs.readFileSync('vercel.json', 'utf-8')).headers;
const policy = rules.find(r => r.source === '/app')!.headers.find(h => h.key === 'Content-Security-Policy')!.value;

test('the web version speaks with nobody else, and is not even allowed to', async ({ page }) => {
  const elsewhere: string[] = [];
  const refused: string[] = [];
  page.on('request', request => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http') && host !== 'localhost:4329') elsewhere.push(request.url());
  });
  page.on('console', message => message.text().includes('Content Security Policy') && refused.push(message.text()));
  await page.route('**/app', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': policy } });
  });
  await page.goto('http://localhost:4329/app');
  for (const view of views) await tab(page, view);
  // The sketched elements and the values from the model need scripts in the wireframe
  await expect(page.frameLocator('iframe').first().locator('wired-button')).toBeVisible();
  await expect(page.frameLocator('iframe').first().locator('[data-input]').first()).not.toBeEmpty();
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(page.locator('.canvas iframe')).toHaveCount(4);
  await page.getByRole('button', { name: 'Story' }).click();
  await expect(page.locator('.stage iframe').first()).toBeVisible();
  expect(elsewhere).toEqual([]);
  expect(refused).toEqual([]);

  const attempts = await page.evaluate(async () => {
    const isStopped = (send: () => Promise<unknown>) => send().then(() => false, () => true);
    const image = () => new Promise((resolve, reject) => Object.assign(new Image(), { onload: resolve, onerror: reject, src: 'https://example.com/a.png?model' }));
    return [await isStopped(() => fetch('https://example.com', { method: 'POST', body: 'model', mode: 'no-cors' })), await isStopped(image)];
  });
  expect(attempts).toEqual([true, true]);
  expect(refused.length).toBeGreaterThanOrEqual(2);
});

test('the installed version speaks with nobody else either', async ({ page, open }) => {
  const elsewhere: string[] = [];
  page.on('request', request => {
    const { protocol, hostname } = new URL(request.url());
    if (protocol.startsWith('http') && hostname !== 'localhost') elsewhere.push(request.url());
  });
  await open({ 'order.giraflow.json': text(order) });
  for (const view of views) await tab(page, view);
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(page.locator('.canvas canvas')).toBeVisible();
  // The fonts come along
  expect(await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replaceAll('"', '')))).toEqual(
    expect.arrayContaining(['Inter', 'JetBrains Mono'])
  );
  expect(elsewhere).toEqual([]);
});
