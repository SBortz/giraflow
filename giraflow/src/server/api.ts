/**
 * What the browser can ask for and change, for the installed version and for development with Vite
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { type Workspace, WorkspaceError } from './workspace.js';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
/** Files from the folder of the model are shown, but may run nothing, and load nothing from elsewhere */
const SANDBOX = {
  'Content-Security-Policy':
    "sandbox; default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; media-src 'self'",
};
const MAX_BODY = 100 * 1024 * 1024;

export function sendFile(res: ServerResponse, file: string, headers = {}): boolean {
  let content: Buffer;
  try {
    content = fs.readFileSync(file);
  } catch {
    return false;
  }
  const type = MIME_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, ...headers }).end(content);
  return true;
}

function send(res: ServerResponse, status: number, body: unknown): true {
  res
    .writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    .end(JSON.stringify(body));
  return true;
}

function notFound(res: ServerResponse, what: string): true {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end(what);
  return true;
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new WorkspaceError('Too large', 413);
    chunks.push(chunk);
  }
  // Decoded at once, because a chunk can end in the middle of a character
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
  } catch {
    throw new WorkspaceError('The request has to be JSON');
  }
  if (typeof body !== 'object' || body === null) throw new WorkspaceError('The request has to be JSON');
  return body as Record<string, unknown>;
}

function string(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (typeof value !== 'string') throw new WorkspaceError(`"${key}" is missing`);
  return value;
}

/** Decoded, or null if it is not a valid address */
function rest(pathname: string, prefix: string): string | null {
  try {
    return decodeURIComponent(pathname.slice(prefix.length));
  } catch {
    return null;
  }
}

/**
 * Other pages in the same browser can send requests here too. They must not be able to change files, or to read them
 * under another name that points to this computer (DNS rebinding).
 */
function isAllowed(req: IncomingMessage, localOnly: boolean): boolean {
  const host = req.headers.host ?? '';
  // Then it can only be meant by one of these names
  if (localOnly && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) return false;
  const { origin } = req.headers;
  if (origin !== undefined) {
    // "null" comes from wireframes, which run in a sandbox and may load scripts from /lib, but nothing else
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  // Without an origin: ordinary requests of the page itself, or programs like curl
  const site = req.headers['sec-fetch-site'];
  return site === undefined || site === 'same-origin' || site === 'none' || req.method === 'GET';
}

/**
 * @param localOnly Only this computer can reach the server
 * @returns A handler that says whether the request was for it
 */
export function createApi(workspace: Workspace, localOnly: boolean): {
  handle(req: IncomingMessage, res: ServerResponse): Promise<boolean>;
  close(): void;
} {
  const listening = new Set<ServerResponse>();
  workspace.onChange((change, wireframes) => {
    for (const res of listening) res.write(`data: ${JSON.stringify({ change, wireframes })}\n\n`);
  });

  async function answer(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const pathname = (req.url ?? '/').split(/[?#]/)[0];
    if (!/^\/(events$|(api|wireframes|attachments)\/)/.test(pathname)) return false;
    if (!isAllowed(req, localOnly)) {
      const { host, origin } = req.headers;
      throw new WorkspaceError(
        origin === undefined
          ? `This is only for this computer, not for ${host}. To allow it, start giraflow with --host 0.0.0.0`
          : `Not allowed for ${origin}`,
        403
      );
    }
    const route = `${req.method === 'HEAD' ? 'GET' : req.method} ${pathname}`;

    switch (route) {
      case 'GET /events': {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        res.write(': hello\n\n');
        listening.add(res);
        const ping = setInterval(() => res.write(': ping\n\n'), 30_000);
        req.on('close', () => {
          clearInterval(ping);
          listening.delete(res);
        });
        return true;
      }
      case 'GET /api/model': {
        const nothing = { watchedFile: '', raw: '', version: '', model: null, error: null };
        return send(res, 200, {
          ...(workspace.file ?? nothing),
          availableFiles: workspace.availableFiles(),
        });
      }
      case 'POST /api/model': {
        const body = await readBody(req);
        const basedOn = typeof body.basedOn === 'string' ? body.basedOn : null;
        const result = workspace.save(string(body, 'file'), string(body, 'raw'), basedOn);
        return send(res, result.saved ? 200 : 409, result);
      }
      case 'POST /api/select-file':
        workspace.select(string(await readBody(req), 'file'));
        return send(res, 200, { success: true });
      case 'POST /api/create-file':
        return send(res, 200, {
          success: true,
          fileName: workspace.create(string(await readBody(req), 'name')),
        });
      case 'POST /api/wireframe': {
        const body = await readBody(req);
        if (body.file !== workspace.file?.watchedFile) {
          throw new WorkspaceError('Another model has been opened meanwhile', 409);
        }
        workspace.saveWireframe(string(body, 'filename'), string(body, 'content'), body.isNew === true);
        return send(res, 200, { success: true });
      }
    }

    if (route.startsWith('GET /wireframes/')) {
      const name = rest(pathname, '/wireframes/');
      const file = name && workspace.assetPath(name);
      return (!!file && sendFile(res, file, SANDBOX)) || notFound(res, 'Wireframe not found');
    }
    if (route.startsWith('GET /attachments/')) {
      const name = rest(pathname, '/attachments/');
      const file = name && workspace.attachmentPath(name);
      return (!!file && sendFile(res, file, SANDBOX)) || notFound(res, 'Attachment not found');
    }
    return notFound(res, 'Not found');
  }

  return {
    async handle(req, res) {
      try {
        return await answer(req, res);
      } catch (error) {
        const status = error instanceof WorkspaceError ? error.status : 500;
        const message = error instanceof Error ? error.message : String(error);
        if (status === 500) console.error(`  ${req.method} ${req.url}: ${message}`);
        if (res.headersSent) res.end();
        else send(res, status, { error: message });
        return true;
      }
    },
    close() {
      for (const res of listening) res.end();
    },
  };
}
