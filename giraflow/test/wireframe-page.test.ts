import { expect, it, vi } from 'vitest';
import { buildConnections } from '../src/client/lib/models/connections.js';
import { buildTimelineViewModel } from '../src/client/lib/models/timeline-model.js';
import { deviceOf, momentOf, pageAt } from '../src/client/lib/wireframes.js';
import { readModel } from '../src/shared/read-model.js';

it('knows what an actor sees and does at one place', () => {
  const timeline = [
    { type: 'state', name: 'Todos', tick: 1, sourcedFrom: [], example: [] },
    { type: 'state', name: 'Todos', tick: 2, sourcedFrom: [], example: ['Buy milk'] },
    { type: 'state', name: 'Quiet', tick: 2, sourcedFrom: [] },
    { type: 'actor', name: 'User', tick: 3, readsView: ['Todos', 'Quiet'], sendsCommand: 'Add' },
    { type: 'command', name: 'Add', tick: 4, example: { title: 'Walk dog' } },
  ];
  const { items } = buildTimelineViewModel(readModel(JSON.stringify({ timeline })).model);
  expect(momentOf('tick-3', items, buildConnections(items))).toEqual({
    views: [['Buy milk']],
    command: { name: 'Add', example: { title: 'Walk dog' } },
  });
});

it('puts what it shows safely into the page', () => {
  const moment = { views: [{ text: '</script><b>$& $1' }], command: null };
  vi.stubGlobal('location', { origin: 'http://localhost:4321' });
  const page = pageAt('<script>own()</script><html><head><title>x</title></head><body>B</body></html>', '/wireframes/a.html', moment);
  // The rules come first, whatever the page begins with, and only our script has the secret of this one page
  expect(page).toMatch(/^<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-[\da-f]{32}' /);
  expect(page).toContain('<base href="/wireframes/a.html">');
  const [, nonce] = page.match(/'nonce-([\da-f]+)'/)!;
  expect(page.split(`<script nonce="${nonce}">`)).toHaveLength(2);
  expect(pageAt('', '/a.html', moment)).not.toContain(nonce);
  expect(page.match(/<\/script>/g)).toHaveLength(2);
  expect(page).toContain('$& $1');
  expect(page.endsWith('</script></body></html>')).toBe(true);
});

it('reads the device from the viewport', () => {
  const meta = (content: string) => deviceOf(`<head><meta name="viewport" content="${content}"></head>`);
  expect([meta('width=390'), meta('width=768, initial-scale=1'), meta('width=1280')]).toEqual(['phone', 'tablet', 'desktop']);
  expect([meta('width=device-width, initial-scale=1.0'), deviceOf('<p>')]).toEqual([null, null]);
});
