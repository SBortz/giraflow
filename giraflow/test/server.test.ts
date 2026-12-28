import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, PAGE_POLICY } from '../src/server/server.js';
import { Workspace } from '../src/server/workspace.js';
import { folderWith, order, text } from './helpers.js';

const FILE = 'order.giraflow.json';
const PORT = 4397;
const OWN = `http://localhost:${PORT}`;
let folder: string;
let server: ReturnType<typeof createServer>;

/** fetch sets some headers itself, so this is the only way to send what other pages would send */
function send(method: string, url: string, { headers = {}, body }: { headers?: object; body?: string | Buffer[] } = {}) {
  return new Promise<{ status: number; headers: http.IncomingHttpHeaders; text: string }>((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, method, path: url, headers: { Host: `localhost:${PORT}`, ...headers } }, res => {
      const chunks: Buffer[] = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () =>
        resolve({ status: res.statusCode!, headers: res.headers, text: Buffer.concat(chunks).toString() })
      );
    });
    req.on('error', reject);
    if (Array.isArray(body)) {
      const [first, ...rest] = body;
      req.write(first);
      setTimeout(() => req.end(Buffer.concat(rest)), 50);
    } else req.end(body);
  });
}
const model = async () => JSON.parse((await send('GET', '/api/model')).text);

beforeAll(async () => {
  folder = folderWith({
    [FILE]: text(order),
    '.env': 'SECRET=1',
    'order.giraflow/wireframes/a.html': '<h1>Wireframe</h1>',
  });
  const workspace = new Workspace(folder);
  workspace.open(path.join(folder, FILE));
  server = createServer(workspace, { port: PORT, host: 'localhost' });
  await server.start();
});
afterAll(() => server.stop());

describe('other pages in the same browser', () => {
  const body = JSON.stringify({ file: FILE, raw: '{"timeline":[]}', basedOn: null });

  it.each([
    ['another page', { Origin: 'https://example.com' }],
    ['a sandboxed page', { Origin: 'null' }],
    ['another port', { Origin: 'http://localhost:1' }],
    ['a form without an origin', { 'Sec-Fetch-Site': 'cross-site' }],
    ['a name that points here', { Host: 'evil.example' }],
  ])('cannot change anything: %s', async (_, headers) => {
    const { status } = await send('POST', '/api/model', { headers, body });
    expect(status).toBe(403);
    expect(fs.readFileSync(path.join(folder, FILE), 'utf-8')).toBe(text(order));
  });

  it('cannot read the model', async () => {
    const foreign = await send('GET', '/api/model', { headers: { Origin: 'https://example.com' } });
    expect(foreign.status).toBe(403);
    const rebound = await send('GET', '/api/model', { headers: { Host: 'evil.example' } });
    expect(rebound.status).toBe(403);
    expect((await send('GET', '/api/model')).headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('the own page', () => {
  it('reads and saves, also characters that arrive in two parts', async () => {
    const { version } = await model();
    const raw = '{"name":"Küche","timeline":[]}';
    const bytes = Buffer.from(JSON.stringify({ file: FILE, raw, basedOn: version }));
    const middle = bytes.indexOf(Buffer.from('ü')) + 1;
    const { status } = await send('POST', '/api/model', {
      headers: { Origin: OWN },
      body: [bytes.subarray(0, middle), bytes.subarray(middle)],
    });
    expect(status).toBe(200);
    expect((await model()).raw).toBe(raw);

    const old = JSON.stringify({ file: FILE, raw: '{"timeline":[]}', basedOn: version });
    const conflict = await send('POST', '/api/model', { headers: { Origin: OWN }, body: old });
    expect(conflict.status).toBe(409);
    expect(JSON.parse(conflict.text)).toMatchObject({ saved: false, conflict: { raw } });
  });

  it('cannot open anything but models', async () => {
    const body = JSON.stringify({ file: path.join(folder, '.env') });
    expect((await send('POST', '/api/select-file', { body })).status).toBe(403);
    for (const url of ['/wireframes/../.env', '/wireframes/%2e%2e%2f.env', '/attachments/.env', '/.env']) {
      expect((await send('GET', url)).text).not.toContain('SECRET');
    }
  });

  it('shows wireframes in a sandbox, where nothing runs and nothing comes from elsewhere', async () => {
    const { status, headers } = await send('GET', '/wireframes/wireframes/a.html');
    expect(status).toBe(200);
    expect(headers['content-security-policy']).toMatch(/^sandbox; default-src 'none';(?!.*(script-src|connect-src|https?:))/);
  });

  it('has the same rules for the page as the web version', () => {
    const [{ source, headers }] = JSON.parse(fs.readFileSync('vercel.json', 'utf-8')).headers;
    expect(source).toBe('/app');
    expect(headers[0].value).toBe(PAGE_POLICY);
  });

  it('survives addresses and requests that make no sense', async () => {
    for (const url of ['/wireframes/%', '/attachments/%', '/%', '/wireframes/%00', '/wireframes/']) {
      expect((await send('GET', url)).status).toBeGreaterThanOrEqual(400);
    }
    expect((await send('POST', '/api/model', { body: 'no json' })).status).toBe(400);
    expect((await send('POST', '/api/model', { body: '{}' })).status).toBe(400);
    expect((await send('GET', '/api/model')).status).toBe(200);
  });
});
