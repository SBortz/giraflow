/** The model, as far as the kit needs it */
import model from '../../model.giraflow.json';

export type Data = Record<string, any>;
export type Step = { type: 'actor' | 'command' | 'event' | 'state'; tick: number; name: string; example?: any; readsView?: string | string[]; sendsCommand?: string; producedBy?: string; role?: string; wireframes?: string[] };

const isStep = ({ type }: { type: string }) => type !== 'chapter';
export const steps = (model.timeline as unknown as Step[]).filter(isStep).map((step, i) => ({ step, i })).sort((a, b) => a.step.tick - b.step.tick || a.i - b.i).map(({ step }) => step);
export const viewsOf = ({ readsView }: Step) => [readsView ?? []].flat().filter(Boolean);

const files = import.meta.glob<string>('../../model.giraflow/**/*.html', { query: '?raw', import: 'default', eager: true });
/** The text of a wireframe, and how wide the device is that it is made for */
export function wireframeOf(step: Step | undefined) {
  const name = step?.wireframes?.[0], text = name && Object.entries(files).find(([path]) => path.endsWith(`/${name}`))?.[1];
  return text ? { text, width: Number(/name="viewport"[^>]*width=(\d+)/.exec(text)?.[1] ?? 768) } : undefined;
}
/** Two values say the same */
export const same = (a: any, b: any): boolean => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => same(a[key], b[key])));
