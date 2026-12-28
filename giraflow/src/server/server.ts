import * as http from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi, sendFile } from './api.js';
import type { Workspace } from './workspace.js';

export interface ServerOptions {
  port: number;
  /** 'localhost' means that only this computer can reach it */
  host: string;
}

/** The page speaks with this server and with nobody else. The same rules as for the web version, in vercel.json */
export const PAGE_POLICY =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; " +
  "connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'";

// In dist: server is at dist/server/server/, client is at dist/client/
const CLIENT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client');

export function createServer(
  workspace: Workspace,
  { port, host }: ServerOptions
): { start(): Promise<void>; stop(): void } {
  const localOnly = ['localhost', '127.0.0.1', '::1'].includes(host);
  const api = createApi(workspace, localOnly);

  const server = http.createServer(async (req, res) => {
    if (await api.handle(req, res)) return;

    const pathname = (req.url ?? '/').split(/[?#]/)[0];
    let file: string;
    try {
      file = path.join(CLIENT, decodeURIComponent(pathname));
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain' }).end('Bad Request');
      return;
    }
    // Wireframes run in a sandbox, which counts as another origin. They need the sketched elements from here
    const isLibrary = pathname.startsWith('/lib/');
    const headers = isLibrary ? { 'Access-Control-Allow-Origin': '*' } : {};
    if (file.startsWith(CLIENT + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      if (sendFile(res, file, file.endsWith('index.html') ? { 'Content-Security-Policy': PAGE_POLICY } : headers)) return;
    }
    // All other addresses belong to the page
    if (isLibrary || !sendFile(res, path.join(CLIENT, 'index.html'), { 'Content-Security-Policy': PAGE_POLICY })) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not Found');
    }
  });

  return {
    start: () =>
      new Promise((resolve, reject) => {
        server.once('error', reject);
        // Not 'localhost', which can be ::1 only. Browsers try both, but not everything does
        server.listen(port, localOnly ? '127.0.0.1' : host, () => {
          server.off('error', reject);
          resolve();
        });
      }),
    stop: () => {
      api.close();
      server.close();
      workspace.close();
    },
  };
}
