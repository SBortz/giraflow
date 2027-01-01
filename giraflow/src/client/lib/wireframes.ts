/** Loading and showing wireframes, for the viewer and for the devices in space */

import type { Connection, TimelineItem } from './models';
import pageScript from './wireframe-page.js?raw';

export type Device = 'phone' | 'tablet' | 'desktop';

/** In CSS pixels */
export const DEVICES: Record<Device, { width: number; height: number }> = {
  phone: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
};

export const isImage = (src: string) => /\.(png|jpe?g|gif|svg|webp)$/i.test(src);

/** What a wireframe is made for, from <meta name="viewport" content="width=390">. Null if it does not say */
export function deviceOf(html: string): Device | null {
  const meta = html.match(/<meta[^>]*name=["']viewport["'][^>]*>/i)?.[0];
  const width = Number(meta?.match(/\bwidth=(\d+)/)?.[1]);
  if (!width) return null;
  return width < 600 ? 'phone' : width < 1100 ? 'tablet' : 'desktop';
}

/** Reads them from a folder that the browser has opened. Without one, they have a real address */
let readFromFolder: ((name: string) => Promise<string | null>) | null = null;
export const readWireframesFrom = (read: typeof readFromFolder) => (readFromFolder = read);

/** Otherwise the browser would show the old one again */
export const latest = (src: string, version: number) => (version > 0 && !src.startsWith('blob:') ? `${src}?_t=${version}` : src);

export async function loadWireframe(address: string): Promise<{ status: 'there' | 'new' | 'failed'; text: string }> {
  try {
    if (readFromFolder && address.startsWith('/wireframes/')) {
      const text = await readFromFolder(decodeURIComponent(address.slice('/wireframes/'.length).split('?')[0]));
      return text === null ? { status: 'new', text: '' } : { status: 'there', text };
    }
    const res = await fetch(address);
    const text = await res.text();
    // Vite answers with the page of Giraflow itself if there is no such file
    if (res.status === 404 || (res.ok && text.includes('<div id="app">'))) return { status: 'new', text: '' };
    if (res.ok) return { status: 'there', text };
  } catch {
    // Nobody knows whether there is such a file, so it must not look like a new one
  }
  return { status: 'failed', text: '' };
}

/** What an actor sees and does at one place in the timeline */
export interface Moment {
  /** Examples of the views, as they were last shown */
  views: unknown[];
  command: { name: string; example?: unknown } | null;
}

export function momentOf(actorId: string, items: TimelineItem[], connections: Connection[]): Moment {
  const elementOf = (id: string) => items.find(i => i.id === id)?.element;
  const views = connections
    .filter(c => c.to === actorId)
    .map(c => elementOf(c.from))
    .flatMap(e => (e?.type === 'state' && e.example !== undefined ? [e.example] : []));
  const command = connections.filter(c => c.from === actorId).map(c => elementOf(c.to))[0];
  return { views, command: command?.type === 'command' ? { name: command.name, example: command.example } : null };
}

/**
 * What a wireframe may do. It knows the model, and it may come from anywhere, so it is closed: only the scripts that
 * Giraflow brings itself run, and nothing is loaded from or sent to elsewhere. Without scripts of its own, a wireframe
 * cannot do anything with what it shows. That it cannot go to another address is up to the page around it (frame-src).
 */
const policy = (nonce: string, origin: string) =>
  [
    "default-src 'none'",
    `script-src 'nonce-${nonce}' ${location.origin}/lib/wired-elements.js`,
    `style-src 'unsafe-inline' ${origin}`,
    `img-src ${origin} data: blob:`,
    `font-src ${origin} data:`,
    `media-src ${origin} data: blob:`,
    `base-uri ${origin}`,
    "form-action 'none'",
  ].join('; ');

/** The page with what it shows at this moment (see wireframe-page.js) */
export function pageAt(html: string, src: string, moment: Moment): string {
  // Nobody can know it before. randomUUID() is only there with https
  const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join('');
  // Its own pictures and styles are where it is itself. Only inside of another page, this is not the address of Giraflow
  const { origin } = new URL(src, location.origin);
  // Before everything else, so that nothing in the page comes before the rules. A second doctype or head is ignored.
  // Text has no address, so what it refers to needs one
  const start = `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="${policy(nonce, origin)}"><base href="${src}">`;
  const context = JSON.stringify(moment).replace(/</g, '\\u003c');
  const script = `<script nonce="${nonce}">${pageScript.replace('__CONTEXT__', () => context)}</script>`;
  // What Giraflow brings itself is only at its own address
  const text = origin === location.origin ? html : html.replace(/(\b(?:src|href)=["'])\/lib\//gi, `$1${location.origin}/lib/`);
  const end = text.toLowerCase().lastIndexOf('</body>');
  return start + (end < 0 ? text + script : text.slice(0, end) + script + text.slice(end));
}

export const SANDBOX = 'allow-scripts';
