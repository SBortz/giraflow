/** Loading and showing wireframes, for the viewer and for the devices in space */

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

export async function loadWireframe(address: string): Promise<{ status: 'there' | 'new' | 'failed'; text: string }> {
  try {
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

/** Text that is not in the file has no address, so what it refers to needs one */
export function withBase(html: string, src: string): string {
  const base = `<base href="${src}">`;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, head => head + base) : base + html;
}

/** Scripts may run, but cannot reach the model */
export const SANDBOX = 'allow-scripts allow-forms';
