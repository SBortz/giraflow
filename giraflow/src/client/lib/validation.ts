/**
 * Everything that Giraflow has to say about the text: for the cards, for the list above the timeline, and for the editor
 */

import schema from '../../../../giraflow.schema.json';
import { checkCompleteness } from '../../shared/check-completeness.js';
import { checkModel, type Problem } from '../../shared/check-model.js';
import { createSchemaCheck } from '../../shared/check-schema.js';
import { checkWireframes, isHtml, wireframeNames } from '../../shared/check-wireframes.js';
import { latest, loadWireframe } from './wireframes';

export interface Finding extends Problem {
  /** An error does not fit the format. A hint does, but is probably not what was meant. A question may have an answer */
  severity: 'error' | 'hint' | 'question';
  /** Where it is in the timeline. Missing if it is not about one element */
  element?: { type: string; name: string; tick: number };
  /** What of its example. Without them, it is about the whole element */
  fields?: string[];
}

export const TITLES = {
  error: 'Does not fit the format',
  hint: 'Hints',
  question: 'Information Completeness Check',
} as const;

/** How to get the text of the wireframes */
export interface Wireframes {
  /** Changes when they may be others */
  version: string;
  addressOf: (name: string) => string;
  /** The text, if somebody has changed it here */
  changedOf: (address: string) => string | undefined;
  reloads: number;
}

let checkSchema: ReturnType<typeof createSchemaCheck> | undefined;
/** They are read once, not with every change of the text */
let known = { version: '', texts: new Map<string, Promise<string | null>>() };

export async function findEverything(raw: string, { version, addressOf, changedOf, reloads }: Wireframes): Promise<Finding[]> {
  let json: any;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [{ path: [], label: '', message: `This is not valid JSON yet: ${message}. You see the last state without an error`, severity: 'error' }];
  }
  if (known.version !== version) known = { version, texts: new Map() };
  const { texts } = known;
  const textOf = async (name: string): Promise<[string, string | null] | null> => {
    const address = addressOf(name);
    const changed = changedOf(address);
    if (changed !== undefined) return [name, changed];
    if (!isHtml(name)) return null;
    if (!texts.has(address)) {
      texts.set(address, loadWireframe(latest(address, reloads)).then(({ status, text }) => (status === 'there' ? text : null)));
    }
    return [name, await texts.get(address)!];
  };
  const files = new Map((await Promise.all(wireframeNames(json).map(textOf))).filter(entry => entry !== null));

  checkSchema ??= createSchemaCheck(schema);
  const timeline: any[] = Array.isArray(json?.timeline) ? json.timeline : [];
  const place = ({ path }: Problem): Finding['element'] => {
    const [list, index] = path;
    const about = (json as any)?.[list]?.[index];
    const element = list === 'specifications' ? timeline.find(e => e?.type === (about?.type ?? 'command') && e.name === about?.name) : about;
    return typeof element?.name === 'string' && typeof element.tick === 'number' ? { type: element.type, name: element.name, tick: element.tick } : undefined;
  };
  const as = (severity: Finding['severity'], problems: Problem[]) => problems.map((problem): Finding => ({ element: place(problem), ...problem, severity }));
  return [
    ...as('error', checkSchema(json)),
    ...as('hint', [...checkModel(json), ...checkWireframes(json, files)]),
    ...as('question', checkCompleteness(json, files)),
  ];
}
